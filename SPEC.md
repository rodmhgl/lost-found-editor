# Spec: Lost+Found MIDI Editor

**Status:** Draft v3 (domain model settled, see CONTEXT.md and docs/adr/) · **Author:** Rod Stewart · **Date:** 2026-09-28
**Audience:** Claude Code (implementation agent)

---

## 0. Read this first

- **Goal:** A free, MIT-licensed editor/controller for the **Lost + Found** stereo multi-effects pedal, covering the **parity feature set** in §1 (what a complete editor for this pedal is expected to do). Features beyond it are listed in §10 and are not v1 work.
- **Vocabulary:** Use the terms in `CONTEXT.md` exactly (Channel, MIDI channel, Mode, Variant, Effect, Preset, Slot, Working State, Slot Map, Sync Status, …). In particular, "channel" alone always means an effect Channel, never a MIDI channel, and "Preset" never means a pedal memory location.
- **Communication is one-way.** The pedal only *receives* MIDI (via a MIDIBox or similar interface to its ¼" TRS MIDI jack). It sends nothing back. The editor keeps its own belief about pedal state and says how far it trusts that belief (Sync Status, §5.2).
- **Raw controls model:** State stores what the pedal's controls send; Mode, Variant and Effect are derived (ADR 0001).
- **Unverified facts** are tracked in `docs/hardware-checks.md`. All of them must be resolved on a real pedal before M4.
- **Branding:** Do not use Chase Bliss names, logos, artwork or pedal graphics in the UI. Refer to "Lost + Found" only descriptively. Draw all UI from scratch. Do not commit the manuals (they are git-ignored).
- **MIDI source of truth:** §4 is transcribed from the official MIDI manual (v2.0, `Lost+Found_v2_MIDI_Manual.pdf`). Put every CC number, value mapping and derived-value threshold in a single data file (`src/midi/map.ts`).

---

## 1. Parity scope

| Feature | v1 |
| --- | --- |
| Control all pedal parameters remotely | ✅ |
| Access Hidden Options (ALT, Spill, Glue, EQ, Wet Volume, etc.) without dips/menus | ✅ |
| Save/recall Presets to disk | ✅ (Library, §5.6) |
| Save/recall to the pedal's memory | ✅ (Slots, §5.7) |
| Knob labels follow the active Effect | ✅ |
| Every parameter automatable | ✅ via Pass-through (§5.8) |
| Settings retained between sessions | ✅ |
| Resizable UI | ✅ |
| Onboard help for every parameter | ✅ |

Also in v1 because the parity features are unsafe or unusable without them: **undo/redo** (§5.9), **Slot Map** (§5.7), **Virtual Pedal** (§5.3), **Sync Status** (§5.2).

---

## 2. Platform & tech stack

**Browser only.** TypeScript + React + Vite, Web MIDI API, Chrome/Edge. Hosted as a static site on GitHub Pages (rodmhgl). A desktop build (Tauri + midir) was dropped (#22): signing and a second MIDI backend cost more than they add.

- **MIDI:** abstracted behind `MidiTransport { listOutputs(); listInputs(); send(bytes); onMessage(cb) }`. Implementations: Web MIDI and Virtual Pedal.
- **State:** Zustand store.
- **Installable app (PWA):** a web app manifest and a service worker (`vite-plugin-pwa`, Workbox `generateSW`) make the build installable in Chrome/Edge, with its own window and icon, and let it open offline under the GitHub Pages project path. The service worker precaches the whole build, including the self-hosted fonts (Archivo, IBM Plex Mono), so the app makes no third-party requests. A new deploy never reloads the page by itself, since that would drop the MIDI connection: an "Update available" pill with Reload appears in the top bar, and otherwise the update applies on the next launch. On every launch until granted, and again on install, the app asks the browser to keep its storage (`navigator.storage.persist()`). Kept storage still goes when the user clears site data, so the backup reminder stays. Safari still can't run the app, having no Web MIDI.
- **Persistence:**
  - Library: the File System Access API (a user-chosen folder of Preset files, remembered between launches) where available. Otherwise IndexedDB plus explicit Import/Export and a "back up your Library" reminder.
  - Settings and Slot Map: IndexedDB.
- **Tests:** Vitest for map/encode/derive logic; Playwright UI smoke tests against the Virtual Pedal.
- Keep `src/model` and `src/midi` free of UI dependencies so they can be ported (e.g. to a plugin) later.

---

## 3. Pedal model (domain knowledge)

### 3.1 Architecture

Two effect Channels, **Left** and **Right**, each with its own Mode, TIME, MODIFY, ALT, footswitch and Hold. The Channels are routed in series or parallel, mixed with each other via BLEND, and mixed with dry signal via MIX. A master Glue compressor/saturator sits at the end of the chain.

### 3.2 Modes, Variants and Effects

Each Channel's toggle has three positions. The Left toggle selects Modes 1/2/3 and the Right toggle selects Modes 4/5/6. **L SWAP** gives the Left Channel Modes 4–6, and **R SWAP** gives the Right Channel Modes 1–3. A Channel's Mode is therefore **derived** from its toggle position and its Swap dip.

The **Variant** is also derived, from the Channel's **Modify** value: below noon gives A, above noon gives B, and noon gives no effect. Noon is a dead zone, measured on hardware as 58–69 (57 is A, 70 is B; hardware check #2), held as two constants in `map.ts`. The amount is the distance past the dead zone's edge, so 0 and 127 are both 100%. Knob labels, help text and the Hold name follow the derived Effect and change as soon as Modify crosses noon or Swap flips.

| Effect | Mode | TIME | MODIFY | ALT | Hold |
| --- | --- | --- | --- | --- | --- |
| 1A Slow-verb | Reverb | Size | Decay | Diffusion | Freeze |
| 1B Useful Ambience | Reverb | Size | Decay | Diffusion | Freeze |
| 2A Orchestral Swell | Pitch | Swell time | Pitch (−oct, 0, +4th, +5th, +oct) | Feedback | Freeze |
| 2B Pitch Repeater | Pitch | Delay | Pitch (−oct…+oct) | Number of repeats | Freeze |
| 3A Pinging Phaser | Warp | Rate | Poles (up to 64) | Resonance | Pause |
| 3B Spectral Modulator | Warp | Rate | Depth | Resonance | Pause (digital distortion) |
| 4A Tape Echo | Delay | Delay time (≤4 s) | Feedback | Stability (warble/degradation) | Infinite |
| 4B Grain Tumbler | Delay | Grain size | Feedback | Grain shape (plucky→smooth) | Infinite |
| 5A Impulse Synthesizer | Synth | Portamento | Texture | Attack/Release | Infinite (pad) |
| 5B Sympathetic Resonator | Synth | Onset | Feedback | Octave (−1…+1) | Pitch freeze |
| 6A Ensemble Expander | Bend | Rate | Depth | Number of voices | Random (smooth random motion) |
| 6B Gen Lite | Bend | Rate | Depth (noise/mod) | Crinkles & snags | Tape stop |

Because MODIFY selects the Variant, its label shows both parts, e.g. "B · Decay 41%". At noon it reads "No effect".

### 3.3 Global controls

- **MIX:** dry vs. total wet. While ramping on the pedal, the physical MIX knob controls ramp speed. The editor has a separate Ramp Speed CC, so it shows both.
- **BLEND:** in series, the level of the *second* effect; in parallel, the L/R balance.
- **ROUTING:** L→R (series) · L+R (parallel) · R→L (series).
- **Preset toggle:** reaches the **Toggle Slots**. The pedal prints "PRESET 1 / LIVE / PRESET 2" from left to right, but **Slot 1 = toggle right** and **Slot 2 = toggle left**. The UI always says "Slot 1 · Toggle Right" and "Slot 2 · Toggle Left", and never "Preset 1/2". With the BANK dip on, the toggle reaches **Slot 3 = toggle left** and **Slot 4 = toggle right** (sides swapped compared with Slots 1/2; hardware check #3). The UI labels them "Slot 3 · Toggle Left (Bank)" and "Slot 4 · Toggle Right (Bank)".

### 3.4 Hidden Options

- ALT (L & R)
- SPILL: NONE→UNITY. Series routing only. Feeds dry signal into the second effect.
- GLUE: NONE→MAX. Compression, then overdrive.
- EQ L / EQ R: CCW is darker, CW is brighter, noon is flat.
- Wet Volume: noon is unity. Saved per Preset.
- Spread: L only / Both / R only.
- Resonator Type (firmware 2.0+), one per Channel: voicing of the 5B Sympathetic Resonator. Hybrid / Clean / Clipped. Clean (middle) is the original compressed voicing; Clipped soft-clips (saturates) the resonators; Hybrid sits between the two. The Left Channel's only matters when L Swap puts 5B there. Saved per Preset. On the pedal: hold both footswitches and move the 4/5/6 toggle.
- **Dry Kill** is global, not per Preset.

### 3.5 Dip switches

- **Ramp/expression target bank:** L Time, L Modify, Blend, R Modify, R Time, Bounce, Sweep (B/T), Polarity (F/R).
- **Customize bank:** Miso, Spread, Latch, L Swap, R Swap, Unsync, Trails, Bank.
- All dip states are saved with Presets.

### 3.6 Tap tempo

Global tap tempo, plus a per-Channel subdivision (13 values, §4.6). Tap is ignored while synced to MIDI clock. Turning either physical TIME knob cancels tap tempo. Unsync decouples L/R tempo.

---

## 4. MIDI implementation (official)

Input only, over ¼" TRS. Default MIDI channel **2** (1–16, set in Global Settings). Knob and Hidden Option values are 0–127.

- For on/off params the pedal reads **0 = off, ≥1 = on**, and the editor sends **0 / 127**.
- For triggers ("send any value") the editor sends **127**.

```ts
type ParamDef = {
  id: string; label: string; cc: number;
  kind: 'continuous' | 'toggle3' | 'switch' | 'trigger' | 'enum';
  values?: { label: string; value: number }[];  // value actually SENT
  group: 'knob' | 'hidden' | 'toggle' | 'dipLeft' | 'dipRight' | 'footswitch' | 'utility';
  scope: 'preset' | 'global' | 'performance';
  default: number; help: string;
};
```

### 4.1 Knobs

| Param | CC | Value |
| --- | --- | --- |
| L Time | 14 | 0–127 |
| Mix | 15 | 0–127 |
| R Time | 16 | 0–127 |
| L Modify | 17 | 0–127 (also selects L Variant) |
| Blend | 18 | 0–127 |
| R Modify | 19 | 0–127 (also selects R Variant) |

### 4.2 Hidden Options

| Param | CC | Value |
| --- | --- | --- |
| Ramp Speed | 20 | 0–127 |
| L Alt | 24 | 0–127 |
| Spill | 25 | 0–127 |
| R Alt | 26 | 0–127 |
| L EQ | 27 | 0–127 |
| Glue | 28 | 0–127 |
| R EQ | 29 | 0–127 |
| Wet Volume | 30 | 0–127 |

### 4.3 Toggles (3-position)

Pedal decoding: **0 or 1 → position 1, 2 → position 2, ≥3 → position 3**. The editor sends **1 / 2 / 3**. The values are toggle *positions*; the Mode they select depends on the Swap dips (§3.2).

| Param | CC | Pos 1 | Pos 2 | Pos 3 |
| --- | --- | --- | --- | --- |
| L Mode toggle | 21 | Mode 1 (or 4 with L Swap) | Mode 2 (or 5) | Mode 3 (or 6) |
| Routing | 22 | L→R (series) | L+R (parallel) | R→L (series) |
| R Mode toggle | 23 | Mode 4 (or 1 with R Swap) | Mode 5 (or 2) | Mode 6 (or 3) |
| Spread | 32 | L only | Both | R only |
| L Resonator Type | 31 | Hybrid | Clean | Clipped |
| R Resonator Type | 33 | Hybrid | Clean | Clipped |

Resonator Type is new in firmware 2.0; older firmware ignores both CCs. Its default is Clean (v2.0 pedal manual, Hidden Options page). CC 33 sets the Right Channel's; **CC 31**, undocumented in the v2.0 MIDI manual, sets the Left Channel's, for when L Swap puts 5B there. Both are saved per Slot (hardware check #16).

### 4.4 Footswitches

| Function | CC | Value |
| --- | --- | --- |
| R Footswitch | 102 | 0 off / ≥1 on |
| L Footswitch | 103 | 0 off / ≥1 on |
| Alt Menu (= holding both switches) | 104 | 0 exit / ≥1 enter. Switches the physical knobs to Hidden Options. The editor never sends it: Hidden Option CCs work without it (hardware check #10). Available only from the Raw MIDI panel. |
| L Hold (= holding left switch) | 105 | 0 off / ≥1 on |
| R Hold (= holding right switch) | 106 | 0 off / ≥1 on |

CC 105/106 set Hold directly: ≥1 engages Hold and it stays on until 0 releases it. The Latch dip has no effect over MIDI (hardware check #6).

### 4.5 Dip switches (0 off / ≥1 on)

CC numbers run left→right looking down at the pedal. Left bank = 61–68, right bank = 71–78.

| Left bank | CC | | Right bank | CC |
| --- | --- | --- | --- | --- |
| L Time | 61 | | Miso | 71 |
| L Modify | 62 | | Spread | 72 |
| Blend | 63 | | Latch | 73 |
| R Modify | 64 | | L Swap | 74 |
| R Time | 65 | | R Swap | 75 |
| Bounce | 66 | | Unsync | 76 |
| Sweep (0 = B, ≥1 = T) | 67 | | Trails | 77 |
| Polarity (0 = F, ≥1 = R) | 68 | | Bank | 78 |

### 4.6 Other

| Function | CC | Value |
| --- | --- | --- |
| MIDI Clock Listen | 51 | 0 = ignore, ≥1 = follow. Saved per Slot (hardware check #8). |
| Stop Ramping | 52 | 0 = on (ramp stopped), ≥1 = off (ramp runs); confirmed on hardware (check #1). The UI labels it "Ramping", with Ramping ON sending 127 and OFF sending 0. |
| L Tap Subdivision | 53 | enum below |
| R Tap Subdivision | 54 | enum below |
| Factory Reset | 56 | any value (confirm dialog!) |
| Dry Kill | 57 | 0 off / ≥1 on |
| Tap Tempo | 93 | any value |
| Expression (EOM) | 100 | 0–127 |
| Save to Slot | 111 | value = Slot # |
| Random L Mode | 112 | any value |
| Random R Mode | 113 | any value |
| Random Both Modes | 114 | any value |

**Subdivisions (CC 53/54):**

| Value | Subdivision |
| --- | --- |
| 0 | thirty-second |
| 1 | sixteenth |
| 2 | triplet sixteenth |
| 3 | eighth |
| 4 | triplet eighth |
| 5 | dotted eighth |
| 6 | quarter |
| 7 | triplet quarter |
| 8 | dotted quarter |
| 9 | half |
| 10 | dotted half |
| 11 | whole |
| >11 (send 12) | double whole |

### 4.7 Program Change & Slots

- **122 Slots.** Slots 1–4 are the Toggle Slots (1 = toggle right, 2 = toggle left; with Bank on, 3 = toggle left, 4 = toggle right). PC n always recalls Slot n: the Bank dip does not remap PCs, and recalling a Slot does not change the Bank dip. Slots 1–4 ship with the four factory presets listed in the pedal manual, two per bank (the MIDI manual says two; hardware check #9).
- **Recall:** send PC n. If the Slot is empty, nothing happens. **PC 0** puts the pedal in Live mode. It does not change bypass state, so a bypassed pedal stays bypassed (hardware check #11).
- **Save:** send CC 111 with value = Slot #. The editor's flow is Send All, then CC 111 = n. A save captures values sent over MIDI (hardware check #4).
- **Set pedal MIDI channel:** power up while holding both footswitches; the pedal adopts the MIDI channel of the **first Program Change** it receives. The editor provides a wizard that walks through this and then sends PC 0 on the chosen MIDI channel.
- The manual documents no SysEx, preset dump or MIDI out/thru. Assume none.

### 4.8 Clock

The pedal follows external MIDI clock when CC 51 ≥ 1. In v1 the editor only forwards clock through Pass-through. Generating clock is post-parity (§10).

---

## 5. Features (v1)

### 5.1 Device connection

- MIDI output dropdown (auto-refreshes on hot-plug; includes **Virtual Pedal**), MIDI input dropdown, MIDI channel selector and a connection indicator.
- **Send All** pushes the full Working State to the pedal in this order: dips → toggles → Hidden Options → knobs → footswitches → subdivisions. Messages are throttled (~2 ms apart, configurable).
- Auto Send All on connect (setting, default on).
- Test button: toggles the R footswitch on and off so the user can see the LED change.

### 5.2 Sync Status

A single indicator shows how far the editor trusts that the Working State matches the pedal:

| Status | Entered when |
| --- | --- |
| **In Sync** | After Send All, or after recalling a Slot the Slot Map has an entry for |
| **Possibly Stale** | On app launch or reconnect, after going Live (PC 0, including the MIDI channel wizard), after a Factory Reset (hardware check #13), and while a recalled Preset or New is being sent (or can't be, with no output connected) |
| **Unknown** | After a pedal Random trigger (CC 112–114), or after recalling a Slot with no Slot Map entry |

Editing a single parameter keeps the current status and never upgrades Unknown to In Sync. While Unknown, the affected Channel shows "Mode: unknown". Physical knobs jump: touching one takes over at once, overriding the MIDI value (hardware check #5). The pedal sends no MIDI, so the editor can't detect this, and In Sync always means "In Sync unless the pedal's controls have been touched".

### 5.3 Virtual Pedal

A selectable MIDI output that works in place of real hardware and ships in the app as a diagnostic tool.

- Decodes every sent message into a simulated pedal state and shows its knobs, toggles, dips, LEDs and derived Effect per Channel.
- Keeps a decoded message log, e.g. `CC 17 = 90 → L Modify → 2B, 36%`.
- Where real pedal behaviour is unverified (`docs/hardware-checks.md`), it uses the assumptions in this spec and labels them "assumed".
- Also serves as the test transport for Vitest and Playwright.

### 5.4 Main editor panel

Layout mirrors the pedal's geometry, not its graphics:

- **Top row:** L Time · Mix · R Time. **Middle row:** L Modify · Blend · R Modify. Modify knobs are bipolar, with A on the left, B on the right and noon marked.
- **Toggles:** L Mode toggle · Routing · R Mode toggle. Each shows its position and the derived Mode.
- **Footswitches:** L and R bypass buttons, plus Hold buttons. Hold over MIDI is a level (§4.4), so the editor decides whether its Hold buttons act momentary or latched. They are momentary: press-and-hold sends ≥1, and release, pointer cancel or loss of focus sends 0, like holding the footswitch.
- **Dynamic labels:** TIME/MODIFY/ALT captions, help text and Hold names follow each Channel's derived Effect.
- The active Effect is shown prominently per Channel (e.g. "LEFT · 2B Pitch Repeater").
- A small SVG routing diagram shows L→R / L+R / R→L and whether Spill is active.
- The Working State name is shown with a modified marker (e.g. "Shimmer Tape •").

### 5.5 Hidden Options, dips and tempo

- **Hidden Options panel:**
  - Knobs: L Alt, Spill, R Alt, L EQ, Glue, R EQ, Wet Volume, Ramp Speed.
  - Spread, L Resonator Type and R Resonator Type toggles. Both Resonator Types are always shown, whatever the Effects.
  - ALT labels follow the Effect. EQ and Wet Volume show a noon detent (double-click resets to 64).
- **Dip panel:** two banks of 8 switches with tooltips, grouped "Ramp / Expression targets" and "Customize".
- **Tempo & performance:**
  - Tap button (also spacebar) sends CC 93; the editor shows BPM computed from its own tap timing.
  - L/R subdivision dropdowns.
  - Ramping toggle and Expression slider (CC 100).
  - The pedal Random buttons (CC 112–114).
- **Global Settings:** MIDI channel, Dry Kill. (Clock Listen is saved per Slot, so it is part of a Preset; hardware check #8.)

### 5.6 Presets and Library

- **Working State:** the editor always edits one Working State. Recalling a Preset copies it into the Working State and sends it. Edits mark it as modified. **Save** writes it back to the source Preset, and **Save As** creates a new Preset. Preset files are never edited in place.
- **Preset contents:** every `scope: 'preset'` parameter:
  - all knobs, toggles, Hidden Options (except Dry Kill) and dips
  - footswitch engaged states
  - L/R subdivisions
  - Clock Listen (CC 51)
  - Global Settings and Performance Controls (Hold, Expression, Ramping, tap tempo, Random triggers) are **not** included.
  - Footswitch states, subdivisions, Spill/Glue/EQ/Alt and Spread all came back on recall (hardware check #7, judged by ear).
- **Library:** list with name, notes, created/modified date and Effect summary ("1B Useful Ambience → 5A Impulse Synthesizer"); filter by Effect.
- **Files** (ADR 0002): one JSON file per Preset (`*.lfpreset.json`), plus **Bundles** (`*.lfbundle.json`) for sharing and backup.
  - Preset file: `format: "lost-found-preset"`, `schemaVersion`, `appVersion`, `id` (UUID), `name`, `notes`, `createdAt`, `modifiedAt` (ISO strings), and `params`: a flat map of param ID → raw value, the same shape as the Working State (ADR 0001). Every preset-scoped param is written. No Mode, Variant or Effect summary is stored.
  - Bundle file: `format: "lost-found-bundle"`, `schemaVersion`, `appVersion`, `name`, `exportedAt`, and `presets[]` of full Preset objects, each keeping its own `id`. A Bundle holds no Slot numbers and has no id.
  - Written as 2-space JSON: envelope fields first, `params` in `PARAMS` order, trailing newline, so an unchanged Preset writes an identical file.
- **Identity and names:** `id` is the Preset's identity; it is created on Save As (including the first Save after New), Duplicate and Import-as-copy, and survives Rename. New starts an Untitled Working State and writes nothing until it is saved. The `name` inside the file is authoritative, non-empty, trimmed, at most 64 characters and not required to be unique. The filename is a slug of the name (`shimmer-tape.lfpreset.json`, then `-2`, `-3` on collision) and is renamed with the Preset on a best-effort basis.
- **Loading** (files, Import and IndexedDB alike):
  - `format` decides what a file is; the extension is ignored. Unrelated or broken JSON, or a missing `id`/`name`/`schemaVersion`, rejects the file.
  - A `schemaVersion` newer than the app understands is refused ("made by a newer version, please update"). Older versions are migrated step by step.
  - Missing params take map defaults; unknown params are dropped. Values are normalised as the pedal decodes them (toggles ≤1 → 1, 2 → 2, ≥3 → 3; switches ≥1 → 127), continuous values clamped to 0–127, non-numbers replaced with the default. All of these are reported as import warnings.
- **Import collisions:** if an imported Preset's `id` is already in the Library, an identical Preset is skipped; otherwise the user chooses Replace (keeps the `id`, so Slot Map links survive) or Keep Both (new `id`), with "apply to all" for Bundles.
- **Remembered folder** (browsers with the File System Access API): the folder last picked, first time or with "Change folder…", is remembered (its handle in the `lost-found-library` IndexedDB) and reopened at the next launch, after the first render and without holding it up; the Library shows "Opening <name>…" meanwhile.
  - If the browser still allows the folder, it opens without asking.
  - If the browser needs to ask again, the Library shows "Folder · <name>" with **Reopen**, which asks and opens it in one click. Any Library action that needs the folder (Save, Save As, Import…) also asks in that same click and then carries on. If the user refuses, the folder stays remembered and Reopen stays.
  - If the folder has gone, it is forgotten, and the Library shows "Couldn't find the folder '<name>'. Choose it again." next to "Choose folder…".
  - There is no "Forget folder": "Change folder…" replaces it.
- **IndexedDB fallback** (browsers without the File System Access API): the Library opens with the app and stores the same Preset files, keyed by file name, so every Library action works as with a folder. Delete is permanent there too. Export is plain serialisation.
- **Backup reminder:** an IndexedDB Library with Presets in it asks to be backed up (Export Bundle) when it never has been, and again 7 days after the last backup or "Later".
- **Import** reads Preset and Bundle files alike (by `format`); a Preset in a Bundle that can't be read is skipped and reported. **Export** saves one Preset as its `.lfpreset.json`, or the whole Library as one Bundle.
- **Actions:** New, Save, Save As, Rename, Duplicate, Delete (to trash where possible; the File System Access API has none, so a folder Library deletes permanently after a confirming click), Import, Export (single Preset or Bundle).

### 5.7 Slots and Slot Map

- A 122-Slot grid. Slot 1 is labelled "Toggle Right", Slot 2 "Toggle Left", Slot 3 "Toggle Left (Bank)" and Slot 4 "Toggle Right (Bank)".
- **Recall on pedal:** send PC n. The Working State becomes the Slot Map snapshot if there is one; Sync Status follows §5.2.
- **Store to pedal:** Send All, then CC 111 = n. The user confirms before any overwrite.
- **Slot Map entry:** a snapshot of the stored state, a link to its source Preset (if any) and a "last written" timestamp. If the linked Preset's `params` differ from the snapshot (a Rename or notes edit does not count), the Slot shows "changed since stored" and offers to re-store. If the Preset has been deleted, the entry still works.

### 5.8 Automation: Pass-through

Incoming MIDI is routed by MIDI channel.

- **Pass-through** handles messages on the **pedal's MIDI channel**. They are forwarded to the output unchanged and update the Working State. Incoming PCs follow the Slot recall rules. Clock messages are always passed through.
- Messages on **any other MIDI channel** are ignored and never forwarded.
- MIDI Learn (mapping hardware controls on other MIDI channels to parameters) is out of scope: won't fix (#17).

### 5.9 Undo/redo

- Covers Working State edits only. Undo sends the resulting MIDI. Knob drags are coalesced into one step. Shortcuts: ⌘Z / ⇧⌘Z (Ctrl on Windows).
- **Not undoable:**
  - Slot writes (these get a confirmation instead)
  - Library file operations
  - Global Settings
  - Performance Controls

### 5.10 Help

- A Help tab in the drawer, opened from the top bar's Help button or ?. Hovering (or keyboard-focusing) any control shows a card with its name, CC #, current value and meaning, and a plain-language description that follows the Effect (`describeControl` in `model/help.ts`).
- An Effect browser covering all 12 Effects with TIME/MODIFY/ALT/Hold descriptions, marking the Effects in use.
- A "Getting connected" guide covering the interface, TRS cable, MIDI channel setup wizard and troubleshooting via the Virtual Pedal.
- Help text is original wording, not copied from the manuals, and names no manufacturer or its products. Param help lives in `map.ts`, Effect help in `effects.ts`, and longer guides in `src/help/*.md`.

### 5.11 Persistence, settings and UI

- **Restored on launch:** last Working State (with Sync Status = Possibly Stale), selected devices, MIDI channel, panel layout and Slot Map.
- **Settings:**
  - MIDI channel
  - auto Send All on connect
  - send throttle (ms)
  - knob drag sensitivity
  - theme (light default; a dark theme to follow)
  - UI scale (75–200%)
  - show CC numbers
  - confirm before overwrite
- **App** section in Settings: the app version, the storage status ("Kept" or "May be cleared by the browser", with one line of explanation), Install app (shown only when the browser offers it and the app isn't installed), and Reload when an update is waiting.
- **Layout:** resizable, scales proportionally from a minimum of about 900×600. The whole layout zooms with the window, following the tighter of width and height: 100% at 1280×800, down to the minimum window (smaller windows scroll) and up to 200%. Browser zoom still applies on top.
- **Knobs:**
  - vertical/horizontal drag, with ⇧ for fine adjustment
  - scroll wheel
  - double-click resets
  - arrow keys when focused
  - value readout while dragging
  - type a number to set an exact value
- **Continuous sends:** at most 1 message per 5 ms per parameter while dragging; the final value is always sent.
- **Accessibility:** full keyboard navigation and ARIA labels.
- **Shortcuts:**

  | Key | Action |
  | --- | --- |
  | Space | Tap |
  | ⌘S | Save |
  | ⌘Z / ⇧⌘Z | Undo / redo |
  | 1/2/3 | L toggle position |
  | 4/5/6 | R toggle position |
  | ⌘R | Pedal Random both |
  | ⌘E | Send All |
  | ⌘H | Hidden Options panel |
  | ? | Help |

  The 1–6 keys set toggle positions. They never change a Swap dip. ⌘H moves focus to the Hidden Options panel (in a browser on macOS the system keeps ⌘H to hide the window). ⌘S with no Preset yet opens Save As. Command shortcuts are Ctrl on Windows and Linux. Escape closes the Data drawer.

---

## 6. State model

Raw controls only (ADR 0001). Mode, Variant and Effect are derived by pure functions.

The Working State is held **flat**, keyed by the MIDI map's param IDs (`PARAMS` in `map.ts`), one number per preset-scoped param (`PresetParamId`). Global and performance params (e.g. L/R Hold, CC 105/106) are in the map but kept out of the Working State; Hold lives in `PerformanceState`. Each value is the raw value the editor sends:

- knobs and Hidden Options: 0–127
- 3-position toggles (Mode toggles, Routing, Spread, Resonator Type): position 1 / 2 / 3
- switches (dips): 0 = off, 127 = on

There are no nested per-Channel objects and no booleans. A Channel's controls are found through `CHANNEL_PARAMS` in `map.ts` (e.g. `L: { time: 'lTime', modify: 'lModify', toggle: 'lModeToggle', swap: 'lSwap' }`). Preset files store `params` in exactly this shape (ADR 0002), so param IDs are frozen once released; `schema.ts` handles only the envelope, normalisation and migrations.

```ts
type WorkingState = Record<PresetParamId, number>;
type GlobalSettings = { midiChannel: number; dryKill: number; /* + editor settings */ };
type PerformanceState = { lHold: number; rHold: number; expression: number; ramping: number };  // raw, like the Working State
type SyncStatus = 'inSync' | 'possiblyStale' | 'unknown';
type EditorState = { working; performance; global; sync: { status: SyncStatus; unknownModes }; slotMap; history };
type SlotMapEntry = { slot: number; snapshot: WorkingState; presetId?: string; name: string; writtenAt: string };  // name: as stored, kept after Preset deletion

deriveMode(channel: 'L'|'R', state): 1..6
deriveVariant(modify): 'A' | 'B' | 'none'
deriveEffect(channel, state): EffectId | null
```

- The **Editor State** (`model/core.ts`) holds the Working State, Performance Controls, Global Settings, Sync Status, Slot Map and undo history. Performance Controls and Dry Kill are raw values too (0 / 127), not booleans.
- Every change goes through one pure transition, `dispatch(editorState, action) → { state, messages }`, which also returns the MIDI to send. Actions: `setParam` (any param that holds a value; its scope picks the slice, and Working State edits are undoable), `trigger` (Tap, Random, Factory Reset), `beginGesture`/`endGesture`, `undo`/`redo`, `load` (a whole new Working State: recalling a Preset, New), `restore` (at launch, the last session's Working State, Slot Map and MIDI channel, Possibly Stale), `recall` (PC n), `live` (PC 0), `store` (CC 111 = n), `forward` (MIDI from elsewhere), `receive` (MIDI from the selected input, routed by MIDI channel), `setMidiChannel`, `setPedalMidiChannel`, `connected` and `sendAllFinished`.
- `forward` sends its bytes unchanged and follows them as the pedal would read them. How the pedal reads a message (`readMessage` in `model/pedalReading.ts`) is shared with the Virtual Pedal.
- `receive` routes by MIDI channel (`routeIncoming` in `model/incoming.ts`, SPEC.md §5.8): on the pedal's MIDI channel it is a `forward` (Pass-through, unthrottled and not undoable, like Raw MIDI); on another it is ignored and sends nothing. MIDI clock (Clock, Start, Continue, Stop) always passes; other system messages are dropped.
- The zustand store is a thin adapter: each store action dispatches, stores the new Editor State and sends the messages. Only transport concerns stay in it: Send All stepping and its throttle gap, the 5 ms continuous throttle, output selection and Web MIDI.
- Replacing the whole Working State (`load`) sends nothing itself; the store follows it with Send All. Recalling a Slot the Slot Map knows also replaces it, with its snapshot, but sends only PC n: the pedal already holds that state.

---

## 7. Project structure

```text
src/
  midi/        map.ts (single source of truth), encode.ts, decode.ts, transport/{webmidi,virtual}.ts
  model/       core.ts (Editor State + dispatch), pedalReading.ts, incoming.ts (Pass-through routing), state.ts, derive.ts (Mode/Variant/Effect), effects.ts (12 Effects: labels, help, Hold names), sync.ts (Sync Status), history.ts (undo), slotMap.ts, schema.ts
  store/       editorStore.ts (zustand adapter over the core), library.ts, persistence.ts (IndexedDB session), session.ts (its shape and checks), settingsStore.ts, layoutStore.ts
  ui/          Knob, BipolarKnob, Toggle3, DipSwitch, Footswitch, panels/*, Library, SlotGrid, VirtualPedalView, HelpDrawer
  help/        *.md
tests/
```

---

## 8. Milestones & acceptance criteria

1. **M1 – Core + Virtual Pedal (browser):**
   - Deliverables: `map.ts`, state model, derive/encode/decode/diff with tests, Web MIDI and Virtual Pedal transports, Virtual Pedal view with message log.
   - *Accept:* every CC in §4 has a test asserting exact bytes on MIDI channel 2 (status 0xB1; PC = 0xC1). `deriveMode` and `deriveVariant` are covered for all toggle/Swap/Modify combinations.
2. **M2 – Main UI:**
   - Deliverables: knobs, bipolar Modify, toggles, footswitches, dynamic labels, Send All, Sync Status.
   - *Accept:* setting the L toggle to position 3 sends CC 21 = 3. With L Modify above noon, the Left Channel reads "3B Spectral Modulator" and its knobs relabel. Turning on L Swap relabels it to Mode 6.
3. **M3 – Hidden Options, dips, tempo & performance, Global Settings, MIDI channel wizard.**
4. **Gate: hardware checks.** Resolve every row of `docs/hardware-checks.md` on a real pedal. Update this spec, `map.ts` and the Virtual Pedal assumptions to match.
5. **M4 – Presets:** Working State model, Library (File System Access + IndexedDB fallback), import/export, Slot grid, Slot Map, store/recall, undo/redo.
6. **M5 – Pass-through.** (MIDI Learn dropped, #17.)
7. **M6 – Help, settings, persistence, resizable UI, a11y; GitHub Pages deploy.**

**Definition of done (v1 = M1–M6):**

- The browser build works in Chrome/Edge on Windows and macOS.
- With a real pedal, every control produces the expected response.
- State survives a restart.
- No third-party trademarks appear beyond descriptive compatibility text.

---

## 9. Open questions

All open facts are tracked in `docs/hardware-checks.md`. Decisions and their reasons are recorded in `docs/adr/`.

---

## 10. Post-parity (not v1)

- A/B compare (two scratch states)
- Editor-side randomizer with per-parameter locks and an amount slider
- Snapshot morph between Presets
- MIDI clock generation (24 ppqn, start/stop)
- Library tags, favourites, search and drag-reorder
- Bundled starter Presets (original content)
- Max for Live device; VST3/AU plugin
