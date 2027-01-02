# Pikmin 2

<!-- mabel:game-support:start -->

| Game | Builds | Map & Layers | Camera | Live on Map | Pins & Wayfind | Inventory & Missions | Ref & AI |
|---|---|---|---|---|---|---|---|
| [Pikmin 2](README.md) | `GPVE01.00` (shared saves) | 3D mesh + 2D · single | pan/zoom, 2D rotate, 3D tilt | player (heading), enemies (tokens) | exits, items, objectives, POIs, auto-hide, wayfind, notes | items (full)+gear+game icons; missions (main+side+collectibles) | ref (9), chips, hints, wayfind UI |

**3.5 stars: 79%**

Map 15 of 31, Items 8 of 8, Missions 6 of 7, Manual 13 of 14, Chat 3 of 3

Not in this game: Secret areas hidden until found (The game has no hidden rooms); Level and experience (The game has no levels to gain); Timeline or best results (The game has no timetable)

<!-- mabel:game-support:end -->

## Builds & Asset Extraction

The US version, `GPVE01`. Its image's pin: sha1 `63a68c656d654388e096d27a768e85823dcf3327`, from `mabel drive sha1` on the disc
image, 2026-12-31. Its program (`main.dol`, sha1 `90d328bf8f190c90472e8c19e7e53c6ad0fe0d1a`) is the one the decompilation
builds as `GPVE01`.

- **Build time:** all four maps took 6 minutes in Mabel’s own build, on a busy laptop (2026-12-31).

## Where the reads come from

Decomp search (2026-12-31): one that builds this disc's own program byte for byte.

| Source | Licence | What for |
|---|---|---|
| [projectPiki/pikmin2](https://github.com/projectPiki/pikmin2) at `33278d4` | CC0-1.0 | addresses, fields, ids, and the layouts of the disc's files |

| What | From |
|---|---|
| the screen, loading, the day's end | `gameSystem`'s section and its state |
| a film | `moviePlayer` |
| the day and the hour | `gameSystem`'s `TimeMgr` |
| place, turn, health and whose pad it is | the captains of `naviMgr` |
| Pikmin outside, and those in the ground | `GameStat` |
| gates, bridges, paper bags and clogs where he is | `generatorCache`'s own list of placers, and the thing each made |
| the same in the areas he has left | `generatorCache`'s store, which the save holds byte for byte |
| the creatures of the area, where each is and its health | each kind's own manager, and the gauges of `lifeGaugeMgr` |
| Pikmin in the Onions and the ship, treasures, Pokos, areas, caves, sprays, the log of creatures | `playData`, which the save is written from |
| The best results, for the debt paid and for every treasure, and Challenge Mode's levels | `sys->mPlayData`, which the memory card keeps beside its three saves; read once, again when an area is chosen, and again after the titles or Challenge Mode |

At the titles the game keeps the last story in memory; what is gone there is `PelletOtakara::mgr`, so that is looked at first.

### A cave's floor, for a map laid out live

Nothing reads this yet: it waits for a map the core can lay out while the game runs. Read on 2026-12-31 from the memory of one
run (build `GPVE01.00`), on sublevel 1 of the Citadel of Spiders, with the names from the decompilation above.

- **The two lists.** `randMapMgr` (`0x80515d08`) points to the manager; its `+0x18` is the generator. The generator's `+0x2c` heads the
  pieces he has entered, its `+0x28` those he hasn't. The first piece is at the head's `+0x10`, the next one at each piece's `+0x4`.
  A piece moves to the first list when he walks into its squares, and a dead end when he enters the piece it is joined to. The game's radar draws
  the first list alone, so a map may show no more than that.
- **The grid.** A piece's `+0x2c` and `+0x30` are its column and row, signed. A square is 170 units: x is the column times 170, z the row times 170.
- **The turn.** A piece's `+0x18` is its form: `+0xc` the turn, 0 to 3, in quarters clockwise seen from above with z down the page;
  `+0x10` and `+0x14` its width and depth in squares, as turned. The program swaps them for turns 1 and 3; the rooms seen were square, so that is read, not seen.
- **Which piece.** The form's `+0x8` is what all four turns share: `+0x10` points to its name, `+0x18` is its sort (0 a dead end, 1 a room, 2 a corridor).
  The name is the folder's in the disc's `user/Mukki/mapunits/arc/`. That folder's `arc.szs` holds `texture.bti`, the radar's drawing, 8 dots
  to a square and not turned, and `view.bmd`, the model; its `texts.szs` holds the ground and the ways.
- **Held against the screen.** At the pause, 7 pieces were entered and 5 not. The 7, placed and turned so, follow the outline of the game's own radar in the
  picture of that moment, and the captain lands on his arrow. An earlier save on that floor has 2 entered and 10 not. Not seen: another floor or cave,
  what the lists hold while he goes down, and a model placed this way.

## Map

Build makes a map for each of the four areas above ground from the disc. Every shape, picture and position is the player's
own disc's; only names are here.

- **What is drawn:** the area's own model from straight above, its textures mixed as the game mixes them.
- **The outline** is the ground a captain can walk: the disc marks what is too steep, and that is left out. Ground that
  runs on over the cliffs is cut 600 units from the last way, treasure or cave.
- **Pins:** the ship, the Onions, the 26 treasures, every cave's mouth, gates, bridges, paper bags, seesaws and clogs; the one clog on a cave's mouth is
  told on the cave's card. All but the seesaws tick once done. A
  treasure a creature has is marked where the creature lives. One he has found shows its own picture, from the disc.
- **Berries:** the plants he picks berries from, once he can make a spray of them.
- **The captains:** the one nobody plays shows his own face where he walks.
- **Big ones:** the two the disc always places above ground have a mark, "?" until he has met its kind.
- **Creatures:** those of the area he is in are where the game has them now, with their health and how to beat them. One nobody expects is
  "?" until he has met it. Each has the game's own small picture, as Ref and the kit do. What hides is left out until it shows itself, and a Creeping Chrysanthemum until it is hurt.
- **Names:** a treasure goes by its name once the ship has it, a cave once he has been down it, as in the game.

## Vitals, Inventory, Missions & Reference

| The moment | Now |
|---|---|
| How much of the day is left | Inventory |
| How many Pikmin of each colour are out, and how many at home | Inventory, by colour, and by leaf, bud and flower |
| Which treasures an area still has | the Map; Inventory counts them above ground and cave by cave |
| How many Pikmin a treasure takes | its pin, and its row in Missions |
| What a treasure, a cave or a big one is worth in Pokos, and how far along a cave and the debt are | its row in Missions |
| How much health a creature has, and what its body is worth | its page in the Manual, and its card on the Map |
| What each part of the game's screen means | Manual, "On the screen": the screen itself, each part with its number |
| What there is to use where he is: gates, bridges, bags, clogs | the chat knows, with what is done already |
| How to get at a treasure or into a cave, and whom to bring | Missions, by area: by its place until he has it or has been down, then by its name |
| What waits on which sublevel of a cave, and where a geyser goes up | the cave's row in Missions |
| What to do next | Next, on the Map and in Missions: one thing at a time, which his Pikmin can do now |
| A nudge when he is stuck | the chat's own hints, in three steps, without an AI |
| Where something big waits, and how the ones he knows are beaten | Missions, "The big ones": by sublevel until he has met it, then by name; ticked by the game's own log |
| The best results of the game’s High Scores screen, once a debt has been paid | Missions, "Best results", last under Main Quests |
| Which levels of Challenge Mode are open and cleared, once the card has it | Missions, "Challenge Mode", under Side Quests |
| The treasures of an area or a cave, and the pink flowers of Challenge Mode | Inventory: tap "Above ground", a cave or "Pink flowers" for the list; down a cave, by sublevel |
| What a button does, what the screen shows, what a colour is good for, how a creature is beaten, the story so far | Manual |
| Which pieces of the explorer's kit he has, what each does, and where the rest lie | Inventory, in the order of the game's own Items screen; one he hasn't got is "?" until he has it, or taps it and presses Reveal |
| How deep he is down a cave, and what this trip has brought | Inventory |

Later: the caves' floors, if a map laid out while the game runs can be drawn.

## Limitations

- **Not tracked:** seesaw blocks: they go up again, so their pins have no tick.
- **Not tracked:** a treasure left halfway keeps its pin where it first lay.
- **Not shown:** the caves' floors. The game puts each together anew from pieces as he goes down.
- **Not shown:** creatures and big ones down a cave, for there is no map to put them on: 12 of the 13 big ones wait there. Missions says on which sublevel.
- **Not shown:** an unhurt Creeping Chrysanthemum. It waits in the ground looking like a flower, and no run has met one to see how the memory tells the two apart.
- **Not shown:** mitites, harmless flies, and the flowers and pellets that give new Pikmin: which of them stand there hangs on the day he lands.
- **Not shown:** water in Render: the game draws it apart. The outline has it blue.
- **Not shown:** the name of a big one, and how to beat it, before the game's log has it: he has beaten one, or lost Pikmin to it.
- **Can be wrong:** one treasure has been seen to tick in a running game, above ground. No gate or bridge has, and no treasure was seen to go to the pod: one shared card was saved with three in it.
- **Can be wrong:** down a cave the count of treasures goes up as soon as the pod has one, and goes back if he gives up; the Pokos wait until he is out. The game's own count of the cave waits too; here it goes up at once, like its list. That is the game's program, read and not seen.
- **Can be wrong:** between knocking out the clog on the Shower Room's mouth and first going down, the cave's card still tells of the clog. The game keeps
  whether it is out, but the card would need a second pin that Missions and Next follow too.
- **Can be wrong:** no level of Challenge Mode was seen to be ticked in play, and no memory card read had only some of them cleared.
- **Can be wrong:** Next goes by the Pikmin he has and what is left, not by how much of the day is left or how near a thing is.
- **Can be wrong:** that a finished cave grows its flowers again, and stops at twenty of a colour near the top, is the game's program, read and not seen.
- **Not supported:** playing on a RetroArch Dolphin core built before 2026-10-23, if this game goes as Pikmin does, which often
  freezes there without Mabel too ([its README](../pikmin/README.md) says how we found out). Update the core first.
- **Not supported:** the European and Japanese versions, and the Wii's.
- **Not supported:** the battle and the challenge: Mabel says it is at the titles.

## Verification

The tests make their own memory and files. `tools/disc.test.ts` reads the player's own disc (`PIKMIN2_DISC`): each of the 26
treasures above ground is marked once, in the area the game counts it in, every cave has its mouth, and all four levels
read. `saves.test.ts` reads five shared saves (`PIKMIN2_SAVES`; from the Internet Archive's copy of GameFAQs' saves):
each area kept ends at its own sizes, and its gates, bridges, bags and clogs are the very ones the Map ticks, in all four
areas; and every kind of creature beaten in them has its words in the Manual, but for the pellet plants, harmless flies
and the wraith's rollers. `guide-disc.test.ts` holds the guide's numbers and places against the disc. The best results of the three
cards that have any are read from the bytes the game wrote: with one finished run told of, the Pikmin born of the five colours come to the game’s own sum.
Challenge Mode's levels are read from the same cards: three have all thirty cleared with their pink flowers, one has only the first five open.
No card with some cleared has been read.
What is read of the area he is in is held by the game's program (which functions each kind has) and by made-up
memory. On 2026-12-31 the maps and pins were looked at as pictures by the agent that made them, and four of those pictures by the
lead.

**Beside the running game** (2026-12-31, headless and silent, RetroArch's Dolphin core of 2026-12-30, Vulkan), on two of those
saves: day 5 (save 26831, sha1 `ce84fe48ee37a81b450ffe1404ae1d821c66b77c`) and day 80 (save 22320, sha1
`d91839fa71b9bd8d882fb4a2102b624bf94f5c29`). Three runs in play, of 270, 190 and 190 seconds; none froze.

| Seen on the game's screen | Mabel |
|---|---|
| Choosing a save and an area: day 5, 1452 Pokos, 8 treasures; Perplexing Pool: none above ground, 1 in the Citadel of Spiders | the same |
| Landed there: nobody outside, 51 Pikmin in all | 25 red in the Onion, 14 purple and 12 white in the ship: 51 |
| All 25 red called out; the red Onion empty | 25 red outside, none in the Onion |
| The other captain taken, then the first again | the arrow goes to the one and back; the other is on the Map where he stands |
| Walked to the cave's mouth | the arrow on that cave's pin; the day's time runs down |
| Down the Citadel of Spiders, sublevel 1, 25 Pikmin | the cave by name, sublevel 1, nothing in the pod, 25 outside; no map, as said above |
| All Pikmin lost down there: "Treasures Salvaged", no Pokos, 1452 so far | the menus; 1452 Pokos, 8 treasures |
| Day 80, landed: 672 Pikmin in all, the debt paid | 153 red, 235 yellow, 194 blue, 68 purple, 22 white: 672; 201 of 201 treasures |
| The same: the red spray ×1, the purple one ×9 | Ultra-spicy spray 1, Ultra-bitter spray 9 |

It found one fault: full health was read from the wrong place, so Inventory showed an error for the other captain's health.
It is read rightly now: on that run's own memory both captains are at 50 of 50, as their full gauges show.

**With a player's heavier settings** (the same day, the same core, day 5's save): three times the resolution, fast memory and
widescreen all on. One run of 236 seconds, into the cave, where both captains were beaten, and on to the results. It didn't
freeze, the system's log had no line from the graphics driver, and the cave's black walls look the same with the settings off.

**Where the treasures down the caves are** is the disc's own lists, all 175 compared with the pack's: 170 in the caves' lists of things and creatures, and the five of
the last creature, which its program names. In eight stories on the shared cards, from 1 treasure to all 201, each cave's own count is
what the list makes it. One of them was saved on the Dream Den's third sublevel with three in the pod, all from the two above it. In the runs, the one treasure
lying on the Citadel of Spiders' first sublevel was the one the list has there.

**When a treasure counts down a cave** is from the game's program (`firstCarryPellet`, `accountEarnings` and `losePellet` in the decompilation),
for no treasure reached the pod in the runs: the pod taking it marks it as found; the Pokos and the cave's count follow when
he is out; giving up, or losing both captains or every Pikmin, unmarks it.

**Creatures** (2026-12-31): the memory of two of those runs, in the Perplexing Pool, was read again and each creature
put through the game's own camera. At the cave's mouth, in both runs, the yellow wollywog and the skitter leaf land on the game's own
pictures of them. In the memory kept earlier in each run, by the ship, the skitter leaf still sat as a leaf and is left out. `foes.test.ts` holds one run's
memory (`PIKMIN2_RUN`): 24 creatures by the ship and 25 at the cave, each of a kind the disc places there, none with more health than its
kind has; the two crawmads waiting in their holes are left out, and the big one he hadn't met is "?".

**A fight, the kit and a load** (2026-12-31, the same way, day 5's save): two runs of about 300 seconds, one in the Perplexing Pool and one in
the Awakening Wood. Mabel's side was drawn afterwards from the memory saved in them; its live page was open for the Wood's first two minutes only.

| Seen on the game's screen | Mabel, from the memory of that moment or a little later |
|---|---|
| The START menu's radar, his arrow | the arrow on the Map, within 5 degrees; the cave's radar of the run before, within 3 |
| Its Items screen: Treasure Gauge, Sphere Chart and Survey Chart, the rest "Incomplete" | the same three |
| A yellow wollywog hurt, its gauge down to about half, then beaten | 515, then 275 of 800; then its mark is gone |
| Two female sheargrubs hurt, then beaten | 20 and 5 of 50; then both marks are gone |
| A captain hurt: his gauge down to about three quarters | 40, then 39 of 50 |
| The strawberry on its ledge in the Wood, he below it | the arrow beside that treasure's mark, which is where Next points |
| "5" over "1" above the strawberry, one Pikmin at it: it stays | the Manual said the upper number is how many are at it. It is how many it takes, and the Manual now says so |

**A treasure brought home, and the High Scores** (2027-01-01, headless and silent, Mabel's pages open beside the game), on the same two
saves. An earlier run that day brought no treasure home: our own presses had called the Pikmin off it.

| Seen on the game's screen | Mabel |
|---|---|
| Day 5, the Awakening Wood: 25 red Pikmin outside, the Sunseed Berry carried off its ledge into the ship; "Value 170, Total 1622" | its mark on the Map ticks; Next goes on from the treasure on the grass in the south to the one on a ledge at the east edge; treasures 8, then 9; Pokos 1452, then 1622; the debt 8548, then 8378 |
| The card of day 80: all sixteen pages of High Scores, two results to pay the debt and one to find every treasure | "Best results": the same sixteen in both lists. Eleven were seen on its page; the last five are from the state it sent |

**Still to be seen:** a "?" that turns to a name, the big ones that only come on some days, a big one hurt, a treasure carried to the pod, the row of a treasure ticking in Missions, a gate or bridge done, a cave left by its geyser, a day's end, and best results with a third place filled.
