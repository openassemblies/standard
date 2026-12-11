# Open Assemblies standard

An open standard for the assembly record: one assembly type or assembly instance: how it is identified, its classes in published systems, the parts it is made of with their quantities and each placed occurrence of them -- with a bent part's bends -- its occurrence property values with their basis, the job that produced it, and the files it is made from. From 0.6.0 it also defines the specification limit record: the limits a design states on an assembly record's values, issued apart from the record it governs. From 0.7.0 it defines the design change and the design release, the records by which a design is changed and released, and the assembly rule: a rule a design states over a run of an assembly rather than on one value. From 0.8.0 an assembly type states the allowed values of its variables: a range on a parameter or a bend field, and a choice among part records on a part line. This repository is the standard's definition: for each record, a SAMM aspect model, and the JSON Schema (draft-07) and Asset Administration Shell submodel template generated from it.

- **Served:** each version of the schema at its `$id` under `https://openassemblies.org/`, its AAS template and aspect model beside it, and [`index.json`](https://openassemblies.org/index.json) listing them.
- **Licence:** Apache License 2.0 (`LICENSE`, `NOTICE`).
- **Governance:** `GOVERNANCE.md`. Contributions: `CONTRIBUTING.md`.
- **Status:** draft. No version 1.0.0 schema has been released yet.

## What is here

| Path | What it is |
|---|---|
| `samm/org.openassemblies.assembly-record/{version}/AssemblyRecord.ttl` | The assembly record as an Eclipse Semantic Aspect Meta Model (SAMM 2.1.0) aspect model, aspect `urn:samm:org.openassemblies.assembly-record:{version}#AssemblyRecord`. It is the source: the two files below are generated from it. |
| `assembly-record/{version}/assembly-record.schema.json` | The assembly record's JSON Schema (draft-07), served at its `$id`, `https://openassemblies.org/assembly-record/{version}/assembly-record.schema.json`. |
| `assembly-record/{version}/assembly-record.aas.json` | The assembly record's Asset Administration Shell submodel template (IDTA 01001 metamodel, JSON). |
| `samm/org.openassemblies.specification-limit/{version}/SpecificationLimit.ttl` | The specification limit record's aspect model, aspect `urn:samm:org.openassemblies.specification-limit:{version}#SpecificationLimit`, the source of the two files below. |
| `specification-limit/{version}/specification-limit.schema.json` | The specification limit record's JSON Schema (draft-07), served at its `$id`, `https://openassemblies.org/specification-limit/{version}/specification-limit.schema.json`. |
| `specification-limit/{version}/specification-limit.aas.json` | The specification limit record's AAS submodel template. |
| `samm/org.openassemblies.{design-change,design-release,assembly-rule}/{version}/*.ttl` | The design change's, the design release's and the assembly rule's aspect models (aspects `DesignChange`, `DesignRelease`, `AssemblyRule`), each the source of its record's two files. |
| `{design-change,design-release,assembly-rule}/{version}/{record}.schema.json` | Each record's JSON Schema (draft-07), served at its `$id`, `https://openassemblies.org/{record}/{version}/{record}.schema.json`. |
| `{design-change,design-release,assembly-rule}/{version}/{record}.aas.json` | Each record's AAS submodel template. |
| `references.json` | The shared definitions the records refer to outside its own namespace, each at an immutable versioned URL with its SHA-256. |
| `examples/` | Example records, listed in `examples/manifest.json` against the schema each validates with. |
| `scripts/` | The gate (`npm run check`), the served-site build (`npm run site`), the served check (`npm run served`) and the generator that writes the schema and AAS template from the aspect model. |

## How the record is built

An assembly record states one assembly type (`assetKind` Type) or one assembly instance. `identity` is its IEC 61406 identification link, the AAS globalAssetId it resolves to, and its serial number and lot. `classification` names its classes in published systems: the IFC element assembly and the CCI functional class. `hasPart` lists the parts it is made of, each by its ISA-95 material definition identifier, with quantity, unit and basis after the Catena-X quantity semantics of IDTA 02011; a bulk-counted part carries no quantity. A part line carries one occurrence per counted unit: where the part's base-form frame sits in the assembly's frame (location, axis and reference direction, with the length unit), the values of any base-form dimension that varies by occurrence, such as a rod's cut length, and, for a bent part, its bends in order: the straight before each, the rotation of its plane, its angle and its centreline radius, and the straight after the last. From 0.4.0 an assembly type built on a host states the unit it is per (`declaredUnit`, such as FTK of a wall face) so every part line's quantity is per that unit, the published design that rates it (`listing`), and for a layered system each part line's layer (position from face A, IFC layer category, face, thickness) and the manufacturer products listed for it by product key (`listedProducts`), the way a fire-resistance design lists alternate products for each item. From 0.5.0 an occurrence can name the physical item that fills it (`identity`, in the record's own identity shape), as each item in a packed kit carries its tag. From 0.6.0 an assembly type states which values its variables may take: an occurrence's parameter its `range`, a bend its field `ranges`, and a part line the part records it may be filled with (`allowedParts`); see below. A bend's position in its occurrence's bend list counts from 1, the first bend 1. `assemblyAttributes`, `manufacturerOccurrence`, `constructionOccurrence` and `installationOccurrence` hold the values of the IFC property sets of those names; `process` is the ISA-95 job order and job response that produced the assembly; `status` its lifecycle status; `fabricationFiles` its geometry and machining files; and `provenance` who authored the record, when, from which sources, and whether it is illustrative.

Every unit is a UN/CEFACT Recommendation 20 code. Classes are named in published systems (ETIM, IFC, CCI, read through the buildingSMART Data Dictionary) by code, version and URI. Every value carries its basis: measured, derived (with its method), a default (with its source) or substituted. A file the record depends on (an ISO 10303-242 or ISO 10303-238 model, a DSTV file) is referenced by URI and SHA-256, never embedded.

## Ranges and allowed parts: an assembly type's variables

From assembly-record 0.6.0 an assembly type (`assetKind` Type) states the values a design may choose for a variable, as IFC's bounded property value, IEC 61360's MIN, NOM and MAX and ETIM's range feature carry them:

- A parameter's `range`, on an occurrence's `parameters`: `lower`, `upper` and `increment`, each a quantity. The parameter's `numericValue`, when present, is the set point (IFC's SetPointValue, IEC 61360's NOM, the value as designated) and is never restated in the range; a range may stand without one, as a height cut to order states only its range. `lower` is IFC's LowerBoundValue and IEC 61360's MIN, `upper` IFC's UpperBoundValue and MAX; IEC 61360's TYP is not carried. Both bounds are inclusive; an absent bound is an open bound. A range states `lower`, `upper` or both, and an `increment` only with `lower`, its step base, after the HTML step attribute: a module made 600 mm or 1200 mm wide and in no width between is `lower` 600 MMT, `upper` 1200 MMT, `increment` 600 MMT.
- A bend's `ranges`: the range of any of its fields, keyed by the field's own name -- `straightBefore`, `rotation`, `angle`, `centerlineRadius` -- each a range as above, of which the bend field's quantity, when stated, is the set point. A type whose straights a piece adds states a range on `straightBefore` and no straight. The range is stated on the bend it bounds and carries no index. `finalStraight` takes no range.
- A part line's `allowedParts`: two or more part records, each by its material definition identifier and named once, as IFC's IfcPropertyEnumeration prescribes a set of alternatives. The line's `materialDefinitionId` is the set point, the part the type states.

A range says which values a design may choose for a variable; a specification limit says how far a made part may lie from the value chosen. A tolerance is a specification limit, never a range. A manufacturer product that fills a part line's generic slot is in `listedProducts`; a choice among part records is `allowedParts`; neither is a range. A value that selects a part (a sheet's gauge following a panel's size) and a relation between bends (an offset's two equal angles) are not carried by a range or by `allowedParts`.

The rules a schema cannot state, which every consumer applies:

1. A bound's and the increment's unit is the unit of the value they bound: the parameter's `unit`, or the bend field's. Where the record states no value, the range's own unit is the unit, one for all its figures: degrees (DD) for a bend's `angle` and `rotation`, a length unit for its `straightBefore` and `centerlineRadius`, as a specification limit on a bend is stated.
2. `lower` is below `upper` when both are present. A range whose bounds are equal is a value, and is stated once, as the value.
3. A stated set point lies within the bounds.
4. `increment` is above zero, and when present every admissible value -- the set point and `upper`, when present, included -- is `lower` plus a whole number of increments, computed in decimal on the figures as written, never in binary floating point.
5. A range is read only on an assembly type (`identity.assetKind` Type), only on an occurrence's `parameters` or on a bend, and only on a parameter with a numeric value or none. A range on an instance, in `assemblyAttributes` or another record-level property set, or on a parameter with a `textValue` or `booleanValue` is refused.
6. A manufacturer product option is a part line's `listedProducts`, and a choice among part records is its `allowedParts`; neither is a range, and a tolerance is a specification limit, never a range.
7. A part line's `materialDefinitionId` is a member of its `allowedParts`.
8. `allowedParts` is closed and univalent, as an ETIM alphanumeric feature: an order or an instance fills the line with exactly one member, and a part outside the list is refused.
9. Every member of `allowedParts` is a part record that resolves, and every member is counted in the line's own unit.
10. `allowedParts` is read only on an assembly type (`identity.assetKind` Type), as a range is.
11. `allowedParts` and `listedProducts` may stand on one line: `allowedParts` chooses the part record, `listedProducts` the manufacturer products that fill its generic slot.

The check proves rules 1 to 5, 7 and 10 on the examples and on seeded defects.

## The specification limit record

A specification limit record states the limits a design puts on the values of one assembly record, after the characteristics of QIF 3.0: `recordId`, its own identifier; `governs`, the assembly record it applies to, by that record's `materialDefinitionId` and the assembly-record version it is stated against; and `limits`, each with a `target` (an occurrence by its `occurrenceId`, and either one of its parameters by `propertyUri` or one of its bends by `index` and `field`: from 0.2.0 any of the assembly record's bend fields, `angle`, `centerlineRadius`, `rotation` or `straightBefore`; 0.1.0 names `angle` only), `max`, `min` or both as quantities, `definedAsLimit` and a `basis`. As QIF's DefinedAsLimit, `definedAsLimit` true makes `max` and `min` actual limits; false makes them deviations from the nominal the governed record states, a tolerance, either of which may be negative. An optional `classRef` cites a general tolerance class by organisation, designator, year and class (from 0.2.0, the standard's `Citation` and the class, with an optional `clause`); it applies to every value of the governed record that has no limit of its own in the record, and a limit on a target overrides it. The class's values belong to the cited standard and are not restated. The record carries no geometric tolerance (form, position, datums) and names no issuer: the design release that carries it issues it.

Four rules hold across records, which a schema cannot state. Every consumer of a specification limit record applies them:

1. A limit's unit is the unit of its nominal in the governed record.
2. When `definedAsLimit` is true, `max` is at or above `min`.
3. A limit's target resolves: to the governed record, to the occurrence it names in that record, and to the parameter or bend it names in that occurrence. A bend target resolves only when the governed record's bend states the field it names: `centerlineRadius` and `straightBefore` are optional in an assembly record's bend, so a record that states no straights cannot be the target of a `straightBefore` limit. A limit on `angle` or `rotation` is in degrees (DD); one on `centerlineRadius` or `straightBefore` in the nominal's length unit.
4. A record holds at most one limit per target.

A bend target's `index` is the bend's position in its occurrence's bend list, counted from 1, the first bend 1, as assembly-record 0.6.0 states for the bend list; every record that names a bend by position uses the same number, and none re-bases it.

A design release carries a specification limit record as one of its files: an entry whose role is `other`, its file referenced by URI and SHA-256 with media type `application/json` and format `specification-limit-0.2.0` (`specification-limit-` and the record's version, such as `specification-limit-0.1.0` for a 0.1.0 record), naming the same assembly record the limit record governs. A consumer refuses a file of that format that does not validate against the version it names, and a limit record carried for a record other than the one it governs.

### Rendering a deviation as bounds

A limit is rendered into absolute bounds, as an order carries them, one way. A limit with `definedAsLimit` true renders as its own bounds. A limit with `definedAsLimit` false, a deviation, renders as absolute bounds: `min` is the nominal plus the limit's `min`, and `max` is the nominal plus the limit's `max`. The nominal is the governed record's value at the limit's target, at the version of the definition being rendered (an order renders at the version its definition names): a parameter's `numericValue`, or a bend field's quantity. The bounds are in the nominal's unit (the first of the four rules above makes it the limit's unit) and are summed in decimal on the figures as written, never in binary floating point. A one-sided deviation renders one bound. A deviation whose target states no nominal does not render, and is refused, never computed against a default. A nominal of 428 MMT with a deviation of `min` -1 MMT and `max` 1 MMT renders as 427 MMT to 429 MMT.

## The design change and the design release

A design change records what changed in a design -- which records, each at its version before and after, and which files, each by file reference before and after -- why, who authored it, who approved it, when, and where it stands (`proposed`, `approved`, `rejected`, `withdrawn`). A design release records one record at one version and its state: `draft`, `released` or `superseded`. A record is named by its own identifier and a version: its own semantic version, the 40-hex git commit it was read at, or `sha256:` and the SHA-256 of the record file's bytes. A file is named by a file reference. Each record's own identifier (`changeId`, `releaseId`) is a shared record identifier, an https URI on a domain its issuer controls.

The rules, which the schemas hold:

1. Only an approved change releases a design. A released or superseded design names the change that released it (`changeRef`) and the date (`releasedOn`), and holds its native file and its STEP AP242 export.
2. A release names the record and version it releases and the change that released it; a superseded release names its successor (`supersededBy`).
3. An approved or rejected change names its approver and the date it was decided.
4. Neither record is ever edited: a later change is a new change record, and a later state of a design is a new release.

A design release carries a specification limit record as a file of role `other` (see above). A file's role is one of the design change's file roles, defined once in the design change and referred to by the design release.

## The assembly rule

An assembly rule record states the rules a design puts over a run of an assembly, where a specification limit bounds one value of one occurrence: `recordId`; `governs`, the assembly record the rules apply to and the runs of it along a path, by its `materialDefinitionId` and assembly-record version; and `rules`, each with a `scope` (`between-pull-points`, `between-consecutive-supports`), an `aggregate` over one `field` (`sum`, `maximum`, `count`, `distance-between`), `max`, `min` or both as quantities, a `basis`, and, where the bound is read from a published standard, the `standard`, cited in the standard's one citation shape: organisation, designator, year and, optionally, clause (the shape a specification limit's `classRef` uses, defined once in specification-limit 0.2.0 as `Citation`). The total bend angle of a conduit run between pull points is a `sum` of `bend.angle`; the spacing between consecutive supports is a `distance-between` of `placement`. The schema refuses a rule with no bound, a bound without its unit, an aggregate or scope outside its list, and a cited standard without its year or with an `edition` in its place. No bound is assumed: a figure not yet read from its standard is sample data, marked so in its basis. A bound's unit is the unit of the field it aggregates.

## Shared definitions

A unit of measure, a quantity, a classification reference, a file reference, a record identifier and the basis of a value are not defined here: the records refer to shared, openly published definitions at an immutable versioned URL each, listed in `references.json`:

- `https://schemas.ectropy.ai/v/2.0.0/_definitions/units.schema.json`
- `https://schemas.ectropy.ai/v/0.1.0/_definitions/classification-ref.schema.json`
- `https://schemas.ectropy.ai/v/0.1.0/_definitions/file-reference.schema.json`
- `https://schemas.ectropy.ai/v/0.8.0/flow/flow-common.schema.json`
- `https://schemas.ectropy.ai/v/1.0.0/_definitions/record-id.schema.json` (from 0.6.0, the specification limit record's own identifier; from 0.7.0 also the design change's, the design release's and the assembly rule's)

A versioned URL never changes, so neither does what a version of a record accepts. The check fetches each one, refuses it unless its bytes match the pinned SHA-256, and validates the examples against it.

## What is not here

A modelling tool, a fabrication planner or a product catalogue. Any one party's way of designing, pricing, scheduling or deciding. The standard names the published standards it relates to (ISA-95, IEC 61406, the IDTA submodel templates, IFC, ETIM, UN/CEFACT Recommendation 20) by their identifiers; it does not reproduce them.

## Using the standard

- **A version:** fetch `https://openassemblies.org/{record}/{version}/{record}.schema.json`, where `{record}` is `assembly-record`, `specification-limit`, `design-change`, `design-release` or `assembly-rule`. A published version's bytes never change; new content is a new version at a new path.
- **Vendored:** copy this repository at a commit or a release tag.

## Working on it

```sh
npm ci
npm run check
npm run site
```

The gate holds: canonical form, `$id` equals the served URL and names the record's version, closure under `https://openassemblies.org/` and the pinned shared definitions, every schema compiles, every example validates and holds together, public text clean, published versions immutable.

The schema and the AAS template are generated, never edited by hand. Change the aspect model, as a new version under `samm/org.openassemblies.{record}/`, and regenerate with the Eclipse ESMF SAMM CLI 2.16.0 (Java 25):

```sh
npm run generate -- java -jar samm-cli-2.16.0.jar
```

The generator writes every record's files; the rules a SAMM model cannot state (a limit or an assembly rule carries `max`, `min` or both; a range carries `lower`, `upper` or both, and `increment` only with `lower`; a target names a parameter or a bend, not both; the design change's and the design release's conditional rules above) it adds to the generated schema, and the aspect model's descriptions state them. A design release's file role and record version are bound to the design change's definitions at its versioned `$id`. CI regenerates both from the aspect model and fails when they differ from what is committed.
