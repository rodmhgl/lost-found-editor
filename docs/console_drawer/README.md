# Handoff: Console + Data Drawer (option 4a)

## Overview
The main editor screen for `rodmhgl/lost-found-editor`. It is a single-screen console that mirrors the pedal's geometry: Left Channel, centre controls, Right Channel. It covers every control in `src/midi/map.ts`, the Sync Status, footswitches and Hold, tempo, and both dip banks. A slide-over **Data drawer** has three tabs: Parameters, MIDI Monitor and Slots.

## About the design files
`Lost and Found Editor.dc.html` is a **design reference built in HTML**. It shows the intended look and behaviour. It is not production code. Recreate the design in the repo's existing stack (React + TypeScript + Vite + Zustand). Use its patterns: `PARAMS` from `map.ts`, the derive functions in `src/model/derive.ts`, `setParam` in `editorStore`, and the components in `src/ui/`. The reference file contains several options; build only **4a** (section "4", the top of the page). Open the file in a browser to try it. All controls work, and the MIDI messages it logs are what the real app should send.

## Fidelity
**High fidelity.** Colours, type, spacing and interactions are final. The CC numbers and labels already match `map.ts` / SPEC.md. Where they differ, map.ts wins.

## Layout (1280 px design width; scale per SPEC §5.11)
```
┌ Top bar 52px ─────────────────────────────────────────────────────────────┐
│ L+F/EDITOR · [Sync pill] · MIDIbox·CH 02 ··· 01 · Low Tide  edited ···    │
│                       [DATA ▸][SEND ALL][COMPARE A][RANDOMIZE][SAVE TO 01]│
├ Slot rail 220px ┬ Main column (flex:1, min-width:0, padding 18, gap 16) ──┤
│ TOGGLE SLOTS    │ grid: minmax(0,1fr) 250px minmax(0,1fr), gap 16         │
│ 2×2 tiles (1–4) │ ┌ LEFT panel ┐ ┌ Centre col ┐ ┌ RIGHT panel ┐          │
│ SLOTS 5–122     │ │ mode list  │ │ Routing    │ │ mode list   │          │
│ list rows       │ │ Effect name│ │ Mix  Blend │ │ Effect name │          │
│                 │ │ TIME MODIFY│ │ Hidden·Mstr│ │ MODIFY TIME │          │
│                 │ │ Hidden: ALT│ │ Spill Glue │ │ Hidden: ALT │          │
│                 │ │   EQ       │ │ Wet  RampSp│ │   EQ        │          │
│                 │ │ [FS][HOLD] │ │ Spread 3way│ │ [FS][HOLD]  │          │
│                 │ └────────────┘ │ Tempo card │ └─────────────┘          │
│                 │                └────────────┘                          │
│                 │ Dip strip: RAMP/EXP 61–68 (8) │ CUSTOMIZE 71–78 (8)    │
└─────────────────┴───────────────────────────────────────────────────────────┘
Data drawer: absolute, top 53px, right 0, bottom 0, width 560px; slides over the content.
```

### Panels
- **Panel card:** bg `#fbf8f1`, 1px `#1d1b17` border, radius 10, padding 18 (channels) or 16 (Routing). Inner sections are spaced with gap 18.
- **Channel header:** "LEFT" / "RIGHT" in Archivo 700 12px, letter-spacing .16em. LEFT is amber and RIGHT is ink. The footswitch state ("ENGINE ON" / "BYPASSED") sits on the right in Plex Mono 11px `#6f6a60`.
- **Mode list:** 3 rows, padding 9×12, radius 6, 1px border. The active row has an ink border and `#ece7db` bg; inactive rows have a `#d4ccbb` border and a transparent bg. The Mode name is Archivo 700 14px. The "A · B" Variant names are on the right in Mono 11px, ellipsised.
- **Effect readout:** ink rule above and below, padding 12 0. The first line reads "MODIFY {A|B|—} · {amount%|noon}" in Mono 10px, letter-spacing .12em. Below it is the Variant name (or "No effect") in Archivo 700 26px/1.15, font-stretch 85%.
- **Main knobs:** 92 px (Mix/Blend 84 px).
  - The ring is a conic-gradient arc starting at 225deg and 270deg long: amber for Left, ink for Right/master, track `#d4ccbb`. The ring is 5px wide, so the disc sits inside 5px padding.
  - Disc: `radial-gradient(circle at 50% 30%, #fffdf8, #e6dfd0 75%)`, shadow `0 6px 12px rgba(60,40,10,.18), inset 0 1px 0 rgba(255,255,255,.9)`.
  - Pointer: 3×20 ink bar, 7px from the top. Rotation is −135° + value/127 × 270°.
  - The caption is the **Effect-specific** meaning in upper case (e.g. SIZE, DECAY), Archivo 700 11px, letter-spacing .14em. The value is in Mono 12px `#6f6a60`.
- **Hidden strips:** bg `#ece7db`, radius 8, padding 10×12, with a "HIDDEN" label in Mono 9px. Knobs are 44 px with a 3px ring, a `#fbf8f1` disc and a 2×10 pointer. The master strip is a 2×2 grid (Spill, Glue, Wet Volume, Ramp Speed) with the Spread 3-way below it ("L only / Both / R only"; the active option is ink with paper text).
- **Footswitch row:** a 2-column grid with gap 8.
  - Bypass button: 12px LED (amber when on, empty when bypassed) plus "ON" / "BYPASSED" and "FOOTSWITCH · CC 103/102".
  - Hold button: "HOLD · {Effect Hold name}" (FREEZE, INFINITE, PAUSE…) and "press & hold · CC 105/106". It fills amber while pressed.
- **Routing:** a 3-way segmented control (L→R / L+R / R→L) on a `#f3efe6` track, padding 4. Below it, a description in Archivo 12px `#4a463f`, e.g. "Series — Left feeds Right · Blend = level of Right".
- **Tempo card:** a 76px circular TAP button (1.5px ink border; flashes amber for 120ms per tap) and the BPM in Archivo 700 26px. Under that are the L / R subdivision pickers (13 values, CC 53/54) and a Ramping row (CC 52; ink bg when ON). The header note reads "shared tempo" or "L/R unsynced" (from the Unsync dip).
- **Dip strip:** two banks of 8 vertical switches. Each switch is a 16×30 track `#ece7db` with a `#bfb6a3` border and a 10×12 thumb: at the top and amber when on, at the bottom and `#b5ad9c` when off. Labels are Mono 9px. Sweep shows B/T and Polarity shows F/R.
- **Slot rail:** the Toggle Slot tiles (58px tall) show "01 · TOGGLE R / 02 · TOGGLE L / 03 · L · BANK / 04 · R · BANK" plus the Preset name; the active tile has an amber border. Below them is the 5–122 list (rows padding 7×8; the active row has `#ece7db` bg).
- **Sync pill:** a pill with a 1px border in the status colour, an 8px dot, and the label in Archivo 600 11px.
  - In Sync: ink.
  - Possibly Stale: amber.
  - Unknown: `oklch(0.55 0.16 30)`.

### Data drawer
- **Container:** bg `#f3efe6`, 1.5px ink left border, shadow `-14px 0 32px rgba(60,40,10,.16)`. It opens by translating from `translateX(101%)` to `0` over 280ms with `cubic-bezier(.2,.8,.2,1)`.
- **Tab bar:** 44px tall. The tabs are PARAMETERS, MIDI MONITOR and SLOTS; the monitor tab carries a count badge. The active tab is ink with paper text. A × close button sits on the right. The top-bar DATA button toggles the drawer and is inverted (ink bg) while the drawer is open.
- **Parameters tab:** grid `96px 56px 40px minmax(0,1fr) 32px 52px`, rows 32px tall.
  - Columns: Param, Layer (main/hidden), CC, a draggable value bar (14px tall; fill amber for L, ink for R, `#6f6a60` for master; a noon tick on the Modify rows), Val, and the Ramp/Exp target checkbox (only on L Time, L Modify, Blend, R Modify and R Time; it toggles dip CC 61–65).
- **MIDI Monitor tab:** rows `68px 40px 48px 48px 1fr`: time (mm:ss.s), type (CC/PC), number, value, decoded label. Newest first, capped at about 15 rows. Repeated sends of the same CC update the newest row instead of adding one. CLEAR empties the log. Empty state: "Move a control to see outgoing messages."
- **Slots tab:**
  - Selected-Slot card: "SLOT nn · TOGGLE RIGHT…/MIDI ONLY", the Preset name in Archivo 700 22px, the Effect summary, and two buttons: RECALL · PC n, and SEND ALL + STORE · CC 111 (this one confirms before overwriting, per SPEC §5.7).
  - Below it, a 14-column grid of 122 cells, 28px tall:
    - Toggle Slots 1–4: amber
    - Known Slots: `#d4ccbb`
    - Empty Slots: `#e9e3d6`
    - Active Slot: ink with a 2px amber outline

## Interactions
- **Knobs and bars:** drag with delta = dx − dy at 0.55 per px, or 0.12 with ⇧ held. Double-click resets to the default or detent. Add wheel and arrow-key input per SPEC §5.11. Throttle sends to 1 per 5 ms.
- **Live labels:** Mode, Variant, Effect, knob captions and the Hold name all come from the existing `derive.ts` / `effects.ts`. They update as soon as Modify crosses the 58–69 dead zone.
- **Hold:** pointerdown sends 127; pointerup, pointerleave or pointercancel sends 0. This is momentary, per SPEC §5.4.
- **Tap:** sends CC 93. BPM is the mean of the last ≤4 taps that fall within 2.5 s.
- **Sync Status:** follow SPEC §5.2. (The prototype lets you click the pill to cycle the states; that is for demo only.)
- **Compare / Randomize:** these are §10 post-parity features. Keep the buttons hidden or disabled for v1.

## State
Use the existing `WorkingState` and `PerformanceState`, plus:
- UI state: `drawerOpen: boolean` and `drawerTab: 'params' | 'monitor' | 'slots'`. Persist both with the layout settings.
- Monitor: the existing Virtual Pedal / transport message log (`RawMidiPanel` and the decoded log already exist), reused for the outgoing stream.

## Mapping to existing repo components
- **Knob:** `src/ui/Knob.tsx`. It needs a `size` prop (92/84/44) and the arc styling.
- **Modify knob:** a bipolar Knob with a noon detent. `MODIFY_NOON*` already exists.
- **Toggles:** `Toggle3.tsx` for the mode lists, Routing and Spread.
- **Dips:** `DipSwitch.tsx` for both dip banks.
- **Footswitches:** `Footswitch.tsx` for bypass and `HoldButton.tsx` for Hold.
- **Panels:** `panels/ChannelPanel.tsx` gains the hidden strip and the footswitch row. `panels/HiddenOptionsPanel.tsx` becomes the centre "Hidden · Master" strip.
- **Top bar:** `ConnectionBar.tsx` becomes the top bar and adds the Sync pill.
- **Drawer:** a new `DataDrawer.tsx` that hosts `ParamTable`, `RawMidiPanel` (monitor) and `SlotGrid`.
- **Styles:** put the tokens below into `app.css` as CSS variables.

## Design tokens
- **Colours:**
  - Paper `#f3efe6`
  - Card `#fbf8f1`
  - Inset `#ece7db`
  - Track `#e6dfd0`
  - Rule-light `#d4ccbb`
  - Border-soft `#bfb6a3`
  - Muted-2 `#b5ad9c`
  - Muted `#6f6a60`
  - Text-2 `#4a463f`
  - Ink `#1d1b17`
  - Accent (amber) `oklch(0.66 0.16 58)`
  - Warning `oklch(0.55 0.16 30)`
- **Type:**
  - Archivo (variable: wdth 62–125, wght 400–800) for labels and names.
  - IBM Plex Mono 400/500/600 for values, CCs and the monitor.
  - Sizes: 9 / 10 / 11 / 12 / 13 / 14 / 22 / 26 px.
  - Caps labels use letter-spacing .12–.16em.
- **Radii:** 3 (dip), 4–5 (segments), 6 (buttons, rows), 8 (strips, footswitches), 10 (panels), 20 (pill).
- **Spacing:** gaps of 4 / 6 / 8 / 10 / 12 / 14 / 16 / 18 / 20. Panel padding is 14–18.
- **Shadows:**
  - Knob: `0 6px 12px rgba(60,40,10,.18)`
  - Drawer: `-14px 0 32px rgba(60,40,10,.16)`

SPEC says "theme (dark default)". This paper theme should become the light theme. A dark theme can reuse option 1a in the same file.

## Assets
None. There are no images, icons or brand marks, so the design meets the SPEC branding rule ("L+F / EDITOR" is an original wordmark).

## Screenshots (1x, 1282×942)
- `screenshots/00-console-drawer-closed.png` — full console, drawer closed
- `screenshots/01-drawer-parameters.png` — Parameters tab
- `screenshots/02-drawer-midi-monitor.png` — MIDI Monitor with sample messages
- `screenshots/03-drawer-slots.png` — Slots tab (selected Slot card + 122-Slot map)

## Files
- `Lost and Found Editor.dc.html`: the full prototype. Option 4a is the first section. Its logic class at the bottom holds the reference behaviour (`extra()`, `drag()`, `push()`).
