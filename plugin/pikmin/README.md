# Pikmin

<!-- mabel:game-support:start -->
<!-- mabel:game-support:end -->

**Not in the plugin's lists yet.** The reader and the maps are built and tested offline. The game is switched on (in
`plugin/live.ts`, `plugin/assets.ts` and `plugin/manifest.json`) once a run on the gaming PC has shown it right.

## Builds & Asset Extraction

The US version, `GPIE01`, second print (revision 1). Its image's pin:
sha1 `ddad408847f76dcbdd542b54329fca0c02fc4fd8`, from `mabel drive sha1` on the disc image, 2026-12-31. Its program
(`main.dol`, sha1 `02204260b7efe8742d34572e58ba3dfecd92e4e9`) is the one the decompilation builds as `GPIE01_01`. The
first print has other addresses and isn't read.

- **Build time:** all five maps took 3 min 26 s on a laptop with other work on it (2026-12-31).

## Where the reads come from

Decomp search (2026-12-30): one that builds this disc's own program byte for byte.

| Source | Licence | What for |
|---|---|---|
| [projectPiki/pikmin](https://github.com/projectPiki/pikmin) at `bf264c8` | CC0-1.0 | addresses, fields, ids, and the layouts of the disc's files |

The game's files are its own formats (`.mod` models, `.gen` lists of what an area places, `.ini` days, `pelMgr.bin` for
what is carried). No tool was needed: the decompilation's own reading of each was followed.

What each is read from, all of it found again in the disc's own `main.dol`, in the function named:

| What | From | Found in |
|---|---|---|
| the screen, loading, a film, the day's end | `gameflow`, `gsys` | the one-player section's `init`, the running state's `update` |
| the day and the hour, and how long an hour takes | `gameflow`'s clock | `WorldClock`'s own functions, `PlayerState::getCurrDay` |
| the area | `flowCont`'s current stage | the area's constructor |
| place, turn and health | the first captain of `naviMgr` | the captain's constructor and `Creature`'s functions |
| Pikmin outside | `GameStat`'s lists: with him, idle, working, sprouting | `GameStat::update` |
| Pikmin in the Onions, by leaf, bud and flower | `pikiInfMgr` | `PikiInfMgr::incPiki` |
| Onions found, parts on the ship | `playerState` | `PlayerState`'s own functions |
| walls | the list under `itemMgr` | the wall's own check of its stages |
| the areas he has left: walls, bridges, boxes, parts put down | `generatorCache` | `GeneratorCache`'s `load` and `preload` |
| the parts still lying in the area, and where each lay at first | `radarInfo` | the radar's own `getPartsPos`, `Pellet::startAI`, `BTeki::startAI` |
| the parts he has been told of | `playerState`'s flags, from 32 on | `DemoFlags::isFlag` and the check that speaks of a part |
| bridges and boxes | `workObjectMgr` | each one's own check that it is finished |

## Map

Build makes a map for each of the five areas from the disc. Every shape, picture and position is the player's own disc's;
only names are here.

- **What is drawn:** the area's own model from straight above, by day, its textures mixed as the game mixes them. The
  drifting shadows of clouds are left out, and so is the backdrop far below or round the area.
- **Water** has the light the game lays over it: its own two pictures over one another, stopped where they start, as
  strong as the game has it. They are laid twice as large as in the game, or a page this size would show only specks.
- **The outline** is the ground the game has its characters walk on, with water apart from dry land.
- **The page** ends a little past the paths Pikmin can carry along and the pins.
- **A part's name:** the game's radar marks every part of an area alike and names none, so a part is a "Ship part" until
  the game has told him of it. That holds at every spoiler level, and the strictest one shows the marks too.
- **A part put down on the way** has a mark that follows it while he is in its area. Elsewhere its first spot says that
  it lay there.
- **Pins:** the ship, the Onions, the 30 ship parts, walls, bridges, ramps, boxes to push, and bomb rocks. A part a
  creature holds is marked where the creature lives. An area has no ways out: areas are chosen on a screen of their own.
- **Days:** the disc lists which files count on which days. Only bomb rocks differ so far as pins go.

## Vitals, Inventory, Missions & Reference

What a player looks at a second screen for, and where it stands:

| The moment | Where |
|---|---|
| How much of the day is left, and which day of 30 it is | Inventory, as time left in minutes and seconds |
| How many Pikmin of each colour are out, and how many in the Onion | Inventory, by colour; the Onions by leaf, bud and flower too |
| What can I fetch now, with what I have | Next: the nearest to the ship of the parts he has the Pikmin for |
| Which part is where, and which the ship can do without | the Map, and Missions, by area |
| What to bring for it, what is in the way, what guards it | the part's row in Missions |
| What stands in the way, and what breaks it | the wall's, bridge's or box's pin |
| How is this creature beaten | Ref, once he has been where it lives |

**The words are ours**, from the game's own files (how many a part takes, where it lies, what lives near) and from facts
read by hand on Pikipedia's pages of the five areas, of five parts and its list of the parts (2026-12-31). No sentence is copied. Missions names
no day: the plan is the player's.

Left for later: pictures of the parts from the disc, and creatures live with the days they come.

## Limitations

- **Not tracked:** a wall of an area he has never been to has no tick, and needs none.
- **Not tracked:** where a part put down lies is on the Map only while he is in its area; elsewhere its first spot says it was moved.
- **Not shown:** creatures, and the pellets and flowers that give new Pikmin.
- **Can be wrong:** nothing here has been seen beside a running game yet.
- **Can be wrong:** Next counts a colour as wanted for a wall even once that wall is down, so with none of that colour left it passes the part over.
- **Can be wrong:** Next goes by the way to the ship as the crow flies, not by the path they carry along.
- **Can be wrong:** a bridge counts as built once its last stretch shows, for the game builds them in order.
- **Not supported:** the first print of the US version, and the European and Japanese ones.
- **Not supported:** the challenge mode has its place and its Pikmin, but nothing of its score.

## Verification

The tests make their own memory and files. `tools/disc.test.ts` reads the player's own disc (`PIKMIN_DISC`): each of the
30 parts is marked once, in the area Missions has it in and with the number it asks for, and all five levels read. The maps were looked at in the app with made-up states.

**On shared saves** (2026-12-31), from archive.org's copy of GameFAQs' saves (`gamefaqs-saves-2021-12-22`, folder
`516498-pikmin`). Each US file holds up to four games. In every one the count the file gives for a colour is the sum of
its leaves, buds and flowers in the order the reader takes them: blue, red, yellow.

**The areas he has left**, on the same saves (`saves.test.ts`, `PIKMIN_SAVES`): the game writes them to the card byte for
byte as they are in memory. Every one of them is read to exactly the end the game wrote beside it, and in all five areas
the walls, bridges and boxes kept are the ones the disc places, no more and no fewer.

| File | sha1 | What for |
|---|---|---|
| `pikmin.2314.gci` | `62255bed84e901aa87ecfa4e1d482cc83a058a82` | days 19 to 27, 15 to 23 parts: the run |
| `pikmin.2336.gci` | `71257d1d07185101ccb6241af17c144a280f7840` | days 22 to 27, up to 29 parts: the Final Trial open |
| `pikmin.11211.gci` | `2602f8afa18d6836ec6e0a87730ddcf48e59b0d2` | another player's: 29 parts, the Final Trial left and kept |

**Beside the running game** (2026-12-31, headless and silent, two shared saves; the reader ran on the memory as it was at
each picture):

| Seen on the game's screen | Save | Mabel |
|---|---|---|
| Choosing an area: day 27, 15 of 30 parts, 8 red, 63 yellow and 15 blue in the Onions | `pikmin.2314.gci` | the same |
| Choosing an area: day 24, 29 of 30 parts, 137 red, 144 yellow and 152 blue | `pikmin.11211.gci` | the same |
| Landed at the Impact Site: 3 free Pikmin, his arrow on the game's own map beside the ship | `pikmin.2314.gci` | 3 blue outside, the arrow at the same spot, turned the same way |
| 8 red Pikmin called out: 8 in his group, 11 outside, 89 in all; the red Onion empty | `pikmin.2314.gci` | 8 red and 3 blue outside, none in the red Onion |
| Walked to the stump, then paused | `pikmin.2314.gci` | the arrow at the stump; the day's clock stands still |

It found one fault: on the choice of areas the parts have no names in memory yet, so Mabel said 0 of 30. They are read by
their order now, and by name too where there is one.

**Still to be seen:** a part carried home, a part put down on the way, a wall that falls, the ponds in the game beside
Render, the end of a day. The Dolphin core froze in eleven of some thirteen starts: the first
seven before the title, the others while something loads, once its fast memory access was switched off.
