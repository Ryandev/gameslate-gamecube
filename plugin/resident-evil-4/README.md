# Resident Evil 4

<!-- mabel:game-support:start -->

| Game | Builds | Map & Layers | Camera | Live on Map | Pins & Wayfind | Inventory & Missions | Ref & AI |
|---|---|---|---|---|---|---|---|
| [Resident Evil 4](README.md) | `G4BE08.00` (unit), `G4BE08.00.d2` (unit) | 3D mesh + 2D · multi-floor | pan/zoom, 2D rotate, 3D tilt | enemies (tokens) | exits, items, objectives, POIs, auto-hide, wayfind, notes | items (full)+gear+game icons; missions (main+side+collectibles) | ref (10), chips, hints, wayfind UI |

**3.5 stars: 70%**

Map 17 of 30, Items 4 of 8, Missions 3 of 7, Manual 12 of 14, Chat 3 of 3

Not in this game: Secret areas hidden until found (The game has no hidden rooms); Rivals and other players (The game has no races and no rivals); Level and experience (The game has no levels to gain); Timeline or best results (The game has no timetable)

<!-- mabel:game-support:end -->

## Builds & Asset Extraction

The US version's two discs, `G4BE08`, which carry the same program (`main.dol`, sha1
`5aa5385172d976aa1d9348553b1a3fbc2f5d9622`). Their images' pins:

- disc 1: sha1 `9de89c7f6d8ffb2e27423900a39d4aec1439f4e3`, from `mabel drive sha1` on the disc image, 2026-12-30;
- disc 2: sha1 `c75f7936814636ffe03277f363fc3427c98602ee`, from `mabel drive sha1` on the disc image, 2026-12-30.

Mabel tells the two discs apart: disc 1 is build `G4BE08.00`, disc 2 `G4BE08.00.d2`. Both are read the
same way.

**Build time:** all rooms and the pictures took 3 min 24 s on the gaming PC with nothing else running, with a peak
of 2.7 GB of memory, and the first room was there after 3.5 s (2026-12-30). A laptop with other work beside it
took 8 min 41 s. Unpacking, decoding, painting and the meshes are in WebAssembly (`tools/wasm/room-pictures.as`), and
most of what is left is finding the ground.

## Where the reads come from

Decomp search (2026-12-30): one, of a debug build. What each source gave:

| Source | Licence | What for |
|---|---|---|
| [adonis-singh/re4](https://github.com/adonis-singh/re4) at `9b76ff0`, a decompilation of the debug build of 25 November 2004 | CC0 for `tools/`, `config/` and `docs/`; its source has no licence | the packing and the archives (ported from `tools/`); what the fields mean (facts only) |
| [st4rwhx/Resident-Evil-4-Native-Port](https://github.com/st4rwhx/Resident-Evil-4-Native-Port) at `5b9e40f` | CC0 | the globals' addresses in the retail program, keyed to this disc's own `main.dol` |
| [maxutka3006/Godot-RE4GC-Importer](https://github.com/maxutka3006/Godot-RE4GC-Importer) at `b2324c7` | CC0 | how scenery, collision and messages are laid out |

How each address was checked before a game was run ("Verification" has the runs):

- **The globals' and the player's pointers:** the retail program loads through them 2,313 and 574 times.
- **The save block's fields:** every load and store through the globals' pointer was listed. The room,
  health, partner's health, money, play time, character, taken items and frame count are each read with the
  width the field has, 0xC further on than in the debug build, with none left over between them. The chapter is
  the one byte the program writes at 0x4F96.
- **The rooms' records:** the code that finds one walks 0xD8 bytes a record from the pointer at 0x18, and
  compares the room's number at its start.
- **The case:** the item manager's fields are where the debug build has them (its equipped weapon at 0x0C and
  0x10, its count at 0x1C).
- **The player's place:** 0x94 on in the player's object, and the turn at 0xA4. The debug build's; the retail
  program loads both through the player's pointer.
- **Eight shared saves of the US version (2026-12-30, `saves.test.ts`; [which they are](#verification)):** a save holds the block of globals and
  the rooms' records word for word, 121 records of 0xD8 bytes. In all eight the room, health, pesetas and play
  time make sense at one place. Of 3,794 marks set in the rooms' own lists every one is a real item's on the discs;
  read one bit out, 3,251 are at best. Nothing is marked taken in a room not entered. The three saves made at a
  typewriter have him 0.7 to 1.4 m from it, on the drawn ground, facing it.
- **A room's own marks:** four bytes at 4 in its record, where the decompilation has them, written by the room's script.
- **The story's marks and the doors':** two more lists in the same block, 32 and 8 bytes. In all eight saves the mark of
  every step of the story behind them is set, but for the path not taken; read one byte out, many aren't.
- **Who was beaten:** a bit for each entry of the lists of who is about, in the same block at 0x5028, 32 bytes a list. In ten
  shared saves of the last chapter 780 to 905 bits are a real entry on the discs, all but 3 to 5 of those set; read four bytes to either
  side, about a quarter of them aren't. Every boss the story asks for is beaten in all ten, but the last, which is fought after the last save.
- **The enemies in the room:** the retail program's own code, in the discs' `main.dol` (sha1 above) and in what each kind
  brings (`em/*.drs`). The manager is at 0x8027DF20 and its constructor sets 0xDE0 bytes an enemy; `addresses.ts` names the routine
  each field was read from. Read out of the memory of the running game on
  1 January 2027: in the underground ruins two villagers stand on the screen where their marks say; suits of armour have no mark while they stand, and four
  have one each, which moves, once they walk; on the lake there is none before the fight. Nobody was hit or beaten in those runs, and no walking
  armour was on the screen. In the village, after the call on the radio, three villagers closed in on him in memory while his health fell to
  nothing, twice; no picture has one of them in it and none was hit. So the Map's enemies still count as not seen in play.
- **A growth that comes out of somebody** is the same enemy with new health: each Ganado kind's own code on the retail discs writes 3000
  to what is left, leaves the full value as it was, and marks it at 0xA8E. So the Map goes on with the same mark under the growth's name.
  One that crawls on the floor is a kind of its own (0x25).
- **Who an enemy is:** every place the game writes a kind was listed: the maker, three routines that copy a list's entry, each
  kind's own routine, which swaps a body it has no model for, and three rooms' scripts. `foes.ts` names all in the
  story's lists or leaves them out on purpose (`tools/disc.test.ts`).
- **Who waits as a room loads:** `tools/starts.test.ts` goes through everybody the lists put in a room as it loads, with how each
  begins, and asks that each waits or has a name that being there tells anyway. How a start is numbered is from the decompilation; for
  the one in chains and the insects it was read in the retail files too, and the chainsaw man was seen at his in the running game's memory. In 32 rooms the lists only have
  people who are put in later; the test names those and doesn't look at them.
- **Where a used-up thing's mark is made** (`fixtures/used-marks.ts`) was read on 1 January 2027 in each room's own script in the
  decompilation. In the shared saves each is set, which rules out a number that is never set, not one that is next to it.
- **The game's own list of taken items:** 222 of its 272 set marks are an item's on the discs; the others are handed
  out by scripts. The bit order rests on three key items the decompilation names, found under those numbers.

## Map

Build makes a map for each of 104 rooms from the discs: disc 1 has the village and the castle, disc 2 the
island. Forty-six of them have several maps: one for each part where parts lie far apart, one for each storey
where floors lie over each other (`tools/layers.ts`). Every shape, picture, place and item's name is the
player's own disc's; only the rooms' names and numbers are here.

- **Dark rooms are made lighter:** the pictures of the night's rooms are nearly black by themselves (r10a's
  average is 19 of 255), and the game's lamps and corner colours only darken them further. A map whose average is
  under 72 is brought up to it by one curve, and r208 and the like stay as they are.
- **Far backdrops are left out:** the hills and the sea a few points of a picture stand for (a point over 40 cm of
  the room), unless the player walks on that picture somewhere in the room.

- **Ways out nobody walks to are left out:** eight doors stand over 10 m off all the ground he walks, with nobody coming in
  beside them: the game goes through them in a scene (the lake's stands left of everything). Things parked within 1 m of a pile are left out with it.
- **One map at a time:** the Map follows him from room to room, and from one part or storey of a room to another.

## Vitals, Inventory, Missions & Reference

- **Health and money** are those of whoever is on screen: the game swaps them when Ashley is played.
- **Ammunition** is what lies in the case and what is loaded, so a shot shows at once.
- **What can't be reached any more** leaves the lists: the village's once he is in the castle, the castle's on the
  island. What was found stays.
- **The Manual's story, its people, what is on the screen and the merchant's goods** are ours, told after the same guides. A
  chapter's part waits for the game's own count of chapters, a person for the room or chapter they are met in.
- **The chat's hints** (`hint-graph.ts`) are ours, one for each step, and answer only for the step Next is at, which the state names by one flag.
- **Next and the chapters** are ours, in short steps. What happens where is from the decompilation's scripts (which
  mark is set by what), the discs (which thing lies in which room) and at least three guides, whose words aren't used.
- **Pictures:** the game's Keys and Treasures screen has one for each of 105 things, and the pack uses those it names; guns,
  ammunition and herbs are models there, drawn flat on by `tools/item-pictures.ts`.
- **Enemies** are drawn from their own models by `tools/enemy-pictures.ts`, for Ref, their cards and their marks on the Map, where Mabel
  adds a thin pale rim round the five darkest (`../gamecube/rim.ts`). The leader in red has the plain head, for his own
  is raw flesh.
- **The bosses he may leave alone** are three: each was left alone by somebody whose shared save is of the end.
- **What the merchant sells and a gun's last tune-up** are from the guides, not read from the game.

## Limitations

- **Not tracked:** what enemies and crates drop, items a scene hands out, how far a gun is tuned, the merchant's
  prices, and the shooting range's prizes.
- **Not shown:** water, crates, doors, the lorry tunnel, which has no ground of its own, and a map of the whole village or
  castle. A break in a room where he jumps, falls or rides is a gap: the ground there is a piece that moves.
- **Not shown:** a stretch of ground by a way out in r10d, r212, r213 and r219, where the game moves a boat or a platform there: the
  way out is marked 5 to 16 m off the ground.
- **Not shown:** an enemy that only waits (a suit of armour, a body on a table, what lurks over a ceiling, one in chains), a growth while it
  sits on somebody's neck, and the machines in the ruins that hide in the ground.
- **Not shown:** the open lake, only its shores: what is out on the water has no mark there. Its boss's pin is at the boat.
- **Can be wrong:** a map of the lower floor keeps rooms at another height that lie over nothing (the maze keeps two of the
  castle's rooms beside it). Fifteen square metres or less over other ground, a loft or a landing, stay on the one map,
  and what lies under them can't be seen on it. While the case or the game's map is open Mabel shows play going on.
- **Not supported:** the PAL and Japanese discs, the side games, and every other version of the game.

## Verification

**Both builds are labelled "unit": tests only.** The label for shared saves asks that each value matches the game's screen in at
least two of them, and only one was loaded as it was shared. What was seen is below. A second one loaded the same way, with a
change the game makes by itself, would earn the label.

**The saves.** Every one is from the end of the game, and none is in this repository. All are from the Internet Archive's
copies of the GameFAQs saves, `gamecube/535840-resident-evil-4`:

| Save | sha1 | Used for |
|---|---|---|
| 2021 copy, `12427.gci` | `142ce786ae8eb3f62997d48584b869613fdba537` | loaded in the game on disc 2; set back to earlier steps for disc 1; the tests |
| 2021 copy, `12428.gci` | `65fa3229938120afb3c9ac1172dba3b1319d9fc9` | the game's own settings file that goes with it |
| 2021 copy, `6025.gci` | `4ba325d6ef87f8b6deafb19fb83350e26599f1f0` | the tests |
| 2021 copy, `6226.gcs` | `582cdf2cd74180f690e5f013fdda732f1934993c` | the tests |
| 2021 copy, `6227.gcs` | `d14e60d0c0db869435772c4c3c18fb22de733cf5` | the tests |
| 2021 copy, `6282.gcs` | `122e907d4c62e031fe7c27b12fd93aa5747e0d04` | the tests |
| 2021 copy, `7987.gcs` | `ca95452e09aa5667075590bdab170bbfcd8b64f4` | the tests |
| 2021 copy, `8735.sav` | `aa8ef10be6dfe46bf38e35a5e8e636f89f7d5135` | the tests |
| 2021 copy, `14234.gcs` | `a84a344623e29fd03b7f2e05ec4667ac0acc006a` | the tests |
| 2024 copy, `30058.gci` | `48304450bf2e5f1fb78dc7eb768c5cc17782ff98` | its Red9 was put in the case for disc 1's fights |

The 2021 copy is archive.org's `gamefaqs-saves-2021-12-22`, the 2024 one its `game-faqs-saves-2024-09-05`.

On the gaming PC on 2026-12-30, in RetroArch's Dolphin core, silent, with Mabel reading beside them.
Mabel's numbers were set against the game's own screen.

**Seen with a shared save of the end (disc 2):** the build, the room, the place by the typewriter, the turn as he turned,
full health, 99,621,609 pesetas, the three guns in the case, and 21 mixed herbs.

**Seen from a made-up middle (disc 1).** No shared save from the middle of the story was found, so that same save was set
back to an earlier step: its room, place, story marks and case. Such a card only sets the stage. What it holds proves
nothing; what the game then did by itself does:

- a key taken in the big house came into the keys, its pin was ticked and Next moved on;
- a gate opened from the farm led to the next room: the Map, the room's entered mark and Next all followed;
- in a fight in the village, health fell blow by blow to nothing and each shot took a round off, within a second or two;
- a reload moved 16 rounds from the case to the gun, as the game's own counter said;
- the options screen reads as paused;
- played as Ashley, the health and the empty case are hers; with her beside Leon, they are his.

**Not seen:** the story played from step to step (Next moved on twice in all), a chapter's end, a blue medallion shot, a
treasure fitted with a stone, a room's own marks (a grail set on its statue, the ride's end), the merchant, a new game's first minutes, changing discs in the middle of a game, and
the ending.
