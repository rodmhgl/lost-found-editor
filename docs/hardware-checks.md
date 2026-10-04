# Hardware checks

Facts the manuals don't settle. Must be resolved on a real pedal before M4 (Presets).

| # | Question | Affects | Result |
|---|---|---|---|
| 1 | CC 52 "Stop Ramping" polarity (manual: 0 = on, ≥1 = off) — does 127 stop or run ramping? | Ramping control | |
| 2 | Modify A↔B crossover value on CC 17/19 (63/64/65?) and width of the noon dead zone | Variant derivation, labels | Dead zone 58–69 is noon (no effect); 57 is A, 70 is B. Symmetric: 58 values each side. |
| 3 | Which Slots hold Bank presets 3/4 (Bank dip on)? | Toggle Slots, Slot grid | |
| 4 | Does Save (CC 111 / hold-both + PC) capture values set over MIDI, or only physical knob positions? | Store to pedal | |
| 5 | After a MIDI value is set, does moving the physical knob jump immediately or pick up? | Sync Status | |
| 6 | Is Hold via CC 105/106 momentary or latched, and does the Latch dip change that over MIDI? | Hold UI | |
| 7 | Are footswitch states, subdivisions, Spill/Glue/EQ/Alt, Spread saved per Slot? | Preset contents | |
| 8 | Is Clock Listen (CC 51) global or per Slot? | Global Settings | |
| 9 | Factory presets: two (MIDI manual) or four incl. Bank (pedal manual)? | Slot Map defaults | |
| 10 | Does CC 104 (Alt Menu) change how physical knobs behave, and is it needed at all from the editor? | Hidden Options | |
