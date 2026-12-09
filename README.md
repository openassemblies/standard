# Open Assemblies standard

An open standard for the assembly record: one assembly type or assembly instance: how it is identified, its classes in published systems, the parts it is made of with their quantities and each placed occurrence of them -- with a bent part's bends -- its occurrence property values with their basis, the job that produced it, and the files it is made from. From 0.6.0 it also defines the specification limit record: the limits a design states on an assembly record's values, issued apart from the record it governs. This repository is the standard's definition: for each record, a SAMM aspect model, and the JSON Schema (draft-07) and Asset Administration Shell submodel template generated from it.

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
| `references.json` | The shared definitions the records refer to outside its own namespace, each at an immutable versioned URL with its SHA-256. |
| `examples/` | Example records, listed in `examples/manifest.json` against the schema each validates with. |
| `scripts/` | The gate (`npm run check`), the served-site build (`npm run site`), the served check (`npm run served`) and the generator that writes the schema and AAS template from the aspect model. |

## How the record is built

An assembly record states one assembly type (`assetKind` Type) or one assembly instance. `identity` is its IEC 61406 identification link, the AAS globalAssetId it resolves to, and its serial number and lot. `classification` names its classes in published systems: the IFC element assembly and the CCI functional class. `hasPart` lists the parts it is made of, each by its ISA-95 material definition identifier, with quantity, unit and basis after the Catena-X quantity semantics of IDTA 02011; a bulk-counted part carries no quantity. A part line carries one occurrence per counted unit: where the part's base-form frame sits in the assembly's frame (location, axis and reference direction, with the length unit), the values of any base-form dimension that varies by occurrence, such as a rod's cut length, and, for a bent part, its bends in order: the straight before each, the rotation of its plane, its angle and its centreline radius, and the straight after the last. From 0.4.0 an assembly type built on a host states the unit it is per (`declaredUnit`, such as FTK of a wall face) so every part line's quantity is per that unit, the published design that rates it (`listing`), and for a layered system each part line's layer (position from face A, IFC layer category, face, thickness) and the manufacturer products listed for it by product key (`listedProducts`), the way a fire-resistance design lists alternate products for each item. From 0.5.0 an occurrence can name the physical item that fills it (`identity`, in the record's own identity shape), as each item in a packed kit carries its tag. `assemblyAttributes`, `manufacturerOccurrence`, `constructionOccurrence` and `installationOccurrence` hold the values of the IFC property sets of those names; `process` is the ISA-95 job order and job response that produced the assembly; `status` its lifecycle status; `fabricationFiles` its geometry and machining files; and `provenance` who authored the record, when, from which sources, and whether it is illustrative.

Every unit is a UN/CEFACT Recommendation 20 code. Classes are named in published systems (ETIM, IFC, CCI, read through the buildingSMART Data Dictionary) by code, version and URI. Every value carries its basis: measured, derived (with its method), a default (with its source) or substituted. A file the record depends on (an ISO 10303-242 or ISO 10303-238 model, a DSTV file) is referenced by URI and SHA-256, never embedded.

## The specification limit record

A specification limit record states the limits a design puts on the values of one assembly record, after the characteristics of QIF 3.0: `recordId`, its own identifier; `governs`, the assembly record it applies to, by that record's `materialDefinitionId` and the assembly-record version it is stated against; and `limits`, each with a `target` (an occurrence by its `occurrenceId`, and either one of its parameters by `propertyUri` or one of its bends by `index` and `field`, `angle`), `max`, `min` or both as quantities, `definedAsLimit` and a `basis`. As QIF's DefinedAsLimit, `definedAsLimit` true makes `max` and `min` actual limits, a design range; false makes them deviations from the nominal the governed record states, a tolerance, either of which may be negative. An optional `classRef` cites a general tolerance class by organisation, designator, year and class; it applies to every value of the governed record that has no limit of its own in the record, and a limit on a target overrides it. The class's values belong to the cited standard and are not restated. The record carries no geometric tolerance (form, position, datums) and names no issuer: the design release that carries it issues it.

Four rules hold across records, which a schema cannot state. Every consumer of a specification limit record applies them:

1. A limit's unit is the unit of its nominal in the governed record.
2. When `definedAsLimit` is true, `max` is at or above `min`.
3. A limit's target resolves: to the governed record, to the occurrence it names in that record, and to the parameter or bend it names in that occurrence.
4. A record holds at most one limit per target.

A design release carries a specification limit record as one of its files: an entry whose role is `other`, its file referenced by URI and SHA-256 with media type `application/json` and format `specification-limit-0.1.0` (`specification-limit-` and the record's version), naming the same assembly record the limit record governs. A consumer refuses a file of that format that does not validate against the version it names, and a limit record carried for a record other than the one it governs.

## Shared definitions

A unit of measure, a quantity, a classification reference, a file reference, a record identifier and the basis of a value are not defined here: the records refer to shared, openly published definitions at an immutable versioned URL each, listed in `references.json`:

- `https://schemas.ectropy.ai/v/2.0.0/_definitions/units.schema.json`
- `https://schemas.ectropy.ai/v/0.1.0/_definitions/classification-ref.schema.json`
- `https://schemas.ectropy.ai/v/0.1.0/_definitions/file-reference.schema.json`
- `https://schemas.ectropy.ai/v/0.8.0/flow/flow-common.schema.json`
- `https://schemas.ectropy.ai/v/1.0.0/_definitions/record-id.schema.json` (from 0.6.0, the specification limit record's own identifier)

A versioned URL never changes, so neither does what a version of a record accepts. The check fetches each one, refuses it unless its bytes match the pinned SHA-256, and validates the examples against it.

## What is not here

A modelling tool, a fabrication planner or a product catalogue. Any one party's way of designing, pricing, scheduling or deciding. The standard names the published standards it relates to (ISA-95, IEC 61406, the IDTA submodel templates, IFC, ETIM, UN/CEFACT Recommendation 20) by their identifiers; it does not reproduce them.

## Using the standard

- **A version:** fetch `https://openassemblies.org/{record}/{version}/{record}.schema.json`, where `{record}` is `assembly-record` or `specification-limit`. A published version's bytes never change; new content is a new version at a new path.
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

The generator writes every record's files; the two rules a SAMM model cannot state (a limit carries `max`, `min` or both; a target names a parameter or a bend, not both) it adds to the generated schema, and the aspect model's descriptions state them. CI regenerates both from the aspect model and fails when they differ from what is committed.
