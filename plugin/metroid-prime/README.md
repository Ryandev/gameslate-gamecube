# Metroid Prime

<!-- mabel:game-support:start -->

| Game | Builds | Map & Layers | Camera | Live on Map | Pins & Wayfind | Inventory & Missions | Ref & AI |
|---|---|---|---|---|---|---|---|
| [Metroid Prime](README.md) | `GM8E01.00` (shared saves) | 3D mesh + 2D · multi-floor | pan/zoom, 2D rotate, 3D tilt | player (heading+room) | exits, items, objectives, POIs, auto-hide, wayfind, notes | items (full)+gear+game icons; missions (main+side+collectibles) | ref (1), wayfind UI |

**3 stars: 59%**

Map 16 of 30, Items 8 of 8, Missions 2 of 7, Manual 5 of 14, Chat 1 of 3

Not in this game: People (There is nobody to talk to); Rivals and other players (There are no rivals and no other players); Level and experience (There are no levels or experience); Timeline or best results (The game has no timetable of events)

<!-- mabel:game-support:end -->

## Builds & Asset Extraction

The US disc's first revision, `GM8E01.00`, run in RetroArch's Dolphin core. Its pin:
sha1 `ac20c744db18fdf0339f37945e880708fd317231`, from `mabel drive sha1` on the disc image,
2026-12-29. Other regions and revisions are refused.

The addresses come from PrimeDecomp/prime (CC0), read at commit `65e6a7b` of the public fork
[rzkowskii/prime](https://github.com/rzkowskii/prime/tree/65e6a7b669ba86e1c62ab8a36e37738f6945cd3e),
as the original's page is gone: the globals from its `GM8E01_00` symbol map, the
struct offsets from `tools/probes/prime-probe.cpp`, compiled with clang for PowerPC big-endian
against the decomp's headers. That decompilation targets this same revision.

Build makes everything from the player's own disc image (a plain `.iso` or `.gcm`): each world's
map from the rooms themselves, and the lists that name rooms. The repo itself names
only the rooms Next and Side Quests send Samus to; every other room's name, and every shape and
place, comes from the disc. A build takes some four minutes and up to 4 GB of memory on a
fast PC; on four cores, more time and less memory.

## Map

- **Seven worlds, each its own map**, tilting in 3D. The Phazon Mines are split into the three
  levels the game's own map screen lifts apart. The Impact Crater's three are ours: it is one shaft,
  whose turns lie over each other. The other worlds have a second floor only where a room lies under
  another, a third in Tallon Overworld and a fourth in Phendrana Drifts.
- **The rooms themselves, from above:** their own shapes, textures and light, with roofs left out. The
  Outline is the ground she can get to, from what stops her in the game. Bridges, platforms and lifts that
  stand there for good are drawn.
- **A room shows once the game's own map shows it:** Samus has been there, a hint that is due has
  put it there, or she used the Map Station that draws it.
- **Pickups:** all 100 upgrades, tanks, expansions and artifacts, each ticked by the game's own
  record that it was taken.
- **Doors**, named by their colour. The Map starts with the ones Samus can't open yet; those she can
  are a switch in its options.
- **Elevators, Save, Map and Missile Stations.** An elevator says which world it goes to, and opens its map.
- **Routes** go from room to room by the doorways. A door she can't open yet is named by its look. A doorway
  to a room on another floor has a tag that opens that floor.
- **Pictures of the pickups** on their pins, drawn from the disc's own models.
- **A pin waits for its room:** below "Everything" nothing marks a room the game's own map doesn't
  show yet. The Items tab still counts what is left.
- **Next's place is marked** by its name once Next names it, on the map of its own world. Back in Tallon
  from the crater, the Artifact Temple is marked as the way in.

## Vitals, Inventory, Missions & Reference

- **Items:** energy, missiles, Power Bombs, every beam, combo, ball, suit and visor, and the twelve
  artifacts once the Artifact Temple has been visited.
- **A page for each item:** what it does, where it is, and its place on the Map. Two visors have no picture.
- **Checklists on the Items tab:** Energy Tanks, Missile Expansions, Power Bomb Expansions, artifacts
  and rooms, by world and room. Missile Expansions and rooms list only what is left.
- **Missions:** the story in chapters, from the frigate to the crater. It follows the
  game's own record of its hints: until one is due, Next says what to try with what Samus has just
  found; then it names the room, how to get in and what that takes. Skip a place and Next goes on
  when the story does.
- **Side Quests:** what is left first, then what is found, with what was there; for one still to do, "Show how"
  ends with what it gives. They are the
  artifacts with their count, two Energy Tanks and the Charge Beam, which the game's hints lead to,
  and any upgrade the story went on without. The Charge Beam isn't optional: the way to the
  Quarantine Cave needs it, so Next marks its room, and the Super Missile's, before the cave (PRIME-17).
- **Creatures, in Ref:** how each is beaten, the rooms it lives in where the story first meets it, its health and its picture, and the bosses by
  themselves. One gets its name once Samus has been where it lives, or has scanned it. Five have no picture, and 29 of the 72
  no health: where the disc gives more than one number, the one it gives what nobody set, or none that beats it.
- **The log book**, on the Items tab: what is left to scan and where, and what may not be there later: the frigate's, a boss's
  outside its fight, and what the disc's own scripts take away for good. As many tick as the game itself counts.

## Limitations

- **Not tracked:** bosses and enemies while she plays, doors already opened, and pickups on the frigate, which
  has none that last.
- **Not shown:** in Ref, the buttons, the moves and the story so far, which aren’t written yet.
- **Not shown:** the name of the room Samus is in.
- **Not shown:** the levels inside one tall room: the highest ground is drawn, over whatever is under it. Nor
  what comes and goes: doors, crates, gates, water, and a bridge the story raises.
- **Can be wrong:** three rooms of the Phazon Mines and two of the Impact Crater lie partly under another on
  their level; tilt the map to tell them apart. A tilted map is the ground alone, with no walls. The light on a
  bridge, a platform or a lift is worked out from the room's lamps, with no shadows on it.
- **Can be wrong:** a route knows which doors lead where, not what a room asks between them: a jump, a tunnel, a
  climb. Nor does it know which shields she has broken: one is free once she holds missiles.
- **Can be wrong:** an item in a cave the game's own map leaves out stands beside its room. Next can lag behind you: it names a place only when the game's own hint for it is due, which
  can take some minutes. With hints switched off in the game's options none comes up there, but
  Next still names the place.
- **Can be wrong:** what was never seen in the running game. Next between the first room and the last
  has only been tested on made-up memory: no hint was seen waiting or on show. Nor was an elevator
  ride, the return to the title or the Impact Crater.
- **Not supported:** anything but the first US disc in RetroArch's Dolphin core: not the PAL and
  Japanese discs, the later US revision, the Trilogy or Remastered.

## Verification

- **On two shared saves and a new game in the running game (2026-12-29):** the world, room, place and heading,
  energy, missiles, Power Bombs and upgrades matched the game's own screens; a wave door opened and
  the next room appeared. The runs were of the disc above.
- **The saves:** both are on one memory card file, `metroid_prime_usa.gci` from
  [gc-saves.com](https://gc-saves.com/saves/metroid_prime_usa.gci), sha1 `e07d76005ef2557c140cc85e6cc23954e8b2b562`: its first file
  (79%, in Phendrana) and its third (over 99%, in Tallon). The second was never run. The new game was started in the empty first
  file of `01-GM8E-MetroidPrime A.gci`, from JagDogger2525's RetroPie-Game-Saves on GitHub, sha1
  `a8a875019bc47b337ed0cc8a9123da97a8316e59`.
- **Two of the game's records agree on both saves:** the pickups marked taken add up
  to the capacities Samus has.
- **An Energy Tank picked up in the running game (2026-12-29)**, on a copy of the third file changed
  so that the tank was still there, by a script of our own: 14 bytes, which hold that pickup's record, the tanks held (13
  for 14), the world and room she starts in, and the card's checksum. Its sha1 is
  `f7ecf2ff96d8c6cc0572c0f13df21fe26c1d208f`. The memory after it ticks that pickup and no other, and the tank
  count rises by one.
- **The game's hints on real saves (2026-12-29):** none raised in a new game, and on both
  saves all done but one, which nothing in the game raises. **A hint half way, waiting or on show, was never seen in the running game:** no save
  from the middle of the story was found, so Next between the first room and the last is tested on
  made-up memory only.
- **Run before release:** the tests that need the player's own files, which CI skips:
  `tools/disc.test.ts` (`PRIME_DISC`: every pickup, elevator, and which room each hint names and
  what raises and drops it), `tools/ways.disc.test.ts` (the ways between rooms, the Map Stations and the
  pictures), `tools/book.disc.test.ts` (the log book and the creatures: with `PRIME_SNAPSHOTS`, that as many scans tick
  as the game counts), `tools/real-rooms.disc.test.ts` (every room's ground at its doorways, and every
  floor's picture), `snapshots.test.ts` (`PRIME_SNAPSHOTS`: the saves above) and
  `addresses.test.ts` (`PRIME_DECOMP` and `PRIME_CLANG`: the struct offsets).
- **Not seen in play:** the Map with the rooms themselves (2026-12-30), which has only been looked at beside
  the disc's own shapes; an elevator ride between worlds, the return to the title, and the Impact
  Crater.
