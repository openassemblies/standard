// The gate every change to the standard passes, in CI and before a release:
// canonical form, $id equals the served URL and names the record's version, closure (a $ref stays in
// https://openassemblies.org/ or names a pinned shared definition), every schema compiles under draft-07, every example
// validates and holds together, public text clean, and no published version changes.
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { BASE, DRAFT7, ROOT, aasFiles, canonical, idOf, load, namespaceOf, pathVersion, read, recordOf, relOf, sammFiles, schemaFiles } from './lib.mjs';
import { references } from './references.mjs';
import { publishedVersions } from './versions.mjs';

const problems = [];
const fail = (where, msg) => problems.push(`${where}: ${msg}`);

const files = schemaFiles();
const schemas = Object.fromEntries(files.map((rel) => [rel, load(rel)]));
const pointer = (doc, frag) => {
  let node = doc;
  for (const raw of frag.replace(/^\//, '').split('/').filter(Boolean)) {
    const key = decodeURIComponent(raw).replace(/~1/g, '/').replace(/~0/g, '~');
    if (node == null || !(key in node)) return undefined;
    node = node[key];
  }
  return node;
};
const walk = (node, visit, path = []) => {
  if (Array.isArray(node)) node.forEach((v, i) => walk(v, visit, [...path, i]));
  else if (node && typeof node === 'object') {
    visit(node, path);
    for (const [k, v] of Object.entries(node)) walk(v, visit, [...path, k]);
  }
};

// 1. Shape of each file: a record schema lives at {record}/{version}/{record}.schema.json, carries that version,
// and sits beside its AAS submodel template and the aspect model it is generated from.
for (const rel of files) {
  const s = schemas[rel];
  if (read(rel) !== canonical(s)) fail(rel, 'not in canonical form (2-space JSON, UTF-8, trailing newline)');
  if (s.$schema !== DRAFT7) fail(rel, `$schema must be ${DRAFT7}`);
  if (s.$id !== idOf(rel)) fail(rel, `$id must be ${idOf(rel)} (got ${s.$id})`);
  if (!/^\d+\.\d+\.\d+$/.test(s.version || '')) fail(rel, 'version must be semver');
  if (!s.title || !s.description) fail(rel, 'title and description are required');
  const v = pathVersion(rel);
  const RECORD = recordOf(rel);
  const NAMESPACE = namespaceOf(RECORD);
  if (rel !== `${RECORD}/${v}/${RECORD}.schema.json`) fail(rel, `a schema of this standard lives at {record}/{version}/{record}.schema.json`);
  if (v !== s.version) fail(rel, `version ${s.version} differs from the version its path names (${v})`);
  if (!String(s['x-samm-aspect-model-urn'] || '').startsWith(`urn:samm:${NAMESPACE}:${s.version}#`)) fail(rel, `is not generated from urn:samm:${NAMESPACE}:${s.version}`);
  if (!existsSync(join(ROOT, `${RECORD}/${v}/${RECORD}.aas.json`))) fail(rel, 'has no AAS submodel template beside it');
  if (!sammFiles().some((t) => t.startsWith(`samm/${NAMESPACE}/${v}/`))) fail(rel, `has no aspect model at samm/${NAMESPACE}/${v}/`);
}
for (const t of sammFiles()) if (!files.includes(`${recordOf(t)}/${pathVersion(t)}/${recordOf(t)}.schema.json`)) fail(t, 'an aspect model with no generated schema');
for (const a of aasFiles()) {
  try {
    const aas = load(a);
    const urn = `urn:samm:${namespaceOf(recordOf(a))}:${pathVersion(a)}`;
    if (!JSON.stringify(aas).includes(`${urn}#`)) fail(a, `does not name ${urn}`);
  } catch (e) {
    fail(a, `is not JSON: ${e.message}`);
  }
}

// 2. Closure: every $ref is local, names a schema of this standard, or names a pinned shared definition at its
// versioned URL (references.json); an unversioned URL of another publisher is refused. Each fragment resolves.
let refs = { base: load('references.json').base, documents: [] };
try {
  refs = await references();
} catch (e) {
  fail('references.json', e.message);
}
const external = new Map(refs.documents.map((d) => [d.id, d.schema]));
const closure = (rel, doc, own) =>
  walk(doc, (node) => {
    if (typeof node.$ref !== 'string') return;
    const [base, frag = ''] = node.$ref.split('#');
    let target;
    if (base === '') target = doc;
    else if (own && relOf(base) !== null) target = schemas[relOf(base)];
    else if (!own || base.startsWith(refs.base)) target = external.get(base);
    else return fail(rel, `$ref leaves ${BASE} other than to a pinned shared definition under ${refs.base}: ${node.$ref}`);
    if (!target) return fail(rel, `$ref names no schema ${own && relOf(base) !== null ? 'in this repository' : 'in references.json'}: ${node.$ref}`);
    if (frag && pointer(target, frag) === undefined) fail(rel, `$ref fragment does not resolve: ${node.$ref}`);
  });
for (const rel of files) closure(rel, schemas[rel], true);
for (const d of refs.documents) closure(`references.json ${d.url}`, d.schema, false);

// 3. Every schema compiles, with the standard's schemas and the pinned shared definitions registered.
const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);
for (const d of refs.documents) ajv.addSchema(d.schema);
for (const rel of files) ajv.addSchema(schemas[rel]);
const uncompiled = new Set();
for (const rel of files) {
  try {
    ajv.getSchema(idOf(rel));
  } catch (e) {
    uncompiled.add(rel);
    fail(rel, `does not compile: ${e.message}`);
  }
}

// 4. Examples: each is listed in examples/manifest.json against the schema it shows, and validates.
const manifest = load('examples/manifest.json').examples;
const exampleFiles = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const full = join(dir, n);
    return statSync(full).isDirectory() ? exampleFiles(full) : n.endsWith('.json') && n !== 'manifest.json' ? [relative(ROOT, full).split(sep).join('/')] : [];
  });
const listed = new Set(manifest.map((e) => e.example));
for (const ex of exampleFiles(join(ROOT, 'examples'))) if (!listed.has(ex)) fail(ex, 'not listed in examples/manifest.json');
for (const s of files) if (!manifest.some((e) => e.schema === s)) fail(s, 'has no example in examples/manifest.json');
for (const { example, schema } of manifest) {
  if (!existsSync(join(ROOT, example))) { fail(example, 'listed in the manifest but missing'); continue; }
  if (!schemas[schema]) { fail(example, `manifest names no schema ${schema}`); continue; }
  if (uncompiled.has(schema)) continue;
  const instance = load(example);
  if (read(example) !== canonical(instance)) fail(example, 'not in canonical form (2-space JSON, UTF-8, trailing newline)');
  const v = ajv.getSchema(idOf(schema));
  if (v && !v(instance)) fail(example, `fails ${schema}: ${ajv.errorsText(v.errors)}`);
}

// 4b. A record's values hold together: a property value carries one value and its basis, a quantity carries its
// unit, and a bent part's bends are in degrees (DD), each angle over 0 and at most 180, each rotation from 0 up to
// 360, and no more than 360 degrees of bends in one piece (NFPA 70 358.24 and 358.26 for conduit and tubing).
// Each rule is proven on a seeded defect.
const VALUE_KEYS = ['numericValue', 'textValue', 'booleanValue'];
const bendProblems = (bends) => {
  const out = [];
  let total = 0;
  (bends.bendList || []).forEach((b, i) => {
    const a = b.angle || {}, r = b.rotation || {};
    if (a.uom !== 'DD' || r.uom !== 'DD') return out.push(`bend ${i + 1}: angle and rotation are stated in degrees (DD)`);
    if (!(a.value > 0 && a.value <= 180)) out.push(`bend ${i + 1}: angle ${a.value} is not over 0 and at most 180`);
    if (!(r.value >= 0 && r.value < 360)) out.push(`bend ${i + 1}: rotation ${r.value} is not from 0 up to 360`);
    total += a.value;
  });
  if (total > 360) out.push(`bends total ${total} degrees, over 360 in one piece`);
  return out;
};
const recordProblems = (doc) => {
  const out = [];
  walk(doc, (node, path) => {
    const at = `/${path.join('/')}`;
    const present = VALUE_KEYS.filter((k) => k in node);
    if (present.length > 1) out.push(`${at} carries more than one of ${VALUE_KEYS.join(', ')}`);
    if (present.length && !('basis' in node)) out.push(`${at} has a value without its basis`);
    if ('quantity' in node && typeof node.quantity === 'number' && !('uom' in node)) out.push(`${at} has a quantity without its unit`);
    if (node.bends && typeof node.bends === 'object') for (const p of bendProblems(node.bends)) out.push(`${at}/bends ${p}`);
  });
  return out;
};
for (const { example } of manifest) if (existsSync(join(ROOT, example))) for (const p of recordProblems(load(example))) fail(example, p);
{
  const deg = (value, uom = 'DD') => ({ value, uom });
  if (bendProblems({ bendList: [{ rotation: deg(0), angle: deg(90) }, { rotation: deg(180), angle: deg(90) }] }).length) fail('scripts/check.mjs', 'refuses a sound bend sequence');
  const seeded = [
    ['bends over 360 degrees in one piece', bendProblems({ bendList: Array(3).fill({ rotation: deg(0), angle: deg(180) }) })],
    ['a bend of 0 degrees', bendProblems({ bendList: [{ rotation: deg(0), angle: deg(0) }] })],
    ['a bend over 180 degrees', bendProblems({ bendList: [{ rotation: deg(0), angle: deg(190) }] })],
    ['a rotation of 360 degrees', bendProblems({ bendList: [{ rotation: deg(360), angle: deg(30) }] })],
    ['an angle not in degrees', bendProblems({ bendList: [{ rotation: deg(0), angle: deg(1.5, 'C81') }] })],
    ['a value without its basis', recordProblems({ typeProperties: [{ propertyUri: 'https://example.org/p', numericValue: 1, unit: 'MMT' }] })],
    ['a property with two values', recordProblems({ typeProperties: [{ propertyUri: 'https://example.org/p', numericValue: 1, textValue: '1', basis: { kind: 'substituted', source: 'x' } }] })],
    ['a quantity without its unit', recordProblems({ hasPart: [{ materialDefinitionId: 'https://example.org/x', quantity: 2 }] })],
  ];
  for (const [what, found] of seeded) if (!found.length) fail('scripts/check.mjs', `accepts ${what}`);
}

// 4c. Each specification limit schema refuses what its record cannot carry, proven on seeded defects made from its
// first example: a limit with neither max nor min (a value with no limit of its own takes the record's classRef),
// a quantity without its unit, a classRef without its year, and a target naming both a parameter and a bend, or neither.
for (const schema of files.filter((rel) => recordOf(rel) === 'specification-limit' && !uncompiled.has(rel))) {
  const example = manifest.find((e) => e.schema === schema && existsSync(join(ROOT, e.example)));
  if (!example) continue;
  const v = ajv.getSchema(idOf(schema));
  const seed = (change) => { const doc = load(example.example); change(doc); return doc; };
  if (!v(seed(() => {}))) continue; // its example's own failure is reported in 4
  const seeded = [
    ['a limit with neither max nor min, in a record with no classRef', seed((d) => { delete d.classRef; delete d.limits[0].max; delete d.limits[0].min; })],
    ['a limit with neither max nor min, in a record with a classRef', seed((d) => { d.classRef = { organization: 'ISO', designator: 'X', year: '2000', class: 'x' }; delete d.limits[0].max; delete d.limits[0].min; })],
    ['a quantity without its unit', seed((d) => { delete d.limits[0].max.uom; })],
    ['a classRef without its year', seed((d) => { d.classRef = { organization: 'ISO', designator: 'X', class: 'x' }; })],
    ['a target naming both a parameter and a bend', seed((d) => { d.limits[0].target = { occurrenceId: 'X', propertyUri: 'https://example.org/p', bend: { index: 1, field: 'angle' } }; })],
    ['a target naming neither a parameter nor a bend', seed((d) => { d.limits[0].target = { occurrenceId: 'X' }; })],
    ['a bend target naming a field a bend does not have', seed((d) => { d.limits[0].target = { occurrenceId: 'X', bend: { index: 1, field: 'radius' } }; })],
    ['a classRef with an edition in place of its year', seed((d) => { d.classRef = { organization: 'ISO', designator: 'X', edition: '2000', class: 'x' }; })],
  ];
  for (const [what, doc] of seeded) if (v(doc)) fail(schema, `accepts ${what}`);
}

// 4d. The design change, the design release and the assembly rule refuse what their records cannot carry, each
// proven on seeded defects made from the record's first example.
const SEEDED = {
  'design-change': [
    ['a change whose id is not an https record id', (d) => { d.changeId = 'urn:example:design-change:x'; }],
    ['a change status outside its list', (d) => { d.status = 'merged'; }],
    ['an approved change that names no approver', (d) => { d.status = 'approved'; delete d.approver; }],
    ['a change that touches neither a record nor a file', (d) => { delete d.records; delete d.files; }],
    ['a file change with neither a before nor an after', (d) => { d.files = [{ role: 'native' }]; }],
  ],
  'design-release': [
    ['a released design that names no change', (d) => { d.state = 'released'; delete d.changeRef; }],
    ['a file whose role is outside the design change\'s roles', (d) => { d.files[0].role = 'photo'; }],
    ['a superseded design that names no successor', (d) => { d.state = 'superseded'; delete d.supersededBy; }],
    ['a released design without its STEP AP242 export', (d) => { d.state = 'released'; d.files = d.files.filter((f) => f.role !== 'step-ap242'); }],
    ['a release whose id is not an https record id', (d) => { d.releaseId = 'urn:example:design-release:x'; }],
  ],
  'assembly-rule': [
    ['a rule with no bound', (d) => { delete d.rules[0].max; delete d.rules[0].min; }],
    ['an aggregate outside its list', (d) => { d.rules[0].aggregate = 'average'; }],
    ['a bound without its unit', (d) => { const b = d.rules[0].max || d.rules[0].min; delete b.uom; }],
    ['a cited standard without its year', (d) => { d.rules[0].standard = { organization: 'NFPA', designator: 'NFPA 70', clause: '358.26' }; }],
    ['a cited standard with an edition in place of its year', (d) => { d.rules[0].standard = { organization: 'NFPA', designator: 'NFPA 70', edition: '2017', clause: '358.26' }; }],
    ['a cited standard whose year is not four digits', (d) => { d.rules[0].standard = { organization: 'NFPA', designator: 'NFPA 70', year: '17', clause: '358.26' }; }],
    ['a scope outside its list', (d) => { d.rules[0].scope = 'per-piece'; }],
  ],
};
for (const [record, defects] of Object.entries(SEEDED)) {
  for (const schema of files.filter((rel) => recordOf(rel) === record && !uncompiled.has(rel))) {
    const example = manifest.find((e) => e.schema === schema && existsSync(join(ROOT, e.example)));
    if (!example) continue;
    const v = ajv.getSchema(idOf(schema));
    if (!v(load(example.example))) continue; // its example's own failure is reported in 4
    for (const [what, change] of defects) {
      const doc = load(example.example);
      change(doc);
      if (v(doc)) fail(schema, `accepts ${what}`);
    }
  }
}

// 4e. An assembly type's ranges and allowed parts (assembly-record 0.6.0) hold together under the rules the README
// states and a schema cannot. Range rules: (1) a bound's and the increment's unit is the unit of the value it bounds,
// and one range's figures share one unit -- degrees (DD) for a bend's angle and rotation, a length unit for its
// straightBefore and centerlineRadius; (2) lower is below upper; (3) a set point lies within the bounds; (4) the
// increment is above zero and the set point and upper are lower plus a whole number of increments, in decimal;
// (5) a range is read only on an assembly type, only on an occurrence's parameters or bends, and only on a parameter
// with a numeric value or none. Allowed-part rules: (7) the line's materialDefinitionId is a member of its
// allowedParts; (10) allowedParts is read only on an assembly type. Each rule is proven on a seeded defect.
// Figures are compared as decimals: each number is read as the shortest decimal that round-trips it (the figure as
// written), scaled to integers, and never compared in binary floating point.
const decimal = (n) => {
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(n));
  if (!m) return null;
  let digits = BigInt(m[2] + (m[3] || ''));
  let scale = (m[3] || '').length - Number(m[4] || 0);
  if (scale < 0) { digits *= 10n ** BigInt(-scale); scale = 0; }
  return { int: m[1] ? -digits : digits, scale };
};
const aligned = (...xs) => {
  const scale = Math.max(...xs.map((x) => x.scale));
  return xs.map((x) => x.int * 10n ** BigInt(scale - x.scale));
};
const LENGTH_UOMS = new Set((external.get('https://schemas.ectropy.ai/v/2.0.0/_definitions/units.schema.json')?.definitions?.lengthUom?.enum) || []);
const BEND_UNIT = { angle: 'DD', rotation: 'DD', straightBefore: 'length', centerlineRadius: 'length' };
const rangeRuleProblems = (range, at, { setPoint, unit, field }) => {
  const out = [];
  const figures = ['lower', 'upper', 'increment'].filter((k) => range[k] && typeof range[k] === 'object');
  const uoms = new Set(figures.map((k) => range[k].uom));
  if (uoms.size > 1) out.push(`${at} (rule 1) states its bounds and increment in more than one unit: ${[...uoms].join(', ')}`);
  for (const k of figures) {
    const u = range[k].uom;
    if (unit && u !== unit) out.push(`${at}/${k} (rule 1) is in ${u}, the value it bounds in ${unit}`);
    if (field && BEND_UNIT[field] === 'DD' && u !== 'DD') out.push(`${at}/${k} (rule 1) bounds a bend's ${field} in ${u}, not degrees (DD)`);
    if (field && BEND_UNIT[field] === 'length' && !LENGTH_UOMS.has(u)) out.push(`${at}/${k} (rule 1) bounds a bend's ${field} in ${u}, not a length unit`);
  }
  const [lo, up, inc, sp] = [range.lower?.value, range.upper?.value, range.increment?.value, setPoint].map((v) => (typeof v === 'number' ? decimal(v) : null));
  if (lo && up) {
    const [a, b] = aligned(lo, up);
    if (a === b) out.push(`${at} (rule 2) has lower equal to upper: a single value is stated as the value, not as a range`);
    else if (a > b) out.push(`${at} (rule 2) has lower ${range.lower.value} above upper ${range.upper.value}`);
  }
  if (sp && lo && aligned(sp, lo)[0] < aligned(sp, lo)[1]) out.push(`${at} (rule 3) set point ${setPoint} is below lower ${range.lower.value}`);
  if (sp && up && aligned(sp, up)[0] > aligned(sp, up)[1]) out.push(`${at} (rule 3) set point ${setPoint} is above upper ${range.upper.value}`);
  if (inc) {
    const [i] = aligned(inc);
    if (i <= 0n) out.push(`${at} (rule 4) increment ${range.increment.value} is not above zero`);
    else if (lo) {
      for (const [what, v, raw] of [['set point', sp, setPoint], ['upper', up, range.upper?.value]]) {
        if (!v) continue;
        const [x, base, step] = aligned(v, lo, inc);
        if ((x - base) % step !== 0n) out.push(`${at} (rule 4) ${what} ${raw} is not lower ${range.lower.value} plus a whole number of increments of ${range.increment.value}`);
      }
    }
  }
  return out;
};
const typeRecordProblems = (doc) => {
  const out = [];
  const isType = doc.identity?.assetKind === 'Type';
  walk(doc, (node, path) => {
    const at = `/${path.join('/')}`;
    const onParameter = path.length === 6 && path[0] === 'hasPart' && path[2] === 'occurrences' && path[4] === 'parameters';
    if ('range' in node) {
      if (!isType) out.push(`${at}/range (rule 5) is on a record that is not an assembly type`);
      if (!onParameter) out.push(`${at}/range (rule 5) is not on an occurrence's parameter`);
      if ('textValue' in node || 'booleanValue' in node) out.push(`${at}/range (rule 5) is on a parameter whose value is not numeric`);
      out.push(...rangeRuleProblems(node.range || {}, `${at}/range`, { setPoint: node.numericValue, unit: node.unit }));
    }
    if (Array.isArray(node.bendList)) {
      node.bendList.forEach((bend, i) => {
        if (!bend || !bend.ranges) return;
        if (!isType) out.push(`${at}/bendList/${i}/ranges (rule 5) is on a record that is not an assembly type`);
        for (const [field, range] of Object.entries(bend.ranges)) {
          out.push(...rangeRuleProblems(range || {}, `${at}/bendList/${i}/ranges/${field}`, { setPoint: bend[field]?.value, unit: bend[field]?.uom, field }));
        }
      });
    }
    if ('allowedParts' in node) {
      if (!isType) out.push(`${at}/allowedParts (rule 10) is on a record that is not an assembly type`);
      if (Array.isArray(node.allowedParts) && !node.allowedParts.includes(node.materialDefinitionId)) out.push(`${at} (rule 7) materialDefinitionId ${node.materialDefinitionId} is not one of its allowedParts`);
    }
  });
  return out;
};
for (const { example, schema } of manifest) if (recordOf(schema) === 'assembly-record' && existsSync(join(ROOT, example))) for (const p of typeRecordProblems(load(example))) fail(example, p);
{
  const RANGES = 'examples/assembly-record/panel-bay-type-ranges.json';
  const BENDS = 'examples/assembly-record/conduit-kick-type-ranges.json';
  const PARTS = 'examples/assembly-record/cut-border-tee-type-parts.json';
  const SCHEMA = 'assembly-record/0.6.0/assembly-record.schema.json';
  const present = [RANGES, BENDS, PARTS].every((ex) => existsSync(join(ROOT, ex))) && schemas[SCHEMA] && !uncompiled.has(SCHEMA);
  if (!present) fail('scripts/check.mjs', `the range and allowed-part defects are seeded from ${RANGES}, ${BENDS} and ${PARTS} against ${SCHEMA}`);
  else {
    const v = ajv.getSchema(idOf(SCHEMA));
    const seed = (example, change) => { const doc = load(example); change(doc); return doc; };
    const track = (d) => d.hasPart[0].occurrences[0].parameters[0];
    const bend = (d) => d.hasPart[0].occurrences[0].bends.bendList[0];
    const mm = (value) => ({ value, uom: 'MMT' });
    const schemaDefects = [
      ['a range with neither lower nor upper', seed(RANGES, (d) => { track(d).range = { increment: mm(600) }; })],
      ['a range with an increment and no lower', seed(RANGES, (d) => { delete track(d).range.lower; })],
      ['a bound with no unit', seed(RANGES, (d) => { delete track(d).range.upper.uom; })],
      ['a range carrying another property (a tolerance)', seed(RANGES, (d) => { track(d).range.tolerance = mm(1); })],
      ['a bend range keyed finalStraight', seed(BENDS, (d) => { bend(d).ranges.finalStraight = { lower: { value: 6, uom: 'INH' } }; })],
      ['a bend range keyed index', seed(BENDS, (d) => { bend(d).ranges.index = { lower: { value: 1, uom: 'C62' } }; })],
      ['allowedParts of one member', seed(PARTS, (d) => { d.hasPart[0].allowedParts = [d.hasPart[0].materialDefinitionId]; })],
      ['allowedParts naming a member twice', seed(PARTS, (d) => { d.hasPart[0].allowedParts.push(d.hasPart[0].allowedParts[0]); })],
      ['allowedParts with a member that is not a URI', seed(PARTS, (d) => { d.hasPart[0].allowedParts[0] = 'steel-grid-cross-tee-2ft'; })],
    ];
    for (const [what, doc] of schemaDefects) if (v(doc)) fail(SCHEMA, `accepts ${what}`);
    const ruleDefects = [
      [1, 'a bound in INH on a parameter whose unit is MMT', seed(RANGES, (d) => { track(d).range.upper = { value: 48, uom: 'INH' }; })],
      [2, 'lower 1200 MMT above upper 600 MMT', seed(RANGES, (d) => { track(d).range = { lower: mm(1200), upper: mm(600) }; delete track(d).numericValue; })],
      [2, 'lower equal to upper', seed(RANGES, (d) => { track(d).range = { lower: mm(600), upper: mm(600) }; })],
      [3, 'a set point of 1300 MMT outside 600 to 1200 MMT', seed(RANGES, (d) => { track(d).numericValue = 1300; delete track(d).range.increment; })],
      [4, 'a set point of 900 MMT off a 600 MMT increment from 600 MMT', seed(RANGES, (d) => { track(d).numericValue = 900; })],
      [4, 'an increment of 0 MMT', seed(RANGES, (d) => { track(d).range.increment = mm(0); })],
      [5, 'a range on an Instance record', seed(RANGES, (d) => { d.identity.assetKind = 'Instance'; })],
      [5, 'a range in assemblyAttributes', seed(RANGES, (d) => { d.assemblyAttributes = [{ ...track(d) }]; })],
      [5, 'a range on a textValue parameter', seed(RANGES, (d) => { const p = track(d); delete p.numericValue; p.textValue = '600'; })],
      [7, 'a materialDefinitionId outside its allowedParts', seed(PARTS, (d) => { d.hasPart[0].materialDefinitionId = 'https://id.example.org/parts/steel-grid-cross-tee-3ft'; })],
      [10, 'allowedParts on an Instance record', seed(PARTS, (d) => { d.identity.assetKind = 'Instance'; })],
    ];
    for (const [rule, what, doc] of ruleDefects) {
      if (!v(doc)) { fail('scripts/check.mjs', `the rule ${rule} defect "${what}" is refused by the schema, so it proves nothing about the rule`); continue; }
      if (!typeRecordProblems(doc).some((p) => p.includes(`(rule ${rule})`))) fail('scripts/check.mjs', `accepts ${what} (rule ${rule})`);
    }
  }
}

// 5. Public text names the standard and the published standards it relates to, nothing internal to any steward.
const PINNED_HOST = refs.base ? `(?!${refs.base.replace(/^https:\/\/schemas\./, '').replace(/[./]/g, (c) => `\\${c}`)})` : '';
const FORBIDDEN = [
  [/\bd-\d{4}-\d\d-\d\d-[a-z0-9-]+/, 'an internal deliverable or decision id'],
  [/\b(?:FU|RULE|DEC)-[A-Z0-9]+(?:-[A-Z0-9]+)*/, 'an internal follow-up, rule or decision id'],
  [/\bDISPATCH-/, 'an internal work order'],
  // A schema domain other than this standard's own, except a pinned shared definition's versioned URL.
  [new RegExp(`\\bschemas\\.${PINNED_HOST}[a-z0-9-]+(?:\\.[a-z0-9-]+)+`), 'another publisher\'s schema domain other than a pinned shared definition'],
  [/\b[\w./-]+\.(?:py|tsx?|mjs|msg)\b/, 'a code path'],
];
const FORBIDDEN_KEYS = new Set(['x-authoring', '_metadata']);
const LITERAL_KEYS = new Set(['$id', '$ref', '$schema', 'pattern', 'const', 'enum', 'examples', 'default']);
for (const rel of [...files, ...manifest.map((e) => e.example).filter((ex) => existsSync(join(ROOT, ex)))]) {
  walk(load(rel), (node, path) => {
    for (const [k, v] of Object.entries(node)) {
      if (FORBIDDEN_KEYS.has(k)) fail(rel, `carries ${k} at /${[...path, k].join('/')}`);
      if (typeof v !== 'string' || LITERAL_KEYS.has(k)) continue;
      for (const [re, what] of FORBIDDEN) if (re.test(v)) fail(rel, `/${[...path, k].join('/')} names ${what}: "${v.match(re)[0]}"`);
    }
  });
}
for (const rel of ['README.md', 'CHANGELOG.md', ...aasFiles(), ...sammFiles()]) {
  for (const [re, what] of FORBIDDEN.slice(0, 3)) {
    const m = read(rel).match(re);
    if (m) fail(rel, `names ${what}: "${m[0]}"`);
  }
}
for (const [re, what] of FORBIDDEN.slice(3)) {
  const m = read('README.md').match(re);
  if (m) fail('README.md', `names ${what}: "${m[0]}"`);
}

// 6. A published version never changes: new content needs a new version.
let versionCount = 0;
let history = false;
try {
  const r = publishedVersions();
  versionCount = r.published.size;
  history = r.history;
  for (const c of r.conflicts) fail(c.split(':')[0], c.slice(c.indexOf(':') + 2));
} catch (e) {
  fail('history', e.message);
}

if (problems.length) {
  console.error(problems.map((p) => `FAIL ${p}`).join('\n'));
  console.error(`\n${problems.length} problem(s) in ${files.length} schema(s)`);
  process.exit(1);
}
console.log(`PASS ${files.length} schema(s), ${manifest.length} example(s), ${refs.documents.length} pinned shared definition(s), ${versionCount} published file version(s)${history ? '' : ' (no release tag yet: working tree only)'}: canonical, closed under ${BASE} and ${refs.base}, compiled, examples hold, public text clean, versions immutable`);
