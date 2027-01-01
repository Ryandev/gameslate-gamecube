# Metroid Prime 2: Echoes

<!-- mabel:game-support:start -->

| Game | Builds | Map & Layers | Camera | Live on Map | Pins & Wayfind | Inventory & Missions | Ref & AI |
|---|---|---|---|---|---|---|---|
| [Metroid Prime 2: Echoes](README.md) | `G2ME01.00` (unit) | 3D mesh + 2D · multi-floor | pan/zoom, 2D rotate, 3D tilt | player (heading+room) | exits, items, objectives, POIs, auto-hide, wayfind, notes | items (full)+game icons; missions (main+side+collectibles) | ref (1), wayfind UI |

**2.5 stars: 53%**

Map 13 of 31, Items 5 of 8, Missions 2 of 7, Manual 5 of 14, Chat 1 of 3

Not in this game: Rivals and other players (The game has no races and no rivals); Level and experience (The game has no levels to gain); Timeline or best results (The game has no timetable)

<!-- mabel:game-support:end -->

## Builds & Asset Extraction

The US disc's first revision, `G2ME01.00`, in RetroArch's Dolphin core. Its pin:
sha1 `6af3496391bfe4ae97769f2fe85f0f575f2e3d5a`, from `mabel drive sha1` on the disc image,
2026-12-30. Other regions and revisions are refused.

Build makes the maps from the player's own disc image. It takes some two minutes and up to 4 GB of memory on
a fast PC, or four minutes and 2.5 GB on four processor cores.

**It may stay black or stand still as it starts.** The fault is in the emulator's core, as Mabel only reads: start
the game again. The core comes with a settings file for this game that turns off its second processor thread. With it off,
this core stopped within seconds, four starts out of four (2026-12-30, headless). A file you make yourself turns it
on; Mabel never writes it. It is `G2M.ini` in `User/GameSettings/`, in the folder RetroArch keeps the GameCube's
saves in (Settings → Directory → Save Files): on ChimeraOS,
`~/.local/share/chimera/saves/ngc/User/GameSettings/G2M.ini`. It holds these three lines:

```
[Core]
CPUThread = True
SyncGPU = True
```

To undo it, delete the file. It helps, and isn't a sure cure: with it, on every processor core, five starts of six
drew and one stood still. The one played on ran eight minutes without stopping. Tied to one or two processor cores, four starts of
sixteen stayed black instead. Tried in our test profile only, never in a player's own.

### Where the facts come from

| What | Source | Licence | Used for |
|---|---|---|---|
| The game's memory | PrimeDecomp/echoes, read at commit `d385ffc` of the public fork [FrozenCactus/echoes](https://github.com/FrozenCactus/echoes/tree/d385ffc3b75768fb09d787281bd14677e544e4a5), as the original's page answered 404 on 2026-12-30 | CC0 1.0 | addresses, struct layouts, item ids, map rules |
| The disc's files | the same decompilation's readers, checked on the disc | CC0 1.0 | archives, worlds, room maps, saves |
| A room's script | the disc itself, read against the decompilation's loaders | — | pickups, elevators |

That decompilation targets this disc: the sha1 it names for its `G2ME01` `main.dol` is the disc's own
(`6ef9b491d0cc08bc81a124fdedb8bfaec34d0010`). Its `src/LZO` is another project's code under the
GPL, so none of it was read into this pack: the unpacker here is our own, written from the format.
The randomizers' tools for this game (open-prime-rando, retro-data-structures) are GPL 3 and its
practice mod and item tracker have no licence, so nothing was taken from any of them.

The guide's text is our own, written from the disc's maps with no guide open. Its facts were then set
beside three public walkthroughs, [Nintendo Life's](https://www.nintendolife.com/guides/metroid-prime-2-echoes-walkthrough-all-collectibles-locations-tips-and-tricks),
[Omega Metroid's](https://omegametroid.com/metroid-prime-2-echoes-walkthrough/) and
[Eliteguias'](https://www.eliteguias.com/), in Spanish; the first two corrected seven places,
and the way to Torvus Bog was written again from the first and the third (2026-12-30). `mabel-plugin overlap` finds no run of
six words shared with them or with [GIGA's](https://www.giga.de/) German one. Only the first two are in English, so only they could
have shown a copied line.

### What differs from the first game

| | Metroid Prime | Metroid Prime 2 |
|---|---|---|
| Archive (PAK) | version 3.5, zlib | the same table, LZO in chunks |
| World (MLVL) | version 17 | version 23: a second name for Dark Aether, no relay table |
| Room map (MAPA) | version 2 | version 3: says which rooms are Dark Aether's, and how far the map screen moves each |
| Room (MREA) | plain | version 25: packed in blocks, a script section a layer |
| Script (SCLY) | fields in a fixed order | fields by id |
| Text (STRG) | version 0 | versions 0 and 1 |
| A counted pointer | the address of {object, count} | {object, count} itself |
| Item | {held, room for} | {held, room for, time left}, 109 of them |

What both share is in `plugin/metroid`: the archive's table, the room map's shapes, the drawing, the
doors, Samus's place and the reads of the game's own lists.

## Map

- **Five worlds, each twice**: Aether's rooms and Dark Aether's are maps of their own over the same
  ground. A half has a second floor only where a room lies under another. Torvus Bog has four, for its flooded
  shaft has four rooms one over another.
- **The rooms themselves, from above:** their own shapes, textures and light, with roofs left out. The Outline
  is the ground she can get to, from what stops her in the game. Bridges, platforms and lifts that stand there
  for good are drawn, a lift where it rests.
- **A room shows once the game's own map shows it:** visited, mapped by the game, or drawn by a used
  Map Station, which draws Aether's rooms alone.
- **Pickups:** every upgrade, key, Energy Tank and expansion, each to be ticked by the game's own
  record that it was taken. A Beam Ammo Expansion is two objects under one record, so one pin.
- **Which half:** Aether is orange and Dark Aether violet, over the same ground, so a place keeps its
  spot from one to the other. Dark Aether's floors are offered once she has been there or is sent there.
- **Doors, translator gates, portals, elevators, Save, Map and Ammo Stations.** A gate names the translator it
  takes. A portal goes by the floor it opens, and a tap opens it; until Samus has been told of the dark side it is a
  portal and no more. An elevator opens its world's map.
- **Routes** go from room to room by the doorways, portals and elevators of a world, and never back through a
  portal she can only come out of. A door she can't open yet is named by its look.
- **Pictures of the pickups** on their pins, drawn from the disc's own models.

## Vitals, Inventory, Missions & Reference

- **Items:** beams, missiles and combos, Morph Ball, suits, visors, movement, translators, the three
  temples' keys and the Sky Temple Keys, by the groups of the game's own screen; energy, missiles, both
  beams' ammo and Power Bombs.
- **A page for each item:** what it does, where it is or who gives it, and its place on the Map. Nine she is
  given or starts with have no picture.
- **Checklists on the Items tab:** what is left of Energy Tanks, expansions and rooms, by world, and the keys: the nine of the dark
  temples once the game has told of all three, and the Sky Temple Keys once it has told of them. The list names
  the room of each key she has found; the rest have a Reveal.
- **Missions:** eight chapters. Next is the place the game's own hints send Samus to, read from its record
  of them, and goes on when the record or the item she won says so.
- **Side Quests:** what she passed by, and the nine Sky Temple Keys with their count.
- **Creatures, in Ref:** how each is beaten, the rooms it lives in where the story first meets it, its health and its picture, and the bosses by
  themselves. One gets its name once Samus has been where it lives, or has scanned it. 43 of the 82 have
  no health: bosses of several forms, and where the disc gives more than one number or none that beats it.
- **The log book**, on the Items tab: what is left to scan and where, and what may not be there later: a
  boss's outside its fight, and what the disc's own scripts take away for good. As many tick as the game itself counts.

## Limitations

- **Not tracked:** bosses and enemies while she plays, and the doors and gates already opened.
- **Not shown:** in Ref, the buttons, the moves and the story so far, which aren’t written yet.
- **Not shown:** five rooms of the ending, one with nothing to stand in, and three copies of the Main Energy
  Controller that only cutscenes use. While one plays, the Map has no room to put Samus in.
- **Not shown:** the levels inside one tall room (the Main Energy Controller): the highest ground is drawn, over
  whatever is under it. Nor what comes and goes: doors, crates, gates, water, and a bridge the story raises.
- **Not shown:** a way across a pit. Ten rooms have their doorways apart, for she crosses in the air: by a
  grapple, a ball cannon or the Screw Attack. Nor any ground where a shaft leads up or down, as in the Aerie. The three arms the game's own map gives the Hall of Honored Dead
  aren't drawn either: nothing is there, and they stand for the lifts to the Great Temple.
- **Can be wrong:** Next and Side Quests between the first room and the last: seen at both ends only, on a new
  game and a finished one. That the game keeps its hints when they are switched off comes from the
  decompilation alone, as does when each one is raised.
- **Can be wrong:** a route knows which doors lead where, not what a room asks between them: a jump, a climb, a
  tunnel. In two rooms of the Temple Grounds a tunnel runs overhead with no way down, and a route may cross from one
  to the other.
- **Can be wrong:** what she holds before the story takes it from her. A new game starts with the Boost Ball,
  the Space Jump Boots and more, as its memory has them, and the Items tab says so.
- **Can be wrong:** the first film of a new game, which reads as standing at the ship with ten missiles.
- **Can be wrong:** the light on a bridge, a platform or a lift, worked out from the room's lamps with no shadows on it.
- **Can be wrong:** a tilted map is the ground alone, with no walls. Three pickups in caves the game's map leaves out
  stand beside their rooms, and say so. A portal's two ends aren't always at the same spot.
- **Not supported:** a start that stays black or stands still, which this core can do with this game, whatever Mabel
  does. Close the game and start it again. If it still won't start, a file of two settings helps, and is no sure
  cure: "Builds & Asset Extraction" has its folder and its lines.
- **Not supported:** anything but the first US disc in RetroArch's Dolphin core.

## Verification

**The label is "unit", for tests only, though the game was run.** "Shared saves" takes two of them, and only one was found: what
follows rests on that one and on a new game. A second save, with a change the game makes in it, would earn it.

- **The save:** `metroid_prime_2_echoes_usa.gci` from
  [gc-saves.com](https://gc-saves.com/saves/metroid_prime_2_echoes_usa.gci), sha1
  `17f2a7b3ddf78fba427f73f4615339cc511af0c0`: one file, 100%, in the Sky Temple. The runs were of the disc above.
- **That 100% save in the running game (2026-12-30)**, each number beside the game's own screen: the room its
  map screen names, energy with all 14 tanks, missiles, both ammos, Power Bombs and every item. A missile took one missile,
  the Dark and the Light Beam one of their own ammo and the Annihilator Beam one of each. All 114 pickups read
  as taken, as the game's own count of 100% says, and its list of hints has 44 entries.
- **The way she faces (2026-12-30):** twice she walked the way the reader said she faced, and a turn to the left
  turned left on the map.
- **An elevator ride (2026-12-30):** from the Sky Temple down to a dark room of the Temple Grounds: loading on the way, then
  the world and the room the map screen names.
- **A new game's first room (2026-12-30):** 99 energy, five missiles, one room visited, no pickup taken, no hint
  raised, and the room the map screen names.
- **The doors (2026-12-30):** the eight names the Map gives them are the eight colours in the key of the game's
  own map screen.
- **The title and the main menu (2026-12-30):** read as the menus, with no game told. The game's own pause and its
  map screen read as play, with what she had as she paused. All of these are memory
  dumps compared by `snapshots.test.ts` (`PRIME2_SNAPSHOTS`), which CI skips.
- **The struct offsets:** a probe compiled against the decompilation's headers, with every size and offset
  those state checked by the compiler (`addresses.test.ts`, 2026-12-30).
- **The disc:** every room of the five worlds read on the disc above, the pickups' table compared with it
  row by row, each one's record found in the list the game saves (`tools/disc.test.ts`, 2026-12-30).
- **The log book:** on that save and the new game as many scans tick as the game itself counts, and every creature
  has its page (`tools/book.disc.test.ts`, 2027-01-01).
- **The ways between rooms, the Map Stations and the pictures** as Build makes them (`tools/ways.disc.test.ts`,
  2027-01-01): the doors a route goes by are those of the walk below.
- **The way to each place:** walked room by room over the disc's own doorways, portals and elevators, from the
  place before, with each door and gate against what she holds by then. It can't see what a room asks between its
  doorways: a jump, a tunnel, a lock with no door on the game's map (`tools/disc.test.ts`, 2026-12-30).

### Not seen in play

| Moment | What it would settle |
|---|---|
| Anywhere between the first room and the last | Next, Side Quests and the way to each place |
| The Map with the rooms themselves, looked at only in the app, from saved states | that it keeps up as she moves |
| A room under another, and the way out to the title | that the Map goes to its floor, that a game left isn't shown |
| A pickup taken while watched | the one pin that ticks |
| A Map Station used in one world and not another | which rooms it draws |

The recipes in `verify/` reach the finished save and a new game; the rest needs a save made for it.
