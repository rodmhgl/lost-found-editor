# Lost+Found Editor

A free editor/controller for the Lost + Found stereo multi-effects pedal. The pedal only receives MIDI, so the editor holds its own belief about what the pedal is doing.

## Pedal structure

**Channel**:
One of the pedal's two effect halves, Left or Right, each with its own Mode, TIME, MODIFY, ALT, footswitch and Hold.
_Avoid_: Side, half, lane. Never shorten **MIDI channel** to "channel".

**MIDI channel**:
The MIDI channel (1–16) the pedal listens on; default 2.
_Avoid_: channel (unqualified)

**Mode**:
One of six effect types, 1–6: Reverb, Pitch, Warp (left set), Delay, Synth, Bend (right set). A Channel's Mode is determined by its toggle position (1–3) and its Swap dip.
_Avoid_: Family, algorithm, program

**Variant**:
A or B within a Mode. Not set independently: it is determined by the Channel's Modify value (below noon = A, above noon = B, noon = no effect; noon is the dead zone 58–69).
_Avoid_: Version, flavor

**Effect**:
One of the 12 Mode + Variant combinations, e.g. "2B Pitch Repeater". Determines what TIME, MODIFY, ALT and Hold mean.
_Avoid_: Algorithm

**Modify**:
A bipolar knob per Channel that selects the Variant (which side of noon) and its amount (distance past the noon dead zone).

**Hold**:
The Effect-specific secondary function engaged by holding a Channel's footswitch (Freeze, Pause, Infinite, etc.).

**Hidden Options**:
Settings reached on the pedal by holding both footswitches: ALT, Spill, EQ, Glue, Wet Volume, Spread, Resonator Type.
_Avoid_: Alt menu (that is only the MIDI command to enter the state)

**Resonator Type**:
A Hidden Option (firmware 2.0+), one per Channel, choosing the voicing of the 5B Sympathetic Resonator on that Channel: Hybrid, Clean or Clipped. Affects only the 5B Effect.
_Avoid_: Resonator mode (Mode means one of the six effect types)

## Presets and pedal memory

**Preset**:
A named snapshot of pedal state kept in the editor's library. Keeps its identity when renamed; Duplicate and Save As create a new Preset.
_Avoid_: Patch, program; never use for a pedal memory location

**Library**:
The user's collection of Presets, stored as Preset files in a folder the user chooses, or in the browser's storage.

**Bundle**:
A single file carrying full copies of several Presets, for sharing or backup. Holds no Slot numbers.
_Avoid_: Bank (that is the dip switch), bank export, set list

**Slot**:
One of the pedal's 122 numbered memory locations.
_Avoid_: Preset (for pedal memory), bank position

**Toggle Slots**:
The Slots reachable from the pedal's physical preset toggle: Slot 1 = toggle right, Slot 2 = toggle left; with the Bank dip on, Slot 3 = toggle left, Slot 4 = toggle right.
_Avoid_: "Preset 1 / Preset 2" (the pedal's printed labels, reversed relative to Slot numbers)

**Live**:
The pedal following its physical knobs rather than a stored Slot.

**Working State**:
The single pedal state the editor is currently editing and sending; may be modified relative to the Preset it was recalled from.
_Avoid_: Current preset, patch

**Editor State**:
Everything the editor believes about and controls on the pedal: the Working State, Performance Controls, Global Settings, Sync Status and Slot Map (plus the undo history of Working State edits). Every change goes through one transition.
_Avoid_: App state, store

**Slot Map**:
The editor's belief about what each Slot contains: a snapshot of the stored state plus a link to its source Preset. Never confirmed by the pedal.
_Avoid_: Shadow map

**Global Settings**:
Pedal/editor settings that are not part of a Preset: MIDI channel, Dry Kill. (Clock Listen is saved per Slot, so it belongs to the Preset.)

**Settings**:
The editor's own preferences (auto Send All, send throttle, knob drag sensitivity, theme, UI scale, CC numbers, confirm before overwrite). Never sent to the pedal; kept between sessions.
_Avoid_: Preferences, options; don't confuse with **Global Settings**, which the pedal holds

**Performance Controls**:
Momentary actions never stored in a Preset: Hold, Expression, Ramping on/off, Tap Tempo, and the pedal Random triggers (Random L, R or Both Modes).

## Sync

**Sync Status**:
How far the editor trusts that its state matches the pedal: In Sync (after Send All or recalling a Slot the Slot Map knows), Possibly Stale (after launch, reconnect, or going Live), or Unknown (after a pedal Random trigger or recalling an unknown Slot).

**Pass-through**:
Forwarding MIDI received from another source (e.g. a DAW) to the pedal while updating the editor's state.

**Send All**:
Transmitting the editor's full state to the pedal, making Sync Status In Sync.

**Virtual Pedal**:
A simulated pedal inside the editor that decodes sent MIDI into pedal state, used in place of real hardware.
_Avoid_: Mock pedal, emulator
