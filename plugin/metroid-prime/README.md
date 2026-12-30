# Metroid Prime

<!-- gameslate:game-support:start -->

| Game | Builds | Map & Layers | Camera | Live on Map | Pins & Wayfind | Inventory & Missions | Ref & AI |
|---|---|---|---|---|---|---|---|
| [Metroid Prime](README.md) | `GM8E01.00` (shared saves) | 3D mesh + 2D · multi-floor | pan/zoom, 2D rotate, 3D tilt | player (heading+room) | exits, items, objectives, POIs, auto-hide, notes | items (full)+gear; missions (side+collectibles) | — |

**2 stars: 40%**

Map 13 of 31, Items 4 of 8, Missions 0 of 7, Manual 0 of 14, Chat 0 of 3

Not in this game: Rivals and other players (There are no rivals and no other players); Level and experience (There are no levels or experience); Timeline or best results (The game has no timetable of events)

<!-- gameslate:game-support:end -->

## Builds & Asset Extraction

The US disc's first revision, `GM8E01.00`, run in RetroArch's Dolphin core. Its pin:
sha1 `ac20c744db18fdf0339f37945e880708fd317231`, from `gameslate drive sha1` on the disc image,
2026-12-29. Other regions and revisions are refused.

The addresses come from PrimeDecomp/prime (CC0), read at commit `65e6a7b` of the public fork
[rzkowskii/prime](https://github.com/rzkowskii/prime/tree/65e6a7b669ba86e1c62ab8a36e37738f6945cd3e),
as the original's page is gone: the globals from its `GM8E01_00` symbol map, the
struct offsets from `tools/probes/prime-probe.cpp`, compiled with clang for PowerPC big-endian
against the decomp's headers. That decompilation targets this same revision.

Build makes everything from the player's own disc image (a plain `.iso` or `.gcm`): each world's
map from the shapes of the game's own map screen, and the lists that name rooms. The repo itself names
only the rooms Next and Side Quests send Samus to; every other room's name, and every shape and
place, comes from the disc. A build takes under half a minute.

## Map

- **Seven worlds, each its own map**, tilting in 3D. The Phazon Mines are split into the three
  levels the game's own map screen lifts apart. The Impact Crater's three are ours: the game draws
  it as one shaft, whose turns lie over each other.
- **A room shows once the game's own map shows it:** Samus has been there, a hint that is due has
  put it there, or she used the Map Station that draws it.
- **Pickups:** all 100 upgrades, tanks, expansions and artifacts, each ticked by the game's own
  record that it was taken.
- **Doors**, named by their colour. The Map starts with the ones Samus can't open yet; those she can
  are a switch in its options.
- **Elevators, Save Stations and Missile Stations.** An elevator says which world it goes to.
- **A pin waits for its room:** below "Everything" nothing marks a room the game's own map doesn't
  show yet. The Items tab still counts what is left.
- **Next's place is marked** by its name once Next names it, on the map of its own world. Back in Tallon
  from the crater, the Artifact Temple is marked as the way in.

## Vitals, Inventory, Missions & Reference

- **Items:** energy, missiles, Power Bombs, every beam, combo, ball, suit and visor, and the twelve
  artifacts once the Artifact Temple has been visited.
- **Checklists on the Items tab:** Energy Tanks, Missile Expansions, Power Bomb Expansions, artifacts
  and rooms, by world and room. Missile Expansions and rooms list only what is left.
- **Missions:** the story in chapters, from the frigate to the crater. It follows the
  game's own record of its hints: until one is due, Next says what to try with what Samus has just
  found; then it names the room, how to get in and what that takes. Skip a place and Next goes on
  when the story does.
- **Side Quests:** what is left first, then what is found, with what was there. They are the
  artifacts with their count, two Energy Tanks and the Charge Beam, which the game's hints lead to,
  and any upgrade the story went on without. The Charge Beam isn't optional: the way to the
  Quarantine Cave needs it, so Next marks its room, and the Super Missile's, before the cave (PRIME-17).
- **Reference** is not written yet.

## Limitations

- **Not tracked:** scans and the log book, bosses and enemies, doors already opened, and pickups on
  the frigate, which has none that last.
- **Not shown:** the name of the room Samus is in, the Map Stations, and pictures of the items.
- **Can be wrong:** rooms that cross at different heights in one world overlap from above; tilt the
  map to tell them apart. An item in a cave the game's own map leaves out stands beside its room.
  Next can lag behind you: it names a place only when the game's own hint for it is due, which
  can take some minutes. With hints switched off in the game's options none comes up there, but
  Next still names the place.
- **Can be wrong:** what was never seen in the running game. Next between the first room and the last
  has only been tested on made-up memory: no hint was seen waiting or on show. Nor was an elevator
  ride, the return to the title or the Impact Crater.
- **Not supported:** anything but the first US disc in RetroArch's Dolphin core: not the PAL and
  Japanese discs, the later US revision, the Trilogy or Remastered.

## Verification

- **On three shared saves in the running game (2026-12-29):** the world, room, place and heading,
  energy, missiles, Power Bombs and upgrades matched the game's own screens; a wave door opened and
  the next room appeared.
- **Two of the game's records agree on every one of those saves:** the pickups marked taken add up
  to the capacities Samus has.
- **An Energy Tank picked up in the running game (2026-12-29)**, on a copy of a shared save changed
  so that the tank was still there: the memory after it ticks that pickup and no other, and the tank
  count rises by one.
- **The game's hints on real saves (2026-12-29):** none raised in a new game, all done on three
  finished ones. **A hint half way, waiting or on show, was never seen in the running game:** no save
  from the middle of the story was found, so Next between the first room and the last is tested on
  made-up memory only.
- **Run before release:** the tests that need the player's own files, which CI skips:
  `tools/disc.test.ts` (`PRIME_DISC`: every map, pickup, elevator, and which room each hint names and
  what raises and drops it), `snapshots.test.ts` (`PRIME_SNAPSHOTS`: the saves above) and
  `addresses.test.ts` (`PRIME_DECOMP` and `PRIME_CLANG`: the struct offsets).
- **Not seen in play:** an elevator ride between worlds, the return to the title, and the Impact
  Crater.
