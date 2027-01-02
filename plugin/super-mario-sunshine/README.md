# Super Mario Sunshine

<!-- mabel:game-support:start -->

| Game | Builds | Map & Layers | Camera | Live on Map | Pins & Wayfind | Inventory & Missions | Ref & AI |
|---|---|---|---|---|---|---|---|
| [Super Mario Sunshine](README.md) | `GMSE01.00` (unit) | 3D mesh + 2D · multi-floor | pan/zoom, 2D rotate, 3D tilt | player (heading+room), enemies (tokens), rivals/players | exits, items, objectives, POIs, auto-hide, wayfind, notes | items (full)+gear+game icons; missions (main+side+collectibles) | ref (9), chips, hints, wayfind UI |

**4 stars: 83%**

Map 18 of 32, Items 8 of 8, Missions 6 of 6, Manual 12 of 14, Chat 3 of 3

Not in this game: Level and experience (The game has no levels to gain); Optional bosses (Every boss is part of the story); Timeline or best results (The game has no timetable)

<!-- mabel:game-support:end -->

## Builds & Asset Extraction

The US version, `GMSE01`, revision 0. Its image's pin:
sha1 `8d094f2c5c112aba9660f0478b16c7f2caf63cbf`, from `mabel drive sha1` on the disc image, 2026-12-30. Its program (`main.dol`, sha1
`a6782903ef79d4196c8489ecb1b57decb5b3728f`) is the one the decompilation builds.

- **Build time:** all 40 places and the pictures took 4 min 14 s on the gaming PC with the game's first run starting
  beside it, and 12 min 41 s on a laptop with other work on it (2026-12-30).

## Where the reads come from

Decomp search (2026-12-30): one that builds this disc's own program byte for byte. What each source gave:

| Source | Licence | What for |
|---|---|---|
| [doldecomp/sms](https://github.com/doldecomp/sms) at `15ffa7e`, the decompilation | CC0-1.0 | addresses, fields, the scene and collision files' layouts, flags |

How each address was checked before a game was run ("Verification" has the runs):

- **On the disc's own program:** every pointer and field in `addresses.ts` was found again in the function of
  `main.dol` that loads it: health in the game's own getter, position and facing in the one that gives them to other
  code, the tank, its water and its nozzles in the tank's own, the stage and episode in the application's loop and the
  stage's setup. This was done on the disc because a compiler of today lays these classes out differently.
- **On shared saves** (`saves.test.ts`): the 13 files under "Verification", US, European and Japanese, laid out alike.
  Each save's own sum is right; it has as many Shine Sprite flags as the count beside them says; it has blue coins only
  in areas it has been to (read one byte out, it doesn't); a finished one ticks every blue coin and Shine Sprite marked.
- **The creatures** (`foes.ts`): each class's table of functions by its address in the decompilation's symbols, and each count
  again in the disc's own program, where the boss's own code lowers it. 20 memory dumps of the runs below give only
  what the disc places there: in Bianco Hills four kinds and no Pokey, which stands as a flower till Mario is near; in the
  plaza none.
- **On the disc's own places:** all 240 blue coins are marked, each by a flag of its own, once in any one scene and had the
  same way in all of them. Each step's pin stands in the place, and the scene, the game is in while that step is Next.

## Map

Build makes a map for each of 40 places from the disc. Every shape, picture and position is the player's own disc's;
only the places' names and numbers are here.

- **What is drawn:** a place changes by episode, and one picture can't be all of them. Each is drawn as its last
  episode leaves it: the goop washed off, by day. Most episodes share one model and differ in what stands in it, which
  the pins follow by the episode the player is in. The plaza under water is a place of its own.
- **The outline** is the collision, with that of the objects placed in a stage: the secret courses' floors are all such
  objects.
- **Which file each episode is** comes from the disc's own list, read as Build runs; none of it is here.
- **How a map opens:** its page ends a little past where Mario can go and the pins, so the place fills the Map.
- **Pictures:** coins, Shine Sprites, nozzles and the title are the disc's, each pin's on a pale plate. Yoshi has no small
  picture there, so his is drawn from his model.

## Vitals, Inventory, Missions & Reference

- **Missions:** the walkthrough is the way to the end of the story, 51 Shine Sprites and the plaza's steps between them, in
  one order; the game lets you take the courses in another. The other 69 are rows by place: episode 8, the two hidden ones and
  100 coins of each course, the plaza's own, and the 24 for blue coins as one that counts. The texts are ours, checked
  against three public guides, and pass `mabel-plugin overlap` with nothing shared.
- **What counts:** a quest for eight red coins or 100 coins counts them while Mario is where they are. The game starts again at
  each visit, so elsewhere the row has no count.
- **Best results:** the save's own, under Missions: the three races, the crates and the most coins of a visit to each place.
- **An episode's title** is our own words with the game's number, not the game's name for it.
- **Inventory:** the nozzles on now, Yoshi, water or Yoshi's juice, lives and coins; Shine Sprites and blue coins by place, once been there;
  blue coins left to trade.
- **Lists:** each count by place opens what is left of it. The blue coins' are made from the disc as the maps are, under the
  episodes that have them ("Bianco Hills, episodes 3 to 8"); below the Everything level a coin left to find is a "?" there.
- **Hints and questions:** three hints for each step of the story, for the chat, and four questions of the game's own, one of
  them while there are ten blue coins to trade.
- **Ways:** 37 of the 39 places past the first have a mark at their way in. Some a scene doesn't mark as one, and the disc's own
  event scripts or the program say where they lead: who lets Mario into the hotel, the casino and the boat, the light under the sun,
  the carousel, the bottle, the last climb. The story alone brings on the plaza under water and the fight in Ricco Harbor.
- **Between floors:** the 18 manholes, the hotel's two flights of stairs, the holes in its floors and the trapdoors of Pianta Village are marked on both floors, and a tap opens the other. Nothing leads to the village's treetops.
- **What shuts a way:** double doors, orange slime and the fruit in a pipe are marked with what opens them, once he has met that.
- **People:** Peach, Toadsworth and the raccoons who take blue coins and Il Piantissimo have a pin with their picture; the islanders have none.
- **Enemies and bosses:** marked on the Map where the game has them now, known by the class the game makes each of: 43 kinds,
  12 of them bosses; the Great Electro-Koopa, which the game keeps as a part of the Ferris wheel, has its card alone. Seven
  bosses, Shadow Mario and the slime that rises have a bar, from the count the game keeps; the rest go
  in one blow or by a trick, and their cards say so.
- **Chat:** it is told what there is to use in the place he is in, by kind: switches, grates, bells, fruit for Yoshi and the like.
- **Manual:** the pad, the moves, the nozzles, what is in the way, and the game's own screen with its parts numbered, put together
  from the disc's pictures; the story so far, what came before and who is who; and the 45
  kinds of enemy and boss by place, each with how it is beaten and, but for one, a picture drawn from the disc's own
  model. The same picture is its mark on the Map, where Mabel adds a thin pale rim round the three darkest
  (`../gamecube/rim.ts`); Phantamanta, which has none, keeps the plain mark. Each waits
  until an episode that has it is open, by the episodes the disc places it in.

## Caveats

What ships before a screen has shown it. The decompilation names each read; two saves were laid beside the game's own
screen, and not every value changed there. [Limitations](#limitations) has the rest, [Verification](#verification) what was seen.

- **Pins ticking (untested):** a blue coin, a Shine Sprite or a nozzle box as it is had. The flags agree with 13 shared
  saves, and the counts with the screen on three; none was seen to change in a running game.
- **Coins (untested):** coins and red coins going up, and with them the count of a quest. Only none of either was seen.
- **Best results (untested):** read from shared saves, not laid beside the game's own screen; no save had a record of the crates.
- **Turbo and Yoshi (untested):** Inventory's Turbo Nozzle, and Yoshi with his juice. The juice was read beside the game in six
  memory dumps with nobody riding him: the full amount, and less of it left in each.
- **Bosses (untested):** none of the 12 the Map marks has been on a screen, nor has a bar been seen to go down. Ordinary
  enemies were right in three places, the piranha made of slime at the plaza's dock among them.
- **Places (untested):** every place but Delfino Plaza, Bianco Hills, Ricco Harbor and Gelato Beach, and the episode inside the
  park, the hotel and the casino.
- **The story's steps (untested):** Next past the first courses, the plaza under water included. It was played through on
  made-up saves and laid over the shared ones.

## Limitations

- **Not tracked:** which red coins were taken. The save keeps no flag for one, only the count in this episode.
- **Not tracked:** which nozzle boxes were opened. A box ticks as unlocked for its area.
- **Not tracked:** that an enemy was met early in a secret course. The game has no mark for it, so after he leaves, its page waits
  again until an episode that has it is open (the Seedy Pod, above all).
- **Not shown:** a Shine Sprite that a fight, a race or 100 coins brings out: only those a scene places have a pin.
- **Not shown:** the ground of the passages under the plaza and the harbor, which the game paints nearly black: they have an
  outline alone.
- **Not shown:** Show on map from a blue coin's row while you are in another place than its own.
- **Not shown:** slime, and what an episode breaks or builds.
- **Can be wrong:** what the runs didn't show ([Caveats](#caveats)).
- **Can be wrong:** the outline takes hills nobody can stand on for sea where a place has a sea.
- **Not supported:** the European and Japanese discs, and the Switch version.

## Verification

The label is unit tests alone: an address counts once it matches the game's screen in three snapshots from two saves,
one a change the game made itself. Mario's place and turn, the water and what the tank holds, his two nozzles, the stage and
its episode have that, and his health. Shine Sprites and blue coins match on three saves but changed in none; lives, coins and
red coins were seen at one value alone.

**The runs:** headless on the gaming PC in RetroArch's Dolphin core, 2026-12-30, on the image pinned above and one shared
save, with 4 Shine Sprites and 2 blue coins. What Mabel said was laid beside the game's own screen, live and from 13
memory dumps (`snapshots.test.ts`, SUNSHINE_SNAPSHOTS):

- **Seen right:** the title and the choice of a file as no place; Delfino Plaza with its 4 Shine Sprites, 2 blue coins,
  3 lives and full health; Mario's place and the way he faces, standing, walking, jumping and swimming; the water going down as
  he sprays and full again after a change of place; the Hover Nozzle coming on with the X button; the pause; the way into Bianco
  Hills, the choice of an episode, and episode 3 there, with its pins, Next and Missions following.
- **What the runs changed:** the choice of an episode was taken for the title.
- **Not seen in play:** a blue coin or a Shine Sprite ticking as it is picked up; losing health; coins going up; the
  Turbo Nozzle; Yoshi; any place but these two; a new game's start; the end.

**A second night** (2026-12-31, the same way, six runs, 7 more dumps in the same test) added a second save, with 41 Shine
Sprites and 52 blue coins, 30 of them traded:

- **Seen right:** its 41 Shine Sprites and 3 lives; the 22 blue coins the game's own screen counts, which are "Blue Coins to
  trade", for it leaves out those traded; his place and turn as he walks; a box broken open, the Rocket Nozzle on his back
  with its smaller tank full; the swap to Squirt, and the water going down.
- **Tried and not got:** a blue coin from the pair of painted marks, by the statue and on the west dock. The dock's was washed
  off whole in one run; no coin was at the statue when he got there, some 20 seconds later.

**A third night** (2027-01-01, the same way, six runs, 7 more dumps in the same test) added a third save, with 3 Shine Sprites and
1 blue coin, for the piranha made of slime at the plaza's dock:

- **Seen right:** his health, 7, 6, 5, 4 and 2 of 8 as the sun on the screen has as many rays, down to none as he falls, and 8
  again after; the piranha made of slime at the dock, before it rises and as it does, and two Swoopin' Stus beside him; on Gelato
  Beach's episode 4, six Cataquacks, each in the direction one is read, within 8 pixels across the picture (how far off and
  how high isn't checked); Ricco Harbor's episode 2, and its painted M on the wall where the pin is; 4 Shine Sprites and 2 blue coins there, 41 and 22 to trade on the beach.
- **Tried and not got:** a hit on the piranha, which beat him; the harbor's blue coin, its M hit by too little water.

**The first night's save** is `20747` below without its first 272 bytes, a card file as Dolphin takes it (sha1
`5b5769e58f9bf7d978577b5760c10bfbc35c6609`), with its third file copied over its first so that a blind start opens it: a
script put bytes 0xA040 to 0xE03F over 0x2040 to 0x603F, 188 of them different, sums included (sha1 after
`46c93f4c1662d6b70f9bd5e178a7c9c4abbcddb4`). The second night's is that card file with the first file of save 2152 below,
unchanged, in place of its own: bytes 0x2040 to 0x603F (sha1 after `0e384f143c8b0feeadcefac79a0ccd90c3a89f55`). The third's is
save 14258's second file, put there in the same way
(sha1 after `c8152b4f944e2ac3d0f025d9952ff022ae60c6c9`).

**The saves read without the game** (`saves.test.ts`, SUNSHINE_SAVES). The first twelve are numbered as on GameFAQs, from
the Internet Archive's copy of its saves (`gamefaqs-saves-2021-12-22`, folder `533287-super-mario-sunshine`); the last is
from the GitHub repository `retired64/3D-All-Stars-Linux-EDITION`. None is in this repo.

| Save | Version | sha1 |
|---|---|---|
| 2152 | US | `309dba27066f5a47de66918ad3a665e9732690b6` |
| 2493 | US | `e979dfac5fffe4200980845f4c36a30ec6861093` |
| 4635 | US | `4b2db660d3a51d1217d0f79bc51a61ee28f84039` |
| 8737 | US | `e19d379f881f4cd78180d91855a6c996dfa06389` |
| 20747 | US | `6153b98ebf5b0c75417041d9de9d01d8b982f46d` |
| 14258 | European | `b9affb72d90aa2ca68f9af5a206e2fe55769813a` |
| 20748 | European | `9fb5daf87747dcd1534c06918961be7789028bdf` |
| 20749 | European | `673e618525152dc5f28371a50af909d7440f1b9d` |
| 27231 | European | `4aa6d4ffc74014a6206293def72e20ca53a8a2eb` |
| 20750 | Japanese | `0ddb994ff98c5936b07815bc856c424366d32294` |
| 20751 | Japanese | `c514d90056e170a21a0b390a475c0ed09c22f005` |
| 20752 | Japanese | `2b7fe56f96da6e69db626e1d62ac831e578bc505` |
| `12-GMSE-super_mario_sunshine.gci` | US | `f7f4bb2f9d4f6856f4a6ec2ec79b187a162dc36c` |
