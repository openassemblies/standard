# Changelog

## 0.8.0

`assembly-record` 0.6.0, additive: every 0.5.0 record is a valid 0.6.0 record. An assembly type can state which values its variables may take:

- A parameter's `range`: `lower`, `upper` and `increment`, each a quantity, as IFC's bounded property value and IEC 61360's MIN and MAX. The parameter's `numericValue` is the set point. Both bounds are inclusive and an absent bound is open. The schema refuses a range with neither bound, an increment without `lower`, a bound without its unit, and any other property.
- A bend's `ranges`: a range on any of its fields, keyed `straightBefore`, `rotation`, `angle` or `centerlineRadius`; the bend field's quantity is the set point.
- A part line's `allowedParts`: two or more part records, each named once, of which the line's `materialDefinitionId` is one, the set point.
- The rules a schema cannot state (units, bound order, set point within the bounds, the increment's step in decimal, a range and `allowedParts` read only on an assembly type, the set point a member of `allowedParts`) are stated in the README and the aspect model, and the check proves them on seeded defects.
- The bend list's description states that a bend's position counts from 1.

The README states how a specification limit renders into absolute bounds: a deviation (`definedAsLimit` false) as the nominal plus its `min` and its `max`, in decimal, at the definition's version; a deviation whose target states no nominal does not render. It states that a bend target's index counts from 1. `specification-limit`'s files are unchanged.

New examples, every figure in them sample data: a panel bay type whose width is 600 mm or 1200 mm and whose height is cut to order, a conduit kick type whose angle and straight are ranged, and a cut border cross tee type filled from a 2 ft or a 4 ft stock tee. Every earlier assembly-record example is also checked against 0.6.0.

## 0.7.0

`specification-limit` 0.2.0, additive: every 0.1.0 record is a valid 0.2.0 record. A limit can name every value of a bend:

- A bend target's `field` names any of the assembly record's bend fields: `angle`, `centerlineRadius`, `rotation` or `straightBefore`. A limit on `centerlineRadius` or `straightBefore` is in the nominal's length unit, one on `angle` or `rotation` in degrees (DD). A bend target resolves only when the governed record's bend states the field it names. The four cross-record rules of 0.1.0 apply unchanged.
- A design release carries a 0.2.0 record as a file of role `other` and format `specification-limit-0.2.0`.
- One citation of a standard, `Citation` (organisation, designator, year, optional clause), defined once: `classRef` is a `Citation` and the class within it, and the assembly rule cites its standard as a `Citation`. Every 0.1.0 `classRef` validates unchanged.

`design-change` 0.1.0 and `design-release` 0.1.0, new records: what changed in a design and why, who authored and approved it, and the release of one record at one version, its files and its state. Only an approved change releases a design; a superseded release names its successor; neither record is ever edited. Each record's own identifier is the shared record identifier.

`assembly-rule` 0.1.0, a new record: a rule over a run of an assembly -- its scope, an aggregate over one field, its bounds as quantities, their basis and the standard they are read from, cited as specification-limit 0.2.0's `Citation`.

The conduit offset's limits example adds a minimum centreline radius on bend 1, read from NFPA 70 (2017) Chapter 9 Table 2, and is stated against 0.2.0. New examples: the trapeze hanger released at release 1 by its first change, then a change that widens its channel and release 2 superseding release 1, each release carrying the limit record; the conduit offset's total bend angle between pull points (NFPA 70 (2017) 358.26); and a trapeze hanger support spacing whose figure is sample data. The check proves each record's schema on seeded defects. `assembly-record` is unchanged.

## 0.6.0

`specification-limit` 0.1.0, a new record: the limits a design states on the values of one assembly record, issued by the design release that carries it, apart from the record it governs. `assembly-record` is unchanged.

- `recordId`, the record's own identifier, and `governs`, the assembly record it applies to (its `materialDefinitionId` and the assembly-record version it is stated against).
- `limits`, each with a `target` (an occurrence, and one of its parameters by `propertyUri` or one of its bends by `index` and `field`), `max`, `min` or both as quantities in the nominal's unit, `definedAsLimit` (QIF 3.0's DefinedAsLimit: true, actual limits; false, deviations from the nominal) and a `basis`. The schema refuses a limit with neither `max` nor `min`, and a target that names both a parameter and a bend, or neither.
- `classRef`, optional: a general tolerance class by organisation, designator, year and class, applying to every value without a limit of its own.
- The four rules consumers apply across records (the limit's unit is its nominal's; `max` at or above `min` when `definedAsLimit` is true; the target resolves; one limit per target), and how a design release carries the record (a file entry with role `other` and format `specification-limit-0.1.0`), are stated in the README.

Two examples: the trapeze hanger's rod cut lengths with a tolerance and a design range, and the conduit offset's bend angles with an angular tolerance and an angular design range. Every figure in them is sample data, chosen to show the shape and marked as such in its basis; none is taken from a published tolerance table. The record's identifier refers to the shared record identifier definition, now pinned at `https://schemas.ectropy.ai/v/1.0.0/_definitions/record-id.schema.json`.

## 0.5.0

`assembly-record` 0.5.0, additive: every 0.4.0 record is a valid 0.5.0 record. An occurrence can name the physical item that fills it:

- An occurrence's `identity`: the item's IEC 61406 identification link, the AAS globalAssetId it resolves to, and its serial number and lot, in the same shape as the record's own `identity`. It is present once an item is assigned to the occurrence, as when a kit is packed and each item carries its tag, and absent on an assembly type, whose occurrences are positions in a design.

The trapeze hanger example now names the tag of each packed item (the channel, both rods and both anchors) on the occurrence it fills, and is stated against 0.5.0.

## 0.4.0

`assembly-record` 0.4.0, additive: every 0.3.1 record is a valid 0.4.0 record. An assembly type can now state itself as a system type built on a host, as IFC states a wall type with its material layer set:

- `declaredUnit`: the unit one assembly is stated per (a UN/CEFACT Recommendation 20 code), such as FTK for a partition stated per square foot of its face. Every part line's quantity is per one declared unit.
- `listing`: the published design that rates the type (a UL fire-resistance design, a standard designation, an evaluation report or a manufacturer data sheet), by kind and reference. The rated values are `assemblyAttributes` whose basis names the listing.
- A part line's `layer`: the layer it fills, after the IFC material layer: position from face A, IFC layer category, face and thickness.
- A part line's `listedProducts`: the manufacturer products listed for the slot, each by its product key (manufacturer slug and the manufacturer's product identifier), any one of which conforms; the line's `materialDefinitionId` names the generic material the slot calls for.

A new example states a one-hour steel-stud partition with Type X gypsum board per square foot of face, listed against UL design U419.

## 0.3.1

First publication. `assembly-record` 0.3.1: Assembly record, served at `https://openassemblies.org/assembly-record/0.3.1/assembly-record.schema.json`, with its AAS submodel template and its SAMM aspect model (`urn:samm:org.openassemblies.assembly-record:0.3.1`).

assembly-record 0.3.0 was never published. 0.3.1 is 0.3.0 with each reference to a shared definition pinned to that definition's immutable versioned URL, so that what the record accepts cannot change when a shared definition does:

- `https://schemas.ectropy.ai/v/2.0.0/_definitions/units.schema.json`
- `https://schemas.ectropy.ai/v/0.1.0/_definitions/classification-ref.schema.json`
- `https://schemas.ectropy.ai/v/0.1.0/_definitions/file-reference.schema.json`
- `https://schemas.ectropy.ai/v/0.8.0/flow/flow-common.schema.json`

The pinned versions are the ones the unversioned URLs 0.3.0 referred to served on 2026-11-18, so a record valid against 0.3.0 on that date is valid against 0.3.1. Descriptions are worded for publication; nothing else changes.
