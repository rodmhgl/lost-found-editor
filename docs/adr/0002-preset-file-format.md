# Preset files are a flat, raw param map keyed by frozen param IDs

A Preset file (`*.lfpreset.json`) holds a small envelope (`format`, `schemaVersion`, `appVersion`, `id`, `name`, `notes`, `createdAt`, `modifiedAt`) and a `params` object. `params` is flat, keyed by the MIDI map's param IDs, and holds the raw value the editor sends for each preset-scoped param: exactly the shape of the Working State and of a Slot Map snapshot. A Bundle (`*.lfbundle.json`) embeds full Preset objects, each keeping its own `id`.

We rejected a grouped layout (`left`/`right`/`global`/`dips`) because it is nicer to hand-edit but needs a translation layer in both directions, and it breaks the field-by-field comparison between Preset, Working State and Slot that ADR 0001 relies on. We rejected keying by CC number because it is unreadable and ties files to the MIDI map. We rejected semantic values (booleans, `"series"`) for the reasons in ADR 0001.

## Consequences

- Param IDs in `map.ts` are a public file contract. Renaming one requires a `schemaVersion` bump and a migration.
- Adding a preset param also bumps `schemaVersion` (its migration fills in the map default), so an older app refuses the newer file instead of dropping the new param on save.
- `midiMapVersion` is not stored: files do not reference CC numbers, and any change in what a value means is a schema change with a migration.
- Files with a newer `schemaVersion` than the app understands are refused, never loaded best-effort, so an older app cannot silently drop fields on save. Older files are migrated step by step.
- On load, missing params take map defaults, unknown params are dropped with a warning, and values are normalised the way the pedal decodes them (toggles to 1/2/3, switches ≥1 to 127) then clamped.
- Identity is the UUID `id`, not the name or filename, so Slot Map links survive Rename and backup restores.
