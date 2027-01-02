# Pikmin

<!-- mabel:game-support:start -->

| Game | Builds | Map & Layers | Camera | Live on Map | Pins & Wayfind | Inventory & Missions | Ref & AI |
|---|---|---|---|---|---|---|---|
| [Pikmin](README.md) | `GPIE01.01` (shared saves) | 3D mesh + 2D · single | pan/zoom, 2D rotate, 3D tilt | player (heading), enemies (dots) | items, objectives, POIs, auto-hide, wayfind, notes | counters; missions (main+side+collectibles) | ref (9), chips, hints, wayfind UI |

**4 stars: 83%**

Map 17 of 24, Items 1 of 2, Missions 4 of 7, Manual 12 of 14, Chat 2 of 3

Not in this game: Switch floors (No place has a second floor); Floor names as in the game (No place has a second floor); Other floors shown faintly (No place has a second floor); Secret areas hidden until found (The game has no hidden rooms); People (There is nobody to meet); Rivals and other players (The game has no races and no rivals); Exits (The places of the game are not joined to each other); Tap a stair to change floor (No place has a second floor); Items carried (You carry nothing in this game); Equipment (Nothing is worn or held); Level and experience (The game has no levels to gain); The game's own pictures (You carry nothing in this game); Tap an item for what it does (You carry nothing in this game); Where to find each item (You carry nothing in this game); Show an item on the map (You carry nothing in this game); Timeline or best results (The game has no timetable)

<!-- mabel:game-support:end -->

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
| the creatures he has met | the log's pages, `playerState` + 0x78, and who holds a part near him | `ResultFlags::setFlag`, and its list of pages in the program |
| the creatures, where each is and what is left of it | the lists `tekiMgr` and `bossMgr` keep | `BTeki::refresh2d` and `Boss::updateBoss`, which fill its gauge |
| the best results of the card | `gameflow` + 0xbc, as `GameHiscores` lays them out | a real card's own file, below |
| the areas open to him | `gameflow` + 0x1c8 | the choice of areas' own check, `openStage` |
| the parts he has been told of | `playerState`'s flags, from 32 on | `DemoFlags::isFlag` and the check that speaks of a part |
| bridges and boxes | `workObjectMgr` | each one's own check that it is finished |

Of the two numbers over a load, `GaugeInfo::refresh` (`gauges.cpp`) draws how many are at it first, then a line above it, then
how many it takes above that. A run's picture of 2026-12-31 shows the same: 20 over 22, and the part moves.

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
  creature holds is marked where the creature lives. The eight creatures nobody expects have a mark of their own, "?" until he has met one or seen the ship part it holds. An area has no ways out: areas are chosen on a screen of their own.
- **Creatures:** those of the area he is in, where each stands now, with the life its gauge shows. A card says how to beat it. Of a
  snagret, the live one isn't drawn while it is under the ground (from the game's program; not seen in a run); its mark stays.
- **Days:** the disc lists which files count on which days. Only bomb rocks differ so far as pins go.

## Vitals, Inventory, Missions & Reference

What a player looks at a second screen for, and where it stands:

| The moment | Where |
|---|---|
| How much of the day is left, and which day of 30 it is | Inventory, as time left in minutes and seconds |
| How many Pikmin of each colour are out, and how many in the Onion | Inventory, by colour; the Onions by leaf, bud and flower too |
| What can I do now, with what I have | Next: an Onion of a new colour, then the parts he has the Pikmin for, those the ship needs first and the nearest to the ship first, then another area that is open, then more Pikmin, of the colour he is short of |
| How many the ship needs, and how many are home | Inventory (25 it can't fly without, 30 in all) and Ref, "A day" |
| How did my finished games go | Missions, "Best results" |
| Which part is where, and which the ship can do without | the Map, and Missions, by area |
| What to bring for it, what is in the way, what guards it | the part's row in Missions |
| What is left, and where | Inventory: tap "All ship parts" for the list, by area, for areas he has been to |
| What comes at me, and how much is left of it | the Map, by name and with a bar |
| What has happened so far | Ref, "The story so far" |
| What stands in the way, and what breaks it | the wall's, bridge's or box's pin |
| How is this creature beaten | Ref: an ordinary one once he has been where it lives, one that is a surprise once he has met it |

**The words are ours**, from the game's own files (how many a part takes, where it lies, what lives near) and from facts
read by hand on Pikipedia's pages of the five areas, of ten parts and its list of the parts (2026-12-31). No sentence is copied.
The story and who is who were held against the captain's own log on the disc (2027-01-01). Missions names
no day to do a thing on: the plan is the player's.

**Which colours a part takes** is held against the disc (`tools/ways.test.ts`): along the game's own paths from each part
to the ship, no way round a stone wall asks for yellow, none round deep water for blue, and none round fire for red.

**The creatures' pictures** are each creature's own model as it stands at rest, drawn from the side by Build: in Ref and on the card of its
mark. The shine the game's light puts on them is left out. Goolix has none: it is clear as water, and its two balls are put in place by the
game's program. The same picture is its mark on the Map, where Mabel adds a thin pale rim round the seven
darkest, which the game has not (`../gamecube/rim.ts`); Goolix keeps the plain
mark, and one he has not met has "?" and no picture.

**What Pikmin 2 has too** (nine moves, three parts of the screen, four of the chat's questions, how a hint and a creature's page are made) is
written once, in `guide/both-games.ts`.

Left for later: pictures of the parts from the disc.

## Limitations

- **Not tracked:** a wall of an area he has never been to has no tick, and needs none.
- **Not tracked:** where a part put down lies is on the Map only while he is in its area; elsewhere its first spot says it was moved.
- **Not tracked:** which of the big creatures he has beaten, but for the five that hold a ship part, which tick with it: the game's log has the same mark for one it told him of.
- **Not shown:** the pellets and flowers that give new Pikmin, and a creature still in the ground.
- **Can be wrong:** the creatures were seen beside the running game in one area, and only a yellow wollywog was hurt there. None of the eight that nobody expects was met.
- **Can be wrong:** one ship part has been seen to tick in a running game; no wall, bridge or box has.
- **Can be wrong:** a big creature he has met but not beaten can leave Ref again once Mabel or the game is started anew: the game forgets it at the day's end unless it wrote of it that evening.
- **Can be wrong:** a save state loaded straight from one game into another keeps the first game's creatures in Ref, for Mabel never saw the titles between them.
- **Can be wrong:** Next counts a colour as wanted for a wall even once that wall is down, so with too few of that colour left it passes the part over.
- **Can be wrong:** Next goes by the way to the ship as the crow flies, not by the path they carry along.
- **Can be wrong:** a bridge counts as built once its last stretch shows, for the game builds them in order.
- **Can be wrong:** a part moved on one day and left again on another is drawn at its first spot if Mabel was started after that: the game no longer knows. In a game played on without a stop it is right.
- **Not supported:** playing on a RetroArch Dolphin core built before 2026-10-23. It freezes, as the game starts or in play: the picture
  stops, and the game has to be started again. It isn't the app: it does so with nothing of the app running. The core's makers fixed
  the cause on 2026-10-23, so update the core first. On the core of 2026-12-30 five starts of about two to three minutes ran without a freeze (Verification, at the end).
- **Not supported:** the first print of the US version, and the European and Japanese ones.
- **Not supported:** the challenge mode has its place and its Pikmin, but nothing of its score.

## Verification

The tests make their own memory and files. `tools/disc.test.ts` reads the player's own disc (`PIKMIN_DISC`): each of the
30 parts is marked once, in the area Missions has it in and with the number it asks for, and all five levels read. What the
Manual says of each button is what the game's own key settings and its own page of the controls say; START is from its program.
`tools/ways.test.ts` holds the guide to the same disc: each part's colours, which parts a creature holds, and the areas each
creature of Ref lives in. `next.test.ts` plays whole games by doing only what Next says, at five paces, to the last part. The maps were looked at in the app with made-up states.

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

**The best results**, on `pikmin.11211.gci` (`best.test.ts`, `PIKMIN_CARD_RUN`): the memory of a game that had read that card holds the results
written in the card's own file, one finished game of all 30 parts. Ranks below the first were empty there; a card with several wasn't run.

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

**A second run** (2026-12-31, ten minutes, headless and silent), on day 27 of `pikmin.2314.gci` with one change: 50 blue
Pikmin in the Onion in place of 15, so that a part could be lifted (our own copy, sha1
`928025d6ce3a51946e04e0d7acc1941cc6b829cf`).

| Seen on the game's screen | Mabel |
|---|---|
| Choosing an area: 15 of 30 parts, 8 red, 63 yellow, 50 blue; the Distant Spring chosen | the same; "Land in the Distant Spring" |
| Landed there: 9 Pikmin outside, 130 in all | 9 outside (1 blue, 1 red, 7 yellow), 130 in all |
| All 50 blue called out: 50 with him, 59 outside; the blue Onion empty | 51 blue outside, 59 in all; none in the blue Onion |
| In the pond by the ship, dark green under a pale net of light | the arrow in the water, the same green and net in Render |
| The Repair-type Bolt in the water, off its ledge, where an earlier day left it | shown there by its name, its first spot grey |

It found one fault, on that bolt: once an area is loaded the game takes a part's place for its first spot, so Mabel drew the
bolt on its ledge. The first spot is now remembered from the choice of areas on. The last row is what the reader makes of the
run's own memory since that fix.

**The creatures**, on the memory of the second run (`creatures.test.ts`, `PIKMIN_RUN`): each is of a kind the disc places in that
area and near where it does. Those that stand about are within 1 of the spot, the ones that swim or walk within about 260, and only
the snitchbugs, which fly, are farther off.

**Three more runs** (2026-12-31, headless and silent, RetroArch's Dolphin core of 2026-12-30, Mabel's pages open beside the game),
at the Distant Spring on day 27 of the same save. The first two are the copy with 50 blue Pikmin; the third is another copy, with
20 blue and no others in the Onions (sha1 `159f2b411ab6367e1f97b064fed391c401e55705`), for with more Next names the part a big beetle holds.

| Seen on the game's screen | Mabel, at that moment |
|---|---|
| Wogpoles in the pond by the ship | on the Map, in the water ahead of him |
| A yellow wollywog in the open water, hit until it was beaten; the gauge over it empties | its bar falls with the gauge, then it leaves the Map |
| 20 blue Pikmin carry the Repair-type Bolt into the ship: 16 of 30 parts | its mark ticks, the list and the count say 16, about 3 s later |
| The same in the third run, where Next named the Bolt | Next goes on to the part in one of the three stumps by the pool |
| Choosing an area, the stars lit for each: 2 of 2, 7 of 8, 5 of 9, 1 of 10 | the list of ship parts counts the same in each |

Two things were looked at in the app afterwards, on the memory those runs left: "Show on map" from Next and from a row in Missions
opens the mark at the very place the game has that part; and Health says 36% and 6% where the game's own gauge is a third full
and nearly empty.

**Still to be seen:** a part put down, a wall that falls, a big creature nobody expects, the end of a day, and the second save in
an area.

**The emulator stands still.** The Dolphin core froze in eleven of some thirteen starts of the first run, the first seven
before the title. What helped is its fast memory access switched off (`dolphin_fastmem = "disabled"`): with that the title
came, and both starts of the second run reached an area in 40 seconds. Both then froze in play, after 20 seconds and after
two and a half minutes. Keeping the graphics chip in step (`SyncGPU = True`) didn't stop it. No setting tried makes it reliable.

It happens without Mabel too. Seven more starts (2026-12-31, one save, the same settings and presses each time), by turns
the plain emulator with nothing of Mabel's attached and the same under Mabel's launch wrapper, read as a player's is:

| | Starts | Froze as it started | Froze in play | Played for five minutes |
|---|---|---|---|---|
| Without Mabel | 4 | 2 | 2, after 1 minute and after 3 | 0 |
| With Mabel | 3 | 2 | 0 | 1 |

Each time all the emulator's threads slept, its processor and picture threads both waiting. The four that froze as they
started did so while the PC was busy with other work. So few starts can't show whether Mabel makes it a little more or less
likely; they show that it isn't needed for it.

The cause fits one the core's makers have since fixed (libretro/dolphin, commit `d3ca3028d5`, 2026-10-23). At the end of each
frame the processor thread pauses and asks the graphics loop to stop; when it asks before the loop has begun, the request is
lost, and each waits for the other for good. The core tried is a build of commit `89a4df725d` (2024), whose source has that
gap, and threads that all sleep are what it leaves. That is read from the source and from how the threads stood.

**On a newer core it ran.** Five starts on the core of 2026-12-30, which has the fix (2026-12-31, Vulkan, the same save):

| | Starts | Froze | Played for |
|---|---|---|---|
| Without Mabel | 2 | 0 | 191 and 199 seconds |
| With Mabel | 3 | 0 | 200, 200 and 109 seconds |

With Mabel on, the day and the Pikmin outside and in all were the game's own on the screen, and the arrow moved as he walked.
None of the five was as long as five minutes, and none reached the end of a day.
