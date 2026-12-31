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

- **Build time:** all five maps took at most 1 min 41 s on a laptop with other work on it, and are 13 MB (2026-12-31).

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
| bridges and boxes | `workObjectMgr` | each one's own check that it is finished |

## Map

Build makes a map for each of the five areas from the disc. Every shape, picture and position is the player's own disc's;
only names are here.

- **What is drawn:** the area's own model from straight above, by day, its textures mixed as the game mixes them. What
  only adds light (the glitter on water, the drifting shadows of clouds) is left out, and so is the backdrop far below
  or round the area.
- **The outline** is the ground the game has its characters walk on, with water apart from dry land.
- **The page** ends a little past the paths Pikmin can carry along and the pins.
- **Pins:** the ship, the Onions, the 30 ship parts, walls, bridges, ramps, boxes to push, and bomb rocks. A part a
  creature holds is marked where the creature lives. An area has no ways out: areas are chosen on a screen of their own.
- **Days:** the disc lists which files count on which days. Only bomb rocks differ so far as pins go.

## Vitals, Inventory, Missions & Reference

What a player looks at a second screen for, and where it stands:

| The moment | Round 1 |
|---|---|
| How much of the day is left, and which day of 30 it is | Inventory, as time left in minutes and seconds |
| How many Pikmin of each colour are out, and how many in the Onion | Inventory, by colour; the Onions by leaf, bud and flower too |
| Which part is where, and which the ship can do without | the Map |
| How many Pikmin a part takes | the part's pin |
| What stands in the way, and what breaks it | the wall's, bridge's or box's pin |
| Which way round a part is carried, which wall first, what beats the creature | round 2 |

Round 2, in this order:

1. **Missions:** each area's parts as a checklist, the needed 25 apart from the other five, each with the colours and
   the walls or bridges it wants first; what a good day in each area does.
2. **Reference:** the three colours and what each stands, the creatures of each area and how each is beaten, the
   controls, how days and Onions work.
3. **The Map:** walls and bridges of the areas you are not in, and parts left halfway, from the game's own store between
   days (`generatorCache`); creatures live, with the days they come.
4. **Pictures** of the parts from the disc.

## Limitations

- **Not tracked:** which walls, bridges and boxes are done is known only in the area you are in. In another one their pins say nothing.
- **Not tracked:** a part left halfway keeps its pin where it first lay.
- **Not shown:** creatures, and the pellets and flowers that give new Pikmin.
- **Not shown:** Missions and Reference: round 2.
- **Not shown:** the glitter on water, so in Render a pond looks darker than in the game. The outline has it blue.
- **Can be wrong:** nothing here has been seen beside a running game yet.
- **Can be wrong:** a bridge counts as built once its last stretch shows, for the game builds them in order.
- **Not supported:** the first print of the US version, and the European and Japanese ones.
- **Not supported:** the challenge mode has its place and its Pikmin, but nothing of its score.

## Verification

The tests make their own memory and files. `tools/disc.test.ts` reads the player's own disc (`PIKMIN_DISC`): each of the
30 parts is marked once, and all five levels read. The maps were looked at in the app with made-up states.

**On shared saves** (2026-12-31), from archive.org's copy of GameFAQs' saves (`gamefaqs-saves-2021-12-22`, folder
`516498-pikmin`). Each US file holds up to four games. In every one the count the file gives for a colour is the sum of
its leaves, buds and flowers in the order the reader takes them: blue, red, yellow.

| File | sha1 | What for |
|---|---|---|
| `pikmin.2314.gci` | `62255bed84e901aa87ecfa4e1d482cc83a058a82` | days 19 to 27, 15 to 23 parts: the run |
| `pikmin.2336.gci` | `71257d1d07185101ccb6241af17c144a280f7840` | days 22 to 27, up to 29 parts: the Final Trial open |
| `pikmin.11211.gci` | `2602f8afa18d6836ec6e0a87730ddcf48e59b0d2` | the counts only |

**One short run on the gaming PC** would settle the rest. With the game started and no hands on it:

1. The title and its films: Mabel says so, and shows no numbers.
2. `pikmin.2314.gci`, loaded by a boot recipe, then an area chosen: the day, the parts and the Onions' numbers beside the
   game's own screens of them.
3. In the area: the captain's spot and turn on the Map after a walk of a few seconds; the Pikmin called out of an Onion,
   beside the game's own count; the time left at two moments a minute apart.
4. A wall or bridge done already in that save has its tick; one not done has none.
5. The day's end, and the area screen after it.
