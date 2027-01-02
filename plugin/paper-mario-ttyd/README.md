# Paper Mario: The Thousand-Year Door

<!-- mabel:game-support:start -->

| Game | Builds | Map & Layers | Camera | Live on Map | Pins & Wayfind | Inventory & Missions | Ref & AI |
|---|---|---|---|---|---|---|---|
| [Paper Mario: The Thousand-Year Door](README.md) | `G8ME01.00` (shared saves) | 3D mesh + 2D · per-room | pan/zoom, 2D rotate, 3D tilt | player (heading), enemies (tokens), NPCs (tokens) | exits, items, objectives, POIs, auto-hide, wayfind, notes | items (full)+gear+game icons; missions (main+side+collectibles) | ref (10), chips, hints, wayfind UI |

**4 stars: 81%**

Map 19 of 31, Items 8 of 9, Missions 6 of 7, Manual 14 of 14, Chat 3 of 3

Not in this game: Rivals and other players (The game has no races and no rivals); Timeline or best results (The game has no timetable)

<!-- mabel:game-support:end -->

## Builds & Asset Extraction

The US version, `G8ME01`, revision 0. Its image's pin:
sha1 `53fbbb64f1965389f76072f46afdfd4dcd5b0bc2`, from `mabel drive sha1` on the disc image, 2026-12-30. Its program (`main.dol`, sha1
`bc62d5e4674d139fd50d6c05694b34f955e37039`) and all 29 area programs are the ones the decompilation builds.

- **Build time:** all 239 rooms and the pictures took 4 min 13 s on the gaming PC with the game's first run beside it, and
  27 min on a laptop with a lot of other work on it (2026-12-30). With the shapes
  to tip, 21 min on that laptop, as busy, and 260 MB on the disk, 194 of them those shapes (2027-01-01). Most of it is painting.

## Where the reads come from

Decomp search (2026-12-30): one that builds this disc's own programs byte for byte. What each source gave:

| Source | Licence | What for |
|---|---|---|
| [LLCOOLT/ttyd](https://github.com/LLCOOLT/ttyd) at `555085a`, the decompilation | MIT | addresses, fields, the map file's layout, the scripts' commands |
| [LLCOOLT/paper-cut](https://github.com/LLCOOLT/paper-cut) at `54e4352`, a native port | MIT | read, nothing taken |

How each address was checked before a game was run ("Verification" has the runs):

- **On the disc's own program:** the four pointers and every field are the ones the game's own functions load.
- **On shared saves** (`saves.test.ts`): 30 slots in 29 files, 5 of them of this version and the rest European, laid out
  alike. Every slot's own sum is right. In each one Mario stands where he made it, right under a save block's pin;
  health, level, coins and partners make sense for how far the story is; and no pin is ticked in an area the story
  hasn't opened. Read four bytes out, there are. A finished save ticks 286 of the 295 pins that can tick.
  The saves are the 29 of GameFAQs' that "Verification" says where to find.
- **The bits:** each pin's flag is the one its own script sets, no two pins share one, and all 95 Star Pieces and 41
  Shine Sprites that lie in a place are marked.

- **The story and the lists:** on the 30 slots in story order, Next is one step, never goes back, and every step before it is
  done. Partners and Crystal Stars held are those the story has given, worn badges are owned, and the lists have 100 Star
  Pieces, 42 Shine Sprites and 57 dishes, each by a flag of its own.

## Map

Build makes a map for each of 239 rooms from the disc. Every shape, picture, place and item's name is the player's own
disc's; only the rooms' names and numbers are here.

- **The view:** every room from the front and 35 degrees above, as the game's camera has it: from straight above a room
  is a strip of floor and a row of roofs. Four rooms under a dome or an awning are seen from 12 degrees. The player,
  the pins and the picture are turned by the same sum (`units.ts`), so they lie on one another.

- **Tilt:** the same shapes as the picture, in the same textures, leaned back as the picture is. What can only be looked at from
  below or behind is left out, which the Map never shows.
- **World:** a page of its own, the painted map of the game's journal, with a mark and a name for each place the story has come
  to, and nothing where it hasn't. The journal paints seven sights more as the story goes; here each is its place's mark. The
  train has none, for it moves, and neither have Bowser's stages.
- **Locked doors:** 18 padlocks where the rooms' scripts hang them, each by its own flag, and 8 doors, lifts and stands without one,
  open from a step of the story. The ruin's two gates in Petal Meadows, the skull's rock on Keelhaul Key and the floodgate
  in its grotto take a thing too and have no mark: the step that opens each leads there.

## Vitals, Inventory, Missions & Reference

- **Missions:** the story in 218 steps, the Princess's and Bowser's parts among them, each done by the game's own story counter,
  a flag, or the hammer in hand. 214 have a mark on the Map, drawn while the step is Next: what each is about is written here by
  the game's own name for it, and the Build reads from the disc where the room's scripts have it at that point of the story.
- **Side quests:** the Trouble Center's 30 jobs, each by its own flag, 22 with their parts: the save keeps small flags and a count for
  the one job in hand. The three fights the story can go past are listed too.
- **The Princess and Bowser:** the game moves one and the same player, whoever is played, so the Map follows the Princess through
  the fortress and Bowser through the towns he visits. His side-scrolling stages have no way out to mark, and four of the
  places he is seen in have no map.
- **Inventory:** the chapter, partners by rank and which one is out, his health and the partner's, Star Power, what the next level
  needs, Flower and Badge Points, coins, items, key items, badges owned and worn. The
  counts of Star Pieces, Shine Sprites and dishes open their checklists. Pictures are the disc's own.
- **A tap on a thing** says what it does and where there are more: what counters sell it, which rooms it lies in, who cooks, gives
  or trades it, each told once the story is there. Counters and rooms are the scripts' own; what people give was read in them one
  by one. Five badges and four things have no place written: nothing in the scripts was found to hand them out.
- **What a foe leaves:** on its card, with the chance of a fight with it alone. The Item Hog badge raises it, which isn't counted in.
- **Also in Ref:** the story before and so far, what the points display says (drawn from the disc's own pictures with made-up numbers),
  the moves of Mario, his partners and the stars with their buttons, and each kind of thing in the way with what gets him past. Moves
  and their costs were checked against the decompilation's weapon tables.
- **Chat:** three hints for each step of the story, a nudge first, and questions that fit the moment.
- **Ref:** how to play, the buttons, every badge, and a card with a picture for each of 128 foes, told by the game's own Tattle
  Log or, for a boss, by its defeat. 111 of them say what to do about the foe: ours where the disc's numbers or the game's code
  give something to use, the log's own words otherwise. The list narrows to bosses and to a place.
- **Bosses on the Map:** 26 marks, where each fight starts, from when the boss has been met. Smorg, a swarm with no model of
  its own, is drawn as the log draws it: 500 small ones hung on a body that isn't shown.
- **People on the Map:** whoever stands in the room, can be spoken to and has a name, by that name and with the disc's picture of them.
  The game's own list of the room's characters says which row of its table somebody is, where they stand and whether they have
  something to say. Its table gives most of the named a row to themselves; for the rest the game's own name for them is read too.
- **Who is who:** a page of the story's people, each waiting for the step that brings Mario to them.
- **Foes on the Map:** those that walk about the room, as they move, and in a battle its foes with the health they have left. A foe
  Goombella hasn't told of is a "?", as in the game's own log. A boss's tentacles have no mark of their own.

## Limitations

- **Not tracked:** rooms entered before Mabel ran: the game keeps no record, so a room's name and pins
  open as Mabel sees him walk in.
- **Not shown:** on the Map, what people, a shelf, a drawer or a crane give (5 Star Pieces, 1 Shine Sprite: the checklists have them), and the
  Pit of 100 Trials' chests, which are on one floor of many.
- **Not shown:** what is there only while a job of the Trouble Center is on: the House Key, the Wedding Ring on Rogueport's
  east side and the chest that Flurrie uncovers in Hooktail Castle. The game keeps no lasting flag for them, only a few that every job
  clears and uses again; the job's own text says where they are.
- **Not shown:** ways out in Bowser's stages and the Pianta Parlor's games, which a player doesn't walk out of.
- **Not shown:** on the page World, what the journal paints at a place, at its full size: it is the picture on the place's mark.
- **Can be wrong:** what the chat says a switch does: that it changes something in the room, never what.
- **Can be wrong:** a direction in chapters 4 to 8, which were checked against the rooms' own scripts and ways out, the disc's
  own words and one wiki, not against a second full walkthrough.
- **Can be wrong:** which places show on a save under way. 7 of the 30 were made just before a place's own scene, which is what
  counts it. He stands in it there, so it shows; its neighbours wait.
- **Can be wrong:** (untested) key items, and every item, badge and partner's rank that one save's own pages didn't show.
- **Can be wrong:** what the runs didn't show, listed under "Verification": a chest, a badge and a Shine Sprite ticking among
  them.
- **Not supported:** the European and Japanese discs, and the Switch version.

## Verification

Headless runs on the gaming PC in RetroArch's Dolphin core, 2026-12-30, on shared saves (`shared_save`); most were first set
down in another room, two of them at an earlier step of the story, to reach a moment at once ("The saves", below). What Mabel
said was laid beside the game's own screen, live and from memory dumps (`snapshots.test.ts`):

- **Seen right:** the title and the choice of a file as no place; ten rooms, each by its name; his place and the way he
  faces to all four sides, standing, walking, sideways, rolled up, as a boat and as a plane; a door there and back; the
  Princess in her room; Bowser in the meadow and in his first stage, which the story led to by itself; the pause; every number
  on the game's own menu, on two saves; the items, the first page of badges and the first partner's rank there,
  on one; a Star Piece picked up, with its pin gone, the count one up and no other flag set; a boss fight, with the health falling as on the screen. Next was right at three points of the story.
- **What the runs changed:** in a battle Mabel went on showing the health Mario came with, for the game gives it back only at
  the end; and a plane's arrow pointed the way he stood before.
- **Not seen in play:** a badge, an item, a Shine Sprite, a chest or coins ticking; a level gained; a fight won; Next moving on
  by a step done; the other rooms; a new game's start; the end.

**Again on 2027-01-01,** headless and silent, 28 runs on two shared saves set down beside a room's foes, laid beside the
screen the same way:

- **Seen right:** his place in 18 rooms more, each looked at on the Map beside the game's own picture of it (in the other nine a
  foe was quicker, and the curtain was down in the picture); foes walking about a room, where the picture has them; 19 fights, each
  with its foes by name and in their order, and the health left where the screen had a number, in two of them after a blow; and
  one job of the Trouble Center, whose first part ticked when its client had been heard out, with one flag set.
- **Not seen then:** the job's later parts, a foe beaten, and a fight in five rooms, where the foe was missed.

**What that confirms.** By the rule for this console (the game's screen three times, on two saves, once after a change the
game made itself): the room, his place, the way he faces, his health, and the Star Pieces with their flags. Flower and Badge
Points, coins, level, Star Points and Shine Sprites matched the menu of two saves and were not seen changing. Items, badges
and partners' ranks matched the menu of one save only, and the key items' page was never opened: those rest on the
decompilation and on the shared saves read offline.

**The saves.** From archive.org's copy of GameFAQs' saves (`gamefaqs-saves-2021-12-22`, folder
`gamecube/920182-paper-mario-the-thousand-year-door`), each named `paper-mario-the-thousand-year-door.<number>.gci`. None is
in this repo.

| Save | sha1 as found | Story |
|---|---|---|
| 24577 | `8000c6646992c8305b55f0d238add2c47d481bd1` | 346 |
| 18722 | `2320c50507352e2fce8ceacedcb93bedf03d7341` | 405 |
| 25392 | `66804b858a3a23a42123e3642b3343908c705fe2` | 280 |
| 25399 | `1dbabd4b7663a86d30d3b067d2e97ce0612e8526` | 110 |
| 25407 | `86bb7fec781eeda0e52e04fff4bb85f6306b07d9` | 54 |

The runs loaded cards made from them by a script of our own (Python, not in this repo). Each card is 24577's file with one
save's slot laid in all four of its slots, both copies, so whichever file the cursor stands on is the same one. In a slot it
wrote only these bytes: the room's name (16 at 0x134), where he stands (12 at 0x11dc), the story's step (4 at
0x17c) and the two sums (8 at 0x3ff8). Every number compared above is as the save had it. The game's own screen showed him in
the room each card names.

| Card | From | Set down in | Story set to | sha1 after |
|---|---|---|---|---|
| sewer | 24577 | as it was | as it was | `ee0de861c4ab87c5603b74b051d6b66c1dd3a36d` |
| tower | 25407 | as it was | as it was | `3f10ef8d5089a8153eb29790b9a1bfba33e8e53f` |
| menu | file 3 of four: 25392 | the great door | as it was | `0de8f27e5910ffda2529364face36661aa9e4d02` |
| piece | 24577 | Rogueport's main square | as it was | `635d835db4c4094e585be47006adb4d2e166b905` |
| boat | 25392 | the harbor | as it was | `8835a8a9895c32b772419367c773d91db37e57d6` |
| plane, right | 25392 | the great door | as it was | `2ecece9cead17d2b318fec48bb5aa69f772a9a32` |
| plane, left | 25392 | the great door | as it was | `c578a271080d689e36b4ee26d273186fc92e34ba` |
| princess | 25399 | her room | 114 | `3111d2c422090ab04ad6d2457d120a46a4e9bf44` |
| Bowser | 25399 | the meadow | 114 | `39e091447f0812c81972b5839c44716a4f916dc7` |

The cards of 2027-01-01 were made the same way: the 27 rooms from 18722, with only the room's name, his place and the sums
written, and the job's from 24577, in Rogueport's main square, with job 4 in hand and the small flags of a job cleared
(1 byte at 0xb0c, 1 at 0xb3d and the 17 flags from 5405), as the game itself does when one is taken.

The health that fell in a fight is the tower card's, whose slot is as it was found; the Star Piece was picked up in the game
itself. The image's sha1 on that PC was the pin's.
