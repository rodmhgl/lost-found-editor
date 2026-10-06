# Hardware checks

Facts the manuals don't settle. Must be resolved on a real pedal before M4 (Presets).

| # | Question | Affects | Result |
| --- | --- | --- | --- |
| 1 | CC 52 "Stop Ramping" polarity (manual: 0 = on, ≥1 = off) — does 127 stop or run ramping? | Ramping control | Manual is right: 0 stops the ramp, ≥1 lets it run. "Ramping ON = 127" is correct. |
| 2 | Modify A↔B crossover value on CC 17/19 (63/64/65?) and width of the noon dead zone | Variant derivation, labels | Dead zone 58–69 is noon (no effect); 57 is A, 70 is B. Symmetric: 58 values each side. |
| 3 | Which Slots hold Bank presets 3/4 (Bank dip on)? | Toggle Slots, Slot grid | Slot 3 = toggle left, Slot 4 = toggle right (Bank on). PC 1–4 always recall Slots 1–4 whatever the Bank dip says; recalling a Slot does not change the Bank dip. |
| 4 | Does Save (CC 111 / hold-both + PC) capture values set over MIDI, or only physical knob positions? | Store to pedal | Yes: a save captures values set over MIDI. |
| 5 | After a MIDI value is set, does moving the physical knob jump immediately or pick up? | Sync Status | Jump. Touching a physical knob takes over at once, overriding the MIDI value. |
| 6 | Is Hold via CC 105/106 momentary or latched, and does the Latch dip change that over MIDI? | Hold UI | Neither: it's a level. ≥1 engages Hold and it stays on until 0 releases it. The Latch dip makes no difference over MIDI. Same for L (105) and R (106). |
| 7 | Are footswitch states, subdivisions, Spill/Glue/EQ/Alt, Spread saved per Slot? | Preset contents | All appeared to come back after recall, judged by ear (the pedal sends no MIDI to read back). |
| 8 | Is Clock Listen (CC 51) global or per Slot? | Global Settings | Per Slot: recalling a Slot restores its saved Clock Listen. Moved into Presets. |
| 9 | Factory presets: two (MIDI manual) or four incl. Bank (pedal manual)? | Slot Map defaults | Four (pedal manual is right). Slots 1 and 2 hold End Credits and Light Sleeper; Slots 3 and 4 hold Synth Tower and Candy. Which Slot holds which was not recorded. |
| 10 | Does CC 104 (Alt Menu) change how physical knobs behave, and is it needed at all from the editor? | Hidden Options | Yes: CC 104 ≥1 makes the physical knobs control Hidden Options, like holding both footswitches, and CC 104 = 0 returns them to normal. The editor doesn't need it, since Hidden Option CCs (e.g. CC 28 Glue) work directly without it. |
| 11 | PC 0 is documented as "Live", but while testing #3 it put the pedal in full bypass. Is it bypass, or Live while the pedal was already bypassed? | Live, Sync Status, MIDI channel wizard | Live. The pedal was already bypassed; PC 0 does not change bypass state. |
| 12 | Factory defaults for ALT (CC 24/26) and Ramp Speed (CC 20): the manual's Hidden Options page shows no value. Is noon right? Send All pushes these. | Hidden Options, Send All | Open. The editor assumes noon (64). |
| 13 | Does Factory Reset (CC 56) also reset the MIDI channel and Dry Kill, and what state is the pedal in afterwards? | Factory Reset, Global Settings, Sync Status | Open. The editor keeps its MIDI channel and Dry Kill, and marks the Sync Status Possibly Stale; the Virtual Pedal returns every other control to its default. |
| 14 | Is Dry Kill (CC 57) global, as the manual implies, or saved per Slot like Clock Listen (#8)? | Global Settings, Preset contents | Open. The editor treats it as a Global Setting: not in Presets or Send All. |
| 15 | Does PC 0 (Live) make the pedal take its physical knob and toggle positions at once, or keep the values it held (from a Slot or MIDI) until a knob is touched? | Live, Sync Status, undo history (#36) | At once: PC 0 makes the pedal take its physical knob and toggle positions immediately. Going Live replaces the whole state, so the editor marks the Sync Status Possibly Stale and (#36) clears the undo history. |
| 16 | Resonator Type (firmware 2.0): CC 33 is documented (Hybrid = 0/1, Clean = 2, Clipped = ≥3). Undocumented CC 31 is reported to be Resonator Type for the Left Channel when L Swap is on. Does CC 31 do that? Is CC 33 then Right-only, or are the two separate per-Channel settings? Saved per Slot? Default Clean? | Hidden Options, Mode 5B, Presets | Open. CC 33 from the v2.0 MIDI manual; CC 31 from user reports only. |
