---
gameId: wind-waker
title: 'The Legend of Zelda: The Wind Waker'
builds:
  - id: GZLE01.00
    label: US disc, first revision (GZLE01)
    verification: attract_only
map:
  status: open
  assetSource: none
  geometry: none
  layers: none
  controls:
    panZoom: false
    rotate2d: false
    tilt3d: false
  player:
    position: false
    heading: false
    roomOrFloor: false
  actors:
    enemies: none
    npcs: none
    rivalsOrPlayers: none
  pins:
    exits: false
    collectiblesOrItems: false
    objectives: false
    pointsOfInterest: false
    autoHideCollected: false
    customNotes: false
    wayfinding: false
panels:
  vitals: [hearts, heartsMax, rupees, walletCapacity, magic, magicMax, arrows, arrowsMax, bombs, bombsMax, triforceShards, pearls, songs]
  inventory:
    items: none
    equipment: false
    counters: true
    icons: none
  missions:
    main: false
    side: false
    collectibles: true
  reference: []
  timelines: false
  ai:
    stateFacts: true
    chips: false
    curatedHints: false
    wayfindNudges: false
---

# The Legend of Zelda: The Wind Waker

## Builds & Asset Extraction

The US disc's first revision, `GZLE01.00`, run in RetroArch's Dolphin core. Its pin:
sha1 `baef7b91023a42336cb1e16677a205986fe54e34`, from `gameslate drive sha1` on the PC, 2026-12-14. Other regions and revisions are refused.

The addresses come from zeldaret/tww (CC0) at `ebb9a6cc`: the globals from its GZLE01
`symbols.txt`, the struct offsets from `tools/probes/tww-probe.cpp`, compiled with clang for
PowerPC big-endian against the decomp's headers. Every probed `sizeof` but
`dStage_startStage_c`'s equals the decomp's own static asserts, and `dComIfG_inf_c`'s equals
`g_dComIfG_gameInfo`'s size in the symbol map (`0x1D1C8`). The decomp's target `main.dol` sha1
(`8d28bab68bb5078c38e43f29206f0bd01f7e7a67`) matches the boot DOL read from the maintainer's disc
on the PC (2026-12-14), but no
build was recorded, so the addresses are leads, each confirmed on the game's screen before its
value ships (Verification). Stage and island names are LagoLunatic/wwrando's (MIT).

There is no asset code yet: no icons or map are built from the disc.

Decomp search (2026-12-14): zeldaret/tww decompiles The Wind Waker (GZLE01, GZLJ01, GZLP01) and
its GZLE01 target hashes match the maintainer's disc; this pack reads its addresses.

## Map

No map yet (`status: open`): the pack reads the stage and the Great Sea sector Link is in, and
the location list names each place, but nothing draws it.

## Vitals, Inventory, Missions & Reference

Hearts (as the HUD draws them: whole containers, and the hearts left in quarters) and arrows are
read live. Rupees, the magic meter, bombs, the quiver's and the bomb bag's sizes, Triforce shards,
pearls and songs are declared but not tracked yet (Untracked below), and so are the item, equipment,
song and pearl grids and the Triforce shard checklist. The place is one of the stages and the
Great Sea's 49 sectors (named for their islands), the Great Sea while the sea loads, or Menus at
the title and the file select. Arrows show only while the bow is in its slot.
The AI is told the place, the hearts and what else the state holds.

### Feature checks

| Feature | Where | State |
|---|---|---|
| Hearts | the Vitals strip, Link's counters | read live |
| Arrows | the Vitals strip, Link's counters | read live |
| Where Link is | the location, all tabs | read live |
| Rupees, magic, bombs | Link's counters | not tracked yet |
| Items, equipment, songs, pearls | the Inventory grids | not tracked yet |
| Triforce shards | the collectibles checklist | not tracked yet |

## Limitations

- **Not tracked:** rupees, the magic meter, bombs, the quiver's and bomb bag's sizes, the
  Triforce shards and pearls, the songs, and every item and equipment slot: the pack reads them,
  but no run has shown each change on screen yet (the Untracked table), so the app shows them as
  not tracked rather than as 0 or missing.
- **Not shown:** a map, Link's position on it, missions and the reference guide; cutscenes and
  the pause menu read as play.
- **Can be wrong:** hearts count heart pieces only once they make a container, as the HUD does;
  a stage change reads as loading until Link's actor stands in the new stage's room.
- **Not supported:** the Japanese and European discs, the Korean revision, the HD remake.

## Verification

- **Shared saves on the gaming PC (2026-12-14, `GZLE01.00`).** `verification: attract_only` is
  the nearest label: no attract run was made, and `memory-offsets.md` doesn't yet name the label
  shared-save runs earn (asked of the maintainer). No
  TAS movie and no `verify/*.json` route exists for the build; the runs are shared saves loaded
  on the headless RetroArch profile's own memory card (`gs-game save-import`, never the player's
  card) and followed by the boot recipes in `verify/` (timed presses from power-on to the save,
  written before each run, screens read after). The wrapper attached to each run by the pinned
  build (its image sha1 is the one above). Runs ww6 to ww11 ran an evidence build of this source
  with every group on and `heartsMax` as `maxLife / 4`; ww12 and ww13 ran the decoder as it ships
  (only `TWW_TRACKED` swapped for every group). Each state from ww7 on was read from a scratch daemon's WebSocket
  as the screenshots were taken. The saves stay in the scratchpad, never committed:
  - `gcsaves-usa.gci` (gc-saves.com, `the_legend_of_zelda_the_wind_waker_usa.gci`, sha1
    `d46efe2e519c4f10cd0085615b1b46a0b31f9b07`): three Quest Logs.
  - `02-GFCS-PasswordSkip-SwimToFH.gci` and `05-PotLidBurn-MorthHover-Ganondorf.gci`
    (github.com/CryZe/WindWakerSaves at `e8b4aa6e`, `Any%/NTSC`, sha1
    `a0d8b4aef74cb6421bb2cc89556aa49eea069715` and `df967e666fe2a42d2ef9c0f4589f0bf811f455ad`).
- Runs (the gaming PC's `~/.local/share/gameslate-dev/runs/headless/20261214-*-3629939604`):
  - **ww6** (`191340`), gcsaves Quest Log 1, `wind-waker-load-1.steps`: the file select shows 16
    hearts, the whole Triforce and three pearls; loaded, the HUD shows 16 hearts, 820 rupees in
    four digits and a doubled magic meter about half full. No state log was kept for this run
    (screens only), so it counts as evidence for nothing.
  - **ww7** (`191625`), Quest Log 2, `wind-waker-load-2.steps`: 9 hearts, 200 rupees in three
    digits, the bow on Y with 25. State as logged: hearts 9 of `heartsMax` 9.5 (38 quarters: 9 containers and 2 pieces; the
    shipped decode floors it to the 9 the HUD draws, pinned by a unit test),
    rupees 200 of 200, magic 22/32, arrows 25. The phase went `loading`, `title` (8 s in, the
    title's stage), `menu` at the Start press, `loading`, `in_stage`.
  - **ww8** (`191917`), `02-GFCS…` Quest Log 1, `wind-waker-load-1.steps`: 3 hearts, 004 rupees, no magic meter, Windfall
    Island on the mini-map. State: `windfall-island` (the sea's room 11), hearts 3/3, rupees 4,
    magic 0/0, and arrows 60 of 60 with no bow in the save (the screen shows no count; the save
    is a speedrun's, edited). Arrows are read only while the bow is in its slot since.
  - **ww9** (`192139`), `05-PotLidBurn…` Quest Log 1, `wind-waker-bomb.steps`: 3 hearts, 032
    rupees, bombs on X with 28, the bow on Y with 39; one press of X held a bomb up (27) and it
    went off in Link's hands: the HUD's third heart lost a quarter. State: bombs 28 then 27,
    hearts 3 then 2.75, arrows 39.
  - **ww10** (`192352`), the same save, `wind-waker-leaf-bow.steps`: Y held and let go fired an
    arrow, the count on Y going 39 to 38; the state's arrows went 39 to 38 with it. Z only took
    the Deku Leaf out (no gust, magic unchanged).
  - **ww11** (`192553`), the same save, `wind-waker-gust.steps`: a second Z didn't swing the
    leaf either; magic stayed 8.
  - **ww12** (`194204`), `02-GFCS…`, `wind-waker-load-1.steps`, the shipped decoder: hearts 3 of
    3, no arrows (no bow), `windfall-island`. The load read `outset-island` for a moment first
    (the sea stage named while its room was still the title's, 44); a loading sea now reads only
    as `the-great-sea`, pinned by a unit test.
  - **ww13** (`194340`), `05-PotLidBurn…`, `wind-waker-leaf-bow.steps`, the shipped decoder:
    hearts 3 of 3, arrows 39 then 38 as the bow fired.
- Shipped from these: the phase and the place (every logged run; the game itself moved them from
  the title through the file select into play), **hearts** (ww7, ww8, ww9, ww12, ww13; the change
  in ww9) and **arrows** (ww7, ww9, ww10, ww13; the change in ww10 and ww13).
- What the place rests on is thin: play showed two places, the sea's room 11 (Windfall, on the
  mini-map) and the stage `GanonM`, which the decoder names Ganon's Tower's Phantom Ganon room
  and no screen in these runs could confirm. No run had Link cross into another place in play.
  The stage table is wwrando's; a stage it lacks makes the read throw rather than guess.
- The probe (2026-12-14): `addresses.test.ts` against zeldaret/tww `ebb9a6cc` with clang 18 passed;
  with `life` changed to `0x3` in `addresses.ts` it failed (`life: expected 2 to be 3`).
- Unit tests: `source.test.ts` (the decoder on hand-made memory), `places.test.ts` (the place
  table and the registry agree), `addresses.test.ts` (reruns the probe when `TWW_DECOMP` and
  `TWW_CLANG` are set).

### Untracked

`plugin/wind-waker/evidence.ts` lists these groups; `TWW_TRACKED` turns one on once its evidence
is recorded here, in the same change. Until then the state leaves the group's fields out. The
route: the value on the game's screen in three snapshots from at least two saves, one of them a
change the game made itself (`.claude/rules/memory-offsets.md`, GameCube).

| Group | Fields left out | Why | What would lift it |
|---|---|---|---|
| `rupees` | `rupees`, `walletCapacity` | Matched in ww7, ww8 and ww9 (three saves), but never changed | A pot broken or a rupee picked up in a recipe |
| `magic` | `magic`, `magicMax` | Matched in ww7 to ww9, never changed (the leaf wasn't swung) | A gust of the Deku Leaf, or a light arrow, in a recipe that does it |
| `bombs` | `bombs` | One save shows it (ww9, ww10), with its change | A second save with bombs on a button |
| `capacities` | `arrowsMax`, `bombsMax` | Only the menu shows them | Quiver and bomb bag sizes on the menu across saves |
| `quest` | `triforceShards`, `pearls`, `flagSets.triforce` | The file select matched them (full in the gcsaves logs, none in the Any% saves), but none changed | A save before a shard or pearl, and its pickup |
| `songs` | `songs` | Only the menu shows them | The song list on the menu across saves, one learned |
| `items` | the item slots in the inventory | Only the buttons' three show outside the menu | The item menu across saves, one item gained |
| `equipment` | sword, shield, bracelets and charms in the inventory | The sword and shield on Link match, but no change | The equipment menu across saves, one gained |
| `position` | `position` | No screen shows coordinates, and there's no map to check them on | A map, then Link's marker against the screen over a walk |
