# Store raw pedal controls; derive Mode, Variant and Effect

The pedal has no MIDI control for Mode or Variant as such: a Channel's Mode comes from its toggle position (CC 21/23, 1–3) combined with its Swap dip, and its Variant comes from which side of noon its Modify knob sits (CC 17/19). The Working State and Preset files therefore store exactly those raw control values (toggle position, Swap dips, Modify 0–127), and Mode, Variant and Effect are always derived, never stored.

We rejected storing `mode: 1–6` and `variant: 'A'|'B'` directly because it duplicates information the pedal holds in its controls, invites the two to disagree (e.g. Variant B stored with Modify below noon, or Mode 5 on an unswapped Left Channel), and forces lossy conversion when sending. The derived model matches the pedal one-to-one, so a Slot's contents and the Working State can be compared field by field.

## Consequences

- There is no `variant` or `mode` field in the Preset schema; do not add one.
- Flipping a Swap dip or moving Modify across noon changes the Channel's Effect and its knob labels immediately.
- The Modify A↔B crossover value is not documented and must be measured (docs/hardware-checks.md #2); keep it a single constant in the MIDI map.
