# The Legend of Zelda: The Wind Waker

<!-- mabel:game-support:start -->

| Game | Builds | Map & Layers | Camera | Live on Map | Pins & Wayfind | Inventory & Missions | Ref & AI |
|---|---|---|---|---|---|---|---|
| [The Legend of Zelda: The Wind Waker](README.md) | `GZLE01.00` (shared saves) | 3D mesh + 2D · multi-floor | pan/zoom, 2D rotate, 3D tilt | player (heading+room), enemies (tokens), NPCs (tokens) | exits, items, objectives, POIs, auto-hide, wayfind, notes | items (full)+gear+game icons; missions (main+side+collectibles) | ref (10), chips, hints, wayfind UI |

**4 stars: 80%**

Map 19 of 31, Items 7 of 8, Missions 3 of 6, Manual 12 of 14, Chat 2 of 3

Not in this game: Rivals and other players (There are no rivals and no other players); Level and experience (There are no levels or experience); Optional bosses (Every dungeon's boss is part of the story); Timeline or best results (The game has no timetable of events or best results)

<!-- mabel:game-support:end -->

## Builds & Asset Extraction

The US disc's first revision, `GZLE01.00`, run in RetroArch's Dolphin core. Its pin:
sha1 `baef7b91023a42336cb1e16677a205986fe54e34`, from `mabel drive sha1` on the PC, 2026-12-14. Other regions and revisions are refused.

The addresses come from zeldaret/tww (CC0) at `ebb9a6cc`: the globals from its GZLE01
`symbols.txt`, the struct offsets from `tools/probes/tww-probe.cpp`, compiled with clang for
PowerPC big-endian against the decomp's headers. Every probed `sizeof` but
`dStage_startStage_c`'s equals the decomp's own static asserts, and `dComIfG_inf_c`'s equals
`g_dComIfG_gameInfo`'s size in the symbol map (`0x1D1C8`). The decomp's target `main.dol` sha1
(`8d28bab68bb5078c38e43f29206f0bd01f7e7a67`) matches the boot DOL read from the maintainer's disc
on the PC (2026-12-14), but no
build was recorded, so the addresses are leads, each confirmed on the game's screen before its
value ships (Verification). Stage and island names are LagoLunatic/wwrando's (MIT).

The maps are built from the player's own disc image (a plain `.iso` or `.gcm` of `GZLE01.00`;
Dolphin's compressed RVZ, GCZ and WIA aren't read) when they press Build in the cog: nothing
traced from the disc is committed (Map). The same Build makes the menus' pictures: each item,
Quest Status entry and the hearts' counter gets the icon the pause menu draws, decoded from the
disc's `res/Msg/itemicon.arc` (the textures named as zeldaret/tww's tables name them, `icons.ts`;
the BTI decoder is `../gamecube/bti.ts`) and set on a 128 px square at a whole-pixel scale.
It also makes the header's logo (TWW-50, `tools/logo.ts`): the title screen's "Zelda" picture
from `res/Object/TlogoE.arc`, placed where its layout's `zeld` pane puts it, with the subtitle
model's "the Wind Waker" texture over it where `d_a_title.cpp`'s `set_mtx` places the model; the
ship, the flashes and the clouds round them are left out. It keeps the textures' own pixels, with
the margin SoH's logo has (4 px in 120 of height each side).

Decomp search (2026-12-14): zeldaret/tww decompiles The Wind Waker (GZLE01, GZLJ01, GZLP01) and
its GZLE01 target hashes match the maintainer's disc; this pack reads its addresses.

## Map

Built on the player's PC from their disc (`plugin/wind-waker/tools/`, `plugin/gamecube/`): the
disc's file table, each stage's Yaz0-packed RARC room archives, and in each room its collision
(`room.dzb`) and exit list (`room.dzr`'s SCLS), and each stage's floors (`stage.dzs`'s FLOR).
The place the pack reads picks the map:

- **A stage** (a house, a cave): every room's ground on one layer, each room outlined, water
  and lava drawn apart, and a pin on each doorway named for where it leads ("To Outset
  Island"); an exit the game draws in two places (some of Ganon's Tower's rooms) gets a
  pin at each.
- **A dungeon** (a stage whose FLOR lists its own rooms: Dragon Roost Cavern, the Forbidden
  Woods, the Tower of the Gods, the Earth and Wind Temples, the Forsaken Fortress): a layer per floor, named as the game numbers them (1F, 2F, B1F), each
  drawing the ground in that floor's height band, all framed alike so the map holds still
  between them. The game shows the floor Link's height is in (`dMap_GetFloorNo`); the map picks
  it by his room, and in a room on several floors (or between them) by his height; a doorway
  goes on its sill's floor. A boss's or miniboss's stage (its STAG type) carries its dungeon's
  list (rooms it doesn't have, heights its DMAP shifts), so its one room stays one layer.
- **The Savage Labyrinth** (three stages, one place, whose rooms repeat one another's numbers
  and stand on one another's ground): a layer for each room of each stage ("Savage Labyrinth -
  Part 2, room 3", the parts in the stages' order), framed on that room alone, with its own
  doorways. The map shows the room Link is in by the stage the game holds
  (`dComIfG_play_c::mCurStage`'s name, the read the place already rests on) and his room: the
  state's room is the game's own elsewhere, and in the Labyrinth part × 100 + room (`mapRoomId`).
- **The Great Sea** (any sector, TWW-44): the map opens on the whole sea, as the game's Sea
  Chart shows it: the 7 × 7 grid of 100,000-unit squares centred on the sea's origin
  (`dComIfGd_getMeshSceneList`), every sector's island drawn in its square from its own collision,
  each sector's name written over its island (the core's place names, MAP-31), and Link on it where the game has him, facing his way. The second
  layer is the sector's island, framed on its ground, with the exits to its houses and caves. The
  sea is one drawing every sector shares, so one asset, "Map: The Great Sea and its 49 sectors",
  builds the sea and every sector's map. While the sea loads (no sector yet) the map is the whole
  sea alone.
- **The whole sea's pins** (`tools/sea-pins.ts`, `tools/ships.ts`): every Treasure Chart's and
  Triforce Chart's sunken spots (each chart's own salvaged bit, from the `charts` group), the
  Great Fairies (each at her island's doorway into her fountain, `Fairy01` to `Fairy06`, and Two-Eye
  Reef's at its Big Octo; ticked as her checklist row is; Outset's has none, see Limitations), the
  Tingle Statues (at the doorway on their dungeon's island into the dungeon, or the place on the
  way in; ticked by the statue's chest bit), the
  Pieces of Heart on the islands, the submarines, Lookout Platforms and Big Octos, and every
  sunken-treasure salvage spot the disc places (each ticked by its sector's salvage bit, as on the
  island close-ups; most lie out past a close-up's frame, or in a square with no island), each kind
  under its own toggle: Treasure Chart spots, Triforce Chart spots, Sunken treasure (off by
  default), Great Fairies, Tingle Statues, Big Octos, Submarines and Lookout Platforms (off by
  default). A ship is a submarine when its kind's
  own collision on the disc (`IkadaH.arc`, the kind `d_a_obj_ikada.cpp` picks by its params) carries
  the exit the game takes into the submarines (0x3B, `dStage_changeSceneExitId`).

**Shaded by height** (TWW-57 to TWW-60, `tools/heights.ts`): every map but the whole sea hands the
app its ground's own triangles with their heights, and the app shades it by height relative to
Link: ground at his height is always the same mid grey, higher ground lighter, lower ground darker,
until 3,000 units (about a dungeon floor) away. A dungeon's floor is shaded in its own band. Ground
that runs over other ground has a line along its edges; water and lava keep their colours. An app or
device that can't shade draws the flat ground as before. It's the map's Outline view: a place whose
textured map is built opens on Drawn. A creature waiting in the ceiling or flying is pinned on
the ground under it.

**Textured maps** (Build in the cog builds them beside the vector maps: a "Textured map" per
place, and in the Savage Labyrinth one a room, as its rooms' images together pass what one asset
may write): each layer of a stage, dungeon floor or sector's island also gets a top-down render
and a 3D mesh with its texture atlas, as OoT's and MM's maps have, so the map shows the rooms as
the game draws them and tilts and turns. They're drawn from each room's background models
(`daBg_c`'s `model`, `model1` and `model2`, `.bmd` before `.bdl`; `model3`'s light shafts left
out): J3D models (`plugin/gamecube/j3d.ts`, `j3d-material.ts`) with their textures decoded from
the GPU's formats (`bti.ts`: I4, I8, IA4, IA8, RGB565, RGB5A3, RGBA8, C4, C8, C14X2,
CMPR). A room's models stand where the stage's MULT entry places them (a sea sector's island
about the sector's middle, some dungeon rooms turned). Each surface is coloured by its material's
TEV stages (`tev.ts`) with the room's light palette loaded (stage.dzs's EnvR, Colo and Pale, as
the game picks them for clear weather at midday): the texture is baked through the stages at
full light, and each corner keeps the share of that light its own colour lets through. The
render keeps the vector map's frame (the layer's transform and height band), so pins and Link
land on it as on the vector map, and it's cut to the ground the layer draws: a surface more than
a step over the ground (a ceiling, a canopy, the floor above) is left out, a dungeon floor shows
only its ground and a few pixels past it, and ground no model draws takes the vector map's floor
colour. The mesh leaves out faces turned down (ceilings) and what's outside the floor's band.

Ground is what the game itself stands Link on: collision facing up at least half way
(`cBgW_CheckBGround`), less voids, falls that restart the room (ground code 4) and surfaces Link
passes through; on the sea, less the ground at or under the sea's surface (the sea's own plane,
the shallows and the seabed). Link is the map's pin, facing his way, read from his actor (his
position, heading and room): on the sea, the whole sea and his sector's island while he's in its room.

**Pins from the disc** (`tools/actors.ts`, `tools/pins.ts`): each room's actor lists (`room.dzr`'s
ACTR, TRES and SCOB and their story layers, and the chests a stage's own `stage.dzs` places in
it) give a pin for every chest, a plain "Chest" unless it holds a Piece of Heart or a Heart
Container ("Piece of Heart Chest"), so a pin gives away no dungeon's item, the Pieces of Heart and Heart Containers lying on the ground or buried, the sea's sunken treasure
(a salvage spot, and each of the spots a Treasure or Triforce Chart may send Link to: the game
picks one), and each enemy and character where it spawns. They sit under Chests, Pieces of Heart,
Treasure Chart spots, Triforce Chart spots and Sunken treasure (all three off by default), Big Octos, Enemies
(off by default) and Characters. A pin falling off its map's
canvas is left out (a sector's ships far out at sea, or sunken treasure past an island's
close-up: the whole sea's layer still shows both), and in a dungeon a pin goes on the floor
its height is in. The names of enemies and characters are ours (`actors.ts`), keyed by the
game's process ids and object names; nothing of the game's text is used.

**Live enemies and characters** (`live-actors.ts`): every actor the game has loaded is on one
list (`g_fopAcTg_Queue`), each with its process id, position, heading and room; those
`actors.ts` names show as tokens on the map, enemies apart from characters, moving as the game
moves them.

**Enemies' health** (`enemy-health.ts`, TWW-64 and TWW-65): each enemy's own `health` out of its
`max_health`, the pair the game's own meter draws once Link wears the Hero's Charm; here it needs
no charm. The six dungeon bosses are marked as bosses on the save's own word that the fight is on, which the
game's boss meter goes by too (the opening scene played, not beaten yet, or a rematch in Ganon's
Tower); unlike that meter, the mark stays through cutscenes and menus. Puppet Ganon's three shapes
are marked one by one, each from its first hurt until it's beaten.

**Their pictures** (`tools/token.ts`, `tools/token-models.ts`, TWW-31 and TWW-32): Build in the
cog draws each named creature, live or pinned, as a small picture of its own model, as OoT's map
does: the model from its archive on the player's disc (the one the actor's own code loads), in
the pose it holds at rest (arms out), lit as the game lights an actor at noon on the open sea
(the palette's actor colours through the model's toon materials, with no point light: the stage a
lamp adds is the material's last, cut whatever its file says, as the game writes that mark as it
loads a model), its corners shaded as the curve they are, seen from
a little above and to one side and framed to its bounds, a tall figure from the shoulders up.
33 creatures have one, among them the Bokoblin, Moblin, Keese, ReDead, the Armos and Armos
Knight, Jalhalla, the Moblin Statue, Valoo, the Warship, the Servants of the Tower,
Aryll, Tetra, Tingle, Grandma, Beedle, the King of Hyrule, Zunari, Jabun and Orca. 42 more,
whose own model the decomp's code doesn't name or doesn't read alone, are drawn from their
Nintendo Gallery figurine, the game's own model of them, whole and posed in one file, drawn as
that figurine's checklist picture is (mabelguide-gamecube#10): among them the Koroks (Olivio's),
the Rito (Quill's), Komali, Medli, Makar, Princess Zelda, Ganondorf, the Floormaster, Stalfos,
ChuChu, Big Octo, Morth, Darknut, Poe, Peahat, Kalle Demos, Gohdan, the Helmaroc King, Molgera and
"Zephos or Cyclos" (their figurine stands the two together). A figurine shows its subject as the
gallery does, sometimes several of a kind (the ChuChus' colours, a band of Poes). 18 keep the
plain marker (Limitations).

## Vitals, Inventory, Missions & Reference

Read live: hearts (as the HUD draws them: whole containers, and the hearts left in quarters),
rupees (the HUD's counter), arrows (while the bow is in its slot), bombs (while the bombs are in
theirs) and the magic meter (the magic left of a meter of 0, 16 or 32). Read from the save, as
the pause menus of the shared saves showed them (Verification): the item grid, the equipment (one
sword and one shield, the best held, as Quest Status draws them; the bracelets and the charms),
the six songs, the three pearls and the Triforce shards. The wallet's, the
quiver's and the bomb bag's sizes are read from the save too, checked on screen (Verification). The place is one of the stages and the Great Sea's 49 sectors (named for
their islands), the Great Sea while the sea loads, or Menus at the title and the file select.
The AI is told the place, the hearts, the rupees and the arrows, and the Triforce shards once
their hunt has begun (both temples done, or a shard held: TWW-48).

**Spoilers** (TWW-49, the core's spoiler level per game, sdk 0.6.0): what the story hasn't set
yet waits for its moment, read from the save. Ref's pearls wait for the sail (Din's) or the
pearl before; its songs for the baton, the Ballad for the bow, the Command Melody for all three
pearls and the temples' songs for the Master Sword; its Triforce Charts for the shards' hunt.
The Master Sword's quest waits for all three pearls, the Triforce's for the hunt and the Light
Arrows' for all eight shards; their section headings name places. The walkthrough holds back a
chapter or step ahead that would name one of these, and a boss's step until its dungeon's item is
held. The Triforce, Songs and Pearls grids and the Triforce Shards, Songs, Pearls, Triforce Charts
and Deciphered counters are one "?" at nought until then; the Treasure and Triforce Charts held are
counted apart, so no total drawn before the hunt counts the Triforce Charts. A figurine or a map pin naming a boss or a
twist (Princess Zelda, the King of Hyrule, Ganondorf, Laruto, Fado) waits for the meeting
(`guide/conditions.ts`, `MET`). On the map a chest says what it holds once opened, and a sunken
treasure once it's brought up: its pin is a plain "Sunken treasure" (a chart's spot is "Treasure
Chart 12's treasure"), naming only a Piece of Heart or Heart Container, which sits under Pieces of
Heart as a chest's does. A sea
sector's name and pins, a Great Fairy's and Tingle Statue's pin, and every pin of a place's own
map wait for the player to have been there (each pin's `area`). Each gate's three levels are in
`spoilers.test.ts`, and the pack test holds `spoilerProblems` empty.

- **Missions** (`guide/missions.ts`): Main Quests (the three Goddess Pearls; the Master Sword,
  Tower of the Gods first; both temples, Earth and Wind; the Triforce of Courage; Ganon's
  Tower's Light Arrows) and Side Quests (Fire and Ice Arrows, Song of Passing, freeing Tingle,
  Lenzo's colour Picto Box, the Magic Armor, the Hero's Charm), each with the items it takes as
  steps. Each main quest has Show on map, for the first of the walkthrough's steps it covers still to
  do (TWW-71). Each side quest has it for the person or the door its next part needs, and none where the save shows
  there is nowhere to go yet (`guide/side-spots.ts`, TWW-81). A quest is done by what the save holds: an item, a song, a pearl, the shard count, or the
  Master Sword's power for the temples, read from the save since the pause-menu reads shipped
  (TWW-22). The pearls', the Master Sword's and the temples' quests list their dungeon's boss as
  a step, ticked from the save's own mark of it (TWW-36).
- **Walkthrough** (top of Missions, `guide/walkthrough.ts`): seventeen chapters from Outset Island
  to Ganondorf, in our own words. A step ticks from an item, a song, a pearl, a count, or the event
  the game saves as a scene plays (`STORY_EVENTS`, TWW-68); where a scene may be past without its
  mark, what comes only after it ticks the step too, so Next never points back (`story-order.test.ts`,
  TWW-69). The shards' hunt is a step a chart, one for Tingle, and a step a shard (TWW-72). What a step
  can't be done without is in its needs or comes from a step before it: Greatfish Isle before the pirates, the
  Cabana Deed before the oasis, Tingle freed before he reads the charts (TWW-82). A step is one place: the
  castle's way out, its chamber with Tetra and its basement's fight are steps of their own (TWW-85). Each
  dungeon boss (Gohma, Kalle Demos, Gohdan, the Helmaroc King, Jalhalla, Molgera) ticks from the
  bit the game sets in its dungeon's save table as the boss dies, read from the dungeon's own copy
  while Link is in it (TWW-36). Puppet Ganon and Ganondorf leave no such mark: they tick from the
  scenes their defeat leads to.
- **Next on the Map** (`guide/step-spots.ts`, `tools/step-pins.ts`, TWW-70): each step names what
  marks its spot on the disc (a doorway into a stage, a person or object, a chest, a chart's spots),
  and Build in the cog finds it and puts a pin there, drawn only while the step is Next. The whole
  Great Sea marks the step too, at the island for one inside somewhere. A boss is marked in its own room, and
  the door to it on the dungeon's map. A spot the disc hasn't falls
  back to the middle of the island.
- **Item guide** (`guide/item-guide.ts`): tapping an Items or Equipment slot shows what the item
  does and where to find it. An upgraded item counts as held through its upgrade (the bow with
  Fire and Ice or Light Arrows, the Deluxe Picto Box, the Master Sword or Mirror Shield). Here
  and in Ref an entry's where, what it takes and what it gives sit on their own Where, Needs and
  Reward lines, a reward earned by a count in tiers, count first (TWW-47).
- **Ref is the Manual** (`guide/pages.ts`, TWW-74): nine pages with Ocarina of Time's names, in its order. Story,
  Characters, Controls, Songs, Items, Quest status, Enemies, The way on and Secrets. Songs, Items and Quest status
  wait for the first thing they can name. **Items** (TWW-75) has only what's found, in the slots' own words.
  **The way on** (`guide/way-on.ts`, TWW-76) has a card for each kind of obstacle, and says which are open to Link; each
  is by the code of the actor it's about, named beside it. **Controls** has his moves (TWW-77), each by the
  function that does it (`guide/pages.test.ts`).
- **Songs and Quest status** (`guide/reference.ts`): the six songs, each with its beats (a direction
  on the C-Stick, or the centre) and its time (3/4, 4/4 or 6/4, set on the Control Stick), where
  it's learned and what it does; the three pearls with where each comes from and which Triangle
  Island takes it. Each song's beats and time are the game's own: `guide/reference.test.ts` holds
  them to the table the game judges a song by (Verification).
- **Secrets**: the Great Fairies, the Fairy Queen, the eight Triforce Charts, the Savage
  Labyrinth (its chart at floor 30 and Piece of Heart at 50 as tiers), Joy Pendants (the Cabana
  Deed at 20, the Hero's Charm at 40) and the Nintendo Gallery.
- **The manual's text** (`guide/manual.ts` and `guide/manual-text.ts`): Backstory
  (the island custom and the legend behind it, as bare facts in our own words), The Story So Far in twelve parts, Characters and How to Play. Each part opens from what the save proves: the shield (the bird has taken Aryll), the sail, each pearl, Gohdan's and the
  Helmaroc King's boss bits, the Master Sword, each temple's song, the sword fully woken, all
  eight shards. Who Tetra and the King of Red Lions are, and the kingdom under the sea, are told
  only in the part past the Helmaroc King. A person is named once their part opens, those of Outset from the start; Tetra and her pirates, a boss, a
  twist's name and a sage's ghost keep the gate their figurine and pin have (`MET`). How to Play's
  item entries (the Telescope, Sail, Wind Waker, Grappling Hook and Deku Leaf) are ticked by the
  item and, below the Everything level, wait until it's held. `guide/manual.test.ts` walks a
  playthrough of decoded saves and holds every entry shown to naming nothing not yet met
  (TWW-51 to TWW-54). Puppet Ganon's and Ganondorf's cards wait for the Light Arrows. No part tells the ending.
- **Enemies** (the Manual, and each enemy's card on the Map; `guide/foes.ts`, TWW-78 to TWW-80): every enemy the Map
  names has a line or three on beating it. The app reads them from a file the build writes (`tools/foe-notes.ts`), so
  they show once Build in the cog has run again. The list is a grid of pictures (`guide/enemy-filters.ts`, TWW-66,
  TWW-67) with filters: Bosses, and the places the enemies are met in, on any visit: Outset, the open sea, the Forsaken
  Fortress, Forest Haven, the dungeons and Ganon's Tower (with the four bosses fought again there). A place is offered
  once the save shows Link has been there, and the list opens on the one he is in. An enemy is named once a place it is
  met in on the first visit is.
- **Nintendo Gallery** (the Inventory tab's Nintendo Gallery card, `figurines.ts`,
  `guide/figurines.ts`): a tap opens the checklist of the 134 figurines, each named for its
  subject and grouped by the gallery hall it stands in (TWW-33). A figurine reads made or not
  made from its save bit once a run has seen that bit set and clear on the gallery's own stands;
  until then it reads not tracked (TWW-34), and the card counts the made only once every bit is
  verified. Every figurine's row says where and when to photograph its subject, with a warning
  where it can be missed, and lists the items it takes (the Deluxe Picto Box first), each shown
  held or not (TWW-35).
- **Pieces of Heart** (the Link card's Pieces of Heart count, `heart-pieces.ts`,
  `guide/heart-pieces.ts`): a tap opens the checklist of all 44 pieces, as Ocarina of Time's does,
  grouped by island or place, each saying where it is and how to get it, with the items it takes
  shown held or not (TWW-37), and every one reads taken from the save. The 14 in a chest, on the
  ground or buried point at their map pin and read that pin's bit; the 14 sunken ones read their
  chart's salvaged bit, or their sea square's where no chart marks them (the gated disc test
  checks all 28 against the disc's own pins, and each submarine's chest by the room its deck
  leads into). The other 16 read what the giver leaves in the save (`events.ts`, TWW-55): an
  event bit, a letter from the postbox read, or the Moblin's Letter handed over.
- **Triforce Shards** (the Inventory tab's Triforce grid, `guide/triforce.ts`): tapping a shard
  says where its chart is, who deciphers it, where the shard is sunk, and the items the way takes,
  each shown held or not; the Triforce checklist names each shard for where it lies and says the
  same (TWW-38). It opens from a chart's row in Charts to decipher and in Charts deciphered, for a count of its own would repeat the grid (TWW-23).
- **Charts** (the Inventory tab's Charts card, `charts.ts`, `guide/charts.ts`): three counts,
  each opening its checklist: the 49 charts held (41 Treasure Charts and 8 Triforce Charts, by
  the game's own numbers), the Triforce Charts deciphered, and the Treasure Charts' chests
  salvaged. Each row says where the chart is, the square its chest lies in and what it holds,
  with the items it takes shown held or not (TWW-40). Each reads from its own bit of the save's
  chart record (`dSv_player_map_c`: held, salvaged, deciphered); which bit is which chart comes
  from the disc's chart table, pinned by the gated disc test. Read from the save since runs
  cb5-ql1 and cb5-ql3 matched the Sea Chart's list chart by chart (Verification).
- **Tingle Statues** (the Tingle Statues card, `tingle-statues.ts`, `guide/tingle-statues.ts`):
  the five statues, one a dungeon, each with where it is, what raising its chest takes and the
  chest's map pin, read taken from that chest's opened bit (chest 15 of the dungeon's table,
  checked against each dungeon's stage on the disc, TWW-41). The game keeps no statue bit of its
  own: the chest is the record.
- **Great Fairies** (the Great Fairies card, `great-fairies.ts`, `guide/great-fairies.ts`): the
  seven fairies by island, each with how to reach her and what she gives, each read from the
  event she sets in the save as she leaves (TWW-42, TWW-55), so either of a pair ticks alone; her
  pin on the sea ticks with her row.
- **The bags** (the Inventory tab's Spoils Bag, Bait Bag and Delivery Bag grids, `bags.ts`,
  `guide/bags.ts`): every kind each bag holds, with its count (a spoil's own count, the bait in
  all its slots, a pear or a delivery a slot), the game's own picture, and a tap for what it's
  for and where it comes from (TWW-43), with what a count of it earns in tiers (TWW-47), read from the save since runs cb3-ql1 and cb3-ql3
  matched each bag's screen (Verification).
- **Figurine pictures** (`figurine-models.ts`, `tools/assets.ts`, TWW-39): Build in the cog
  (an asset a gallery hall) draws each figurine from its own model in the gallery's archives on the player's disc (the one
  `d_a_obj_figure.cpp` stands it as), as the map's creature pictures are drawn; its checklist row
  shows the picture in colour once it reads made, greyed otherwise. Sue-Belle, Sturgeon and
  Makar, whose pot or staff stands over their heads, are framed whole, not from the shoulders up.
  131 of the 134 have one (Limitations).
- **Ref pictures** (`ref-pictures.ts`, `tools/still.ts`, TWW-62, TWW-63): Build in the cog draws every
  character and enemy in Ref (19 and 15) from their figurine's model, large and smooth, turned and
  cut to show who it is: the face at the Great Deku Tree's foot, Makar without his staff, the
  puppet at the end of Puppet Ganon's strings, the King of Red Lions as the boat alone. Link is the one
  aboard that boat, in a second model the figurine's archive holds, without the boat and the sea.
  Each shows only once its entry's name does. Two assets, after every map.
- **AI**: chips for where next, a nudge in a dungeon, the island passed at sea, low hearts, no
  magic, the next pearl, raising the tower and the next shard (`guide/chips.ts`); a chip whose
  state isn't tracked stays hidden. Curated three-tier hints for the main quest's places
  (`registry/games/wind-waker/hints.json`), each held back once the save shows it done, and all
  held back while the inventory isn't tracked.

### Feature checks

| Feature | Where | State |
|---|---|---|
| Hearts | the Vitals strip, Link's counters | read live |
| Arrows | the Vitals strip, Link's counters (with the bow) | read live |
| Bombs | Link's counters (with the bombs) | read live |
| Where Link is | the location, all tabs | read live |
| The place's map | the Map tab, after Build in the cog | built from the disc |
| Link on the map | the Map tab: his pin, turned the way he faces | read live |
| The whole Great Sea | the Map tab on the open sea: the "Great Sea" layer first (every island, his pin on it), the island's own layer second; toggles Treasure Chart spots, Triforce Chart spots, Great Fairies, Tingle Statues, Big Octos, Submarines, Lookout Platforms | built from the disc; pins tick from the save |
| Wind | Link's counters: "Wind blows", one of eight ways, or "No wind" | read live, untested (Caveats) |
| Magic | Link's counters: the magic left of the meter | read live |
| Rupees | Link's counters, with the wallet's size beside them | read live; the wallet's size from the save |
| Wallet, quiver and bomb bag sizes | Link's counters (beside the rupees, arrows and bombs); the Inventory tab's wallet, quiver and bomb bag slots, at the stage held | read from the save |
| Items, equipment, songs, pearls, shards | the Inventory tab's grids; the top row's counts | read from the save (the pause menus) |
| The pause menu's layout | the Inventory tab: Items in the item screen's order, six to a row (44 px touch areas on a phone), the Triforce shards four to a row, each bottle showing its content, an upgrade one slot at the stage held; Quest Status's grids | from the pack |
| Item pictures | every slot, and the hearts', arrows' and bombs' counters, after Build in the cog | built from the disc |
| Side quests' Show on map | Missions, a side quest: Show on map, after Build in the cog | written; the spots untested on a disc's maps |
| Missions and walkthrough | the Missions tab | written; ticked from the save; the scenes' ticks untested in play (Caveats) |
| Next on the Map | the Map tab, after Build in the cog; Show on map on Next and on each main quest | found on the disc as the maps build; untested on the real disc (Caveats) |
| Bosses beaten | the Missions tab: the walkthrough's "Defeat Gohma" … "Defeat Molgera" steps, and the dungeon steps ("Clear Dragon Roost Cavern") in Din's Pearl, Farore's Pearl, The Master Sword and The Earth and Wind Temples | read from the save; Puppet Ganon and Ganondorf from the scenes after them, untested in play |
| Item guide | tap a slot in the Inventory tab's Items or Equipment grid | written |
| Songs and pearls | the Manual tab: Songs (each with its beats) and Quest status | written |
| Secrets | the Manual tab: Secrets | written |
| The manual: story, characters, controls, enemies | the Manual tab: Story, Characters, Controls and Enemies | written; each part opened from the save |
| What Link has found, and what each obstacle takes | the Manual tab: Items and The way on | written; opened from the save |
| Ref pictures | the Manual tab: Characters and Enemies, after Build in the cog: a picture beside each name, large once the entry is opened | built from the disc; 33 seen of 34: the Wizzrobe's is new |
| How to beat each enemy | the enemy's card on the Map, and the Manual tab: Enemies, after Build in the cog | written; untested beside a live one |
| Nintendo Gallery figurines | the Inventory tab: tap the Nintendo Gallery card for the checklist, by hall, each row with where to take it and the items it needs | listed and written; 134 of 134 read made or not from the save, and the card counts the made |
| Figurine pictures | the Nintendo Gallery checklist's rows, after Build in the cog: each figurine's picture, greyed until it's made; Carlov's on the card | built from the disc; 131 of 134 |
| Chests opened | the Map tab: each chest's pin greyed once it's open, a Piece of Heart in a chest too ("Hide completed markers" hides them) | read from the save |
| Pieces of Heart checklist | the Inventory tab: tap Pieces of Heart in the Link card; rows by island, each with where and the items it needs | written; all 44 read taken from the save, the 16 rewards (games, trades, letters) untested on screen |
| Triforce Shards' guide | the Inventory tab: tap a shard in the Triforce grid, or the Triforce checklist (each row with the shard's picture, as in the grid) | written; each shard read from the save |
| Charts | the Inventory tab: the Charts card's Charts, Deciphered and Salvaged counts, each a checklist | written; read from the save |
| Tingle Statues | the Inventory tab: the Tingle Statues card's checklist, a row a dungeon; its Reward line, Tingle Island's payment | written; read from the save (each statue's chest); the payment untested (Caveats) |
| Great Fairies | the Inventory tab: the Great Fairies card's checklist, a row an island | written; each read from her own event in the save, untested on screen |
| Bags | the Inventory tab: the Spoils Bag, Bait Bag and Delivery Bag grids, a count on each slot | written; read from the save |
| Pieces of Heart on the ground | the Map tab: each one's pin greyed once Link has taken it | read from the save |
| AI chips | the Chat tab: in a dungeon, at sea, with low hearts or no magic | read live |

## Caveats

What ships with a known gap, in a line or two each. [Limitations](#limitations) has the detail.

- **Figurine pictures:** three figurines (Puppet Ganon, the Queen of Fairies, Link & the King of
  Red Lions) show no picture, and 18 kinds of creature keep the plain map marker. Accepted as is.
- **Steps ticked by a scene (untested in play):** the girl in the woods, leaving the first fortress,
  the pirates' password, each pearl set, the two songs played to a sage, the castle left, reached again with
  Tetra and its basement won, the barrier cut, the old
  bosses beaten again, Puppet Ganon and Ganondorf tick from events read off the game's code, and no
  run has watched one tick. All but the last two tick from the next thing won as well.
- **What the game takes away (untested in play):** it empties the bow's slot for the last fight and
  hands back old items, songs, pearls and shards for each old boss's rematch. The guide goes by the
  game's own record of every item ever got, the pearls set, the charts salvaged and the barrier
  cut, read off the game's code. No run has stood in one of those fights.
- **Next's spots on the Map (untested in play):** every step's pin is found on the real disc
  (`tools/disc.test.ts`, run 2026-12-30: run it again after a change to them), and no run has followed them.
  The Ghost Ship has none: the moon picks its island, from the save's day and hour, which the pack doesn't
  read. Its step says how the game's own sea chart shows it. The four spots of each shard are all marked, as the game picks one a file.
- **Tingle Island's payment (untested):** the amounts on the Tingle Statues' Reward line haven't
  been seen paid on screen.
- **Rewards ticked by the save's events (untested):** the 16 Pieces of Heart someone gives you (a
  game won, a trade, a letter) and the seven Great Fairies tick from what the game writes in the
  save as they give it. They add up right in shared saves (Orca's, the withered trees', the
  Goron merchant's and Eastern Fairy Island's only in the Japanese version's), but none has been
  watched ticking in play.
- **Enemies' health bars (untested in play):** the numbers were read from the running game for
  whole enemies ([Verification](#verification)), but no run has watched a bar fall as one is hit,
  nor a boss's bar. Eleven enemies' actors aren't decompiled (Boko Baba, Bubble, Gyorg, Magtail,
  Miniblin, Mothula, Octorok, Peahat, Poe, Rat and Wizzrobe): their bars rest on the game's own meter reading
  the same pair for every enemy.
- **The wind (untested):** the way it blows is read from the same value the game turns its own
  minimap arrow by, but hasn't been compared with that arrow on screen yet. There is no arrow on
  Mabel's Map: that needs the core.
- **Forest water in a bottle (untested):** its slot was only seen as the game turned it to plain
  water, never named on the item screen. It should read held until its time runs out.
- **Two map pins, position approximate:** on the whole sea, Outset Island's Great Fairy
  sits at the Fairy Woods' entrance (her fountain is beyond it), and the Tower of the Gods' Tingle
  Statue on the tower itself. Each pin's text says so.
- **An island's shading doesn't follow Link yet.** The map opens on the whole sea, so an island is a
  floor the player picks, and the app shades a picked floor by that floor's own middle height.
  Houses, caves and dungeons follow him. It needs the core.

## Limitations

- **Not tracked:** which charts' shards are the ones Tingle has read, one by one: the step for Tingle
  ticks with all eight. The Earth and Wind Temples' mission reads the Master Sword's power from the `collect` flag
  set (byte 0 of the collect bytes, bits 2 and 3), streamed with the `equipment` group.
- **Not tracked:** a Heart
  Container on the ground in a boss's room and a field item with no bit or one in a room's zone
  have no bit that outlasts the room, so their pins carry no opened state. Nor does one saved
  past the save's one field-item word (bits 32 to 63, which the game reads from the rooms'
  first-visit bits): no run has seen one follow an item taken.
- **Not tracked:** a sunken-treasure spot no chart marks saved under no bit (31) or past its
  sector's word keeps no opened state.
- **Not shown:** an On screen page in the Manual, with the display's parts numbered on a picture: the layout is on
  the disc, and nothing draws it yet.
- **Not shown:** a picture for three figurines (TWW-39), whose model alone didn't read as the
  figurine on the PC (2026-12-15, 12-16): Puppet Ganon (only its strings: framed from the
  shoulders up they fill the square, and framed whole the puppet is a speck under them), the Queen
  of Fairies (pale: its colour comes from an animation) and Link & the King of Red Lions (Link is a
  second model posed by an animation, so the stand alone is the boat without him). Each figurine
  is drawn in its model's rest pose, without a colour animation; Mila's and Maggie's fathers as
  they stand before their fortunes turn (the game swaps in a second model after). Ref draws the boat
  and the puppet, cut to them (TWW-62); the checklist's rows don't yet. A figurine not
  yet tracked (TWW-34) keeps its picture greyed, as the app greys every row it can't read made.
- **Not shown:** a picture for 18 creatures (TWW-32, mabelguide-gamecube#10; `TWW_TOKENS_NOT_DRAWN`
  in `tools/token-models.ts`), whose own model can't be read off the decomp's code or doesn't
  read alone, and who have no figurine that does: the Blade Traps, the Rat Hole, Molgera's larvae
  and the Beamos have no figurine; "Mesa or Abe", "Joel or Zill", "Willi or Obli", "Jin, Jan or
  Jun-Roberto", the Pirates, the townsfolk and the auction's bidders stand for several people with
  no figurine of them together; and the figurines of the Deku Tree (a thin trunk under a crown, a
  stick at 32 px), the Wizzrobe and the Magtail (dark smudges at 32 px), the Octorok (two small
  Octoroks apart), Gohma (its plates scattered), Phantom Ganon (a dark shape) and Puppet Ganon
  (its strings) didn't read as the creature on the PC (2026-12-16). The own-model pictures hold
  the rest pose (arms out), not a stance, and take no colour animation; a figurine's picture
  shows the figurine's pose, and for a label of one kind, one of its kind (Olivio for the
  Koroks, Quill for the Rito).
- **Not shown:** another pose than the figurine's in a Ref picture (TWW-62): Tetra winks,
  and Princess Zelda, Fado and Grandma have their eyes shut. Phantom Ganon is flat purple, the one
  colour his model's file gives his body. The pirates' picture is Gonzo's.
- **Not shown:** a picture on Link's Rupees card: the game's rupee (`get_rupy`) is a grey shape
  it tints by the rupee's colour as it draws it, so there's no picture to build as is. Nor on four
  Secrets in Ref (the Great Fairies, the Triforce Charts, the Savage Labyrinth and the Nintendo
  Gallery): none of them is about one item (the Fairy Queen shows the Fire and Ice Arrows, Joy
  Pendants the pendant), and they name no other picture yet. The Nintendo Gallery card and
  checklist show Carlov's figurine, the sculptor's: the gallery has no picture of its own.
- **Not shown:** in the enemy filters, the caves, the submarines and Hyrule, where
  the sources don't say well enough who waits. In Ganon's Tower, in a dungeon's boss and miniboss rooms,
  inside the Forsaken Fortress (and on the first visit to it), in Outset's woods and inside the
  Great Deku Tree, or out at sea, the list opens on All: the app takes one place for a choice, and the game has
  several there.
- **Not shown:** a map for the pirate ship's ride (a cutscene's stage, no ground);
  a sea sector's own floors (only the Forsaken Fortress's sector has any); the
  special charts (Tingle's, the Ghost Ship's, the island charts);
  cutscenes and the pause menu read as play; a picture for the rupees (the game's is a grey shape
  it tints as it draws it) and of its own for the starting wallet, quiver and bomb bag (the game has none: they borrow the bow's, the bombs' and the Big Wallet's dimmed, mabelguide-gamecube#3); a picture of its own for each Master Sword stage, each song,
  and forest water (the game draws the Master Sword with its first picture, every song with the
  Wind Waker's baton, and water and forest water with one picture in two files).
- **Not shown:** the Queen of Fairies on the Great Fairies checklist (she gives no upgrade; she
  stays in Secrets). A bag's grid counts a kind, not a slot (the menu's order of slots isn't
  shown).

- **Not shown:** a health bar for Ganondorf (his actor isn't decompiled, and the game keeps him out of
  its own meter), for either of Gohdan's hands (the bar is the head's, which only bombs hurt), for
  a Big Octo (its health is in its eyes, actors of their own), and for anything the game gives no
  health, such as Beamos.
- **Can be wrong:** in the four boss rematches in Ganon's Tower the game lends Link the items he
  had at each first fight (`dComIfGs_setPlayerRecollectionData`), so the Items grid and the quests
  that ask for an item show that older set until he leaves the room (read in the decomp, not seen).
- **Can be wrong:** two of the whole sea's pins (TWW-46) stand, position approximate,
  where the way in starts, not at the place. Outset Island's Great Fairy: her fountain is entered
  from the Fairy Woods, a stage of its own whose frame isn't the sea's, so her pin is at Outset's
  doorway into the Woods. The Tower of the Gods' Tingle Statue: the tower is entered by its own
  actor (`X_tower`), not a doorway, so its pin is at that actor's spawn. Each pin's text says its
  position is approximate; `disc.test.ts` holds that these two, and only they, say so. The
  island close-up of a sector the live session sailed through but didn't land on hasn't had a live
  position on its ground yet (the sea grid is checked; the island frames are TWW-09's).
- **Can be wrong:** facts written from fewer than three guides, worth checking on screen: where
  the Tingle Statues of the Forbidden Woods, the Tower of the Gods, the Earth Temple and the Wind
  Temple stand; Treasure Charts 5, 8 and 34; the Golden Feathers', the Complimentary ID's and
  the Fill-Up Coupon's details.
- **Can be wrong:** hearts count heart pieces only once they make a container, as the HUD does; a
  stage change reads as loading until Link's actor stands in the new stage's room; which shard,
  pearl and song is which rests on the decomp's bit order, since the shared saves' menus held none
  or all of them (TWW-22 ships them on the all-and-none pair); a bow with the Light Arrows lists the
  Fire and Ice ones too, since it fires them, even in a save that skipped the Fairy Queen; a stage without floors in its data
  draws its heights as one map (Link's House's loft over its ground floor); Link jumping above
  his room's only floor keeps that floor, where the game's own map would go by his height; with
  no position yet the map opens on the top floor. The Savage Labyrinth's layers rest on the
  disc's own stage list and the stage read seen elsewhere: no run has reached the Labyrinth, so
  no screen there has been matched to its layer; with no position yet its map opens on the first
  part's first room. Between two of its parts the load is read as other stage changes are (play
  once Link's actor stands in the new stage's room); no run has watched that switch.
- **Can be wrong:** a creature the story adds or takes away (a story layer) is pinned at every
  spawn the disc lists for its room, whichever layer the save is on; the live tokens show only
  what the game has loaded. The pack doesn't read which layer the room loaded: no read of it is
  proved against the decomp and seen on screen yet (`memory-offsets.md`), so no pin carries a
  `storyLayer`; the twist's characters wait for their meeting instead (TWW-49). A pin on the
  open sea that the sea's own file places (room 0) has no sector, so no `area`. Characters the game draws with one process for several people (the
  townsfolk, the auction's bidders, the Killer Bees) share one name, as do the Rito and the
  Koroks. Bosses that are several actors show only their main one.
- **Can be wrong:** a few bars don't say how near the end is, as the game counts it. A Darknut's armour is on
  the same count as the Darknut: when blows to it empty the bar, the armour comes off and the bar
  goes back to two thirds. An Armos Knight's never falls (a swallowed bomb ends it at once), nor
  does Phantom Ganon's in Ganon's Tower, where one blow while he is stunned ends a round and only a
  Light Arrow the last.
- **Can be wrong:** the walkthrough and the guide follow the GameCube game, not the HD remake
  (its Triforce Charts and Swift Sail differ).
- **Can be wrong:** the textured maps follow the TEV through its colour and alpha stages, without its swap
  tables, indirect stages, texture matrices or clamp bits (every stage's result is clamped), and a material's other textures are sampled where
  its main one is, so a surface whose textures scroll or scale apart shows them aligned. Lava
  and water are drawn still, and every room is lit as at midday in clear weather, with no lights
  placed in a room (torches) and no time of day. This is deliberate (mabelguide-gamecube#11): the
  map is for finding things, and midday shows the ground and pins best. Each hour drawn would be
  another full build under the asset time limit, plus a clock read the decoder doesn't make yet.
  Moving textures would make the map redraw every frame on the phone, where now it draws only when
  something changes. Ocarina of Time's and Majora's Mask's maps are drawn still at one light too.
  Actors draw nothing: doors, chests, trees and bushes
  stay as the bare models leave them. Outset's hilltop forest is a stage of its own, the Fairy
  Woods (`A_mori`), with its own textured map: the sea's stage holds neither a model nor ground
  for it (its island model and its collision both stop at the cliff's rim, the sector's actors
  there are a few big trees on the rim, and its distant model, `LOD44`, has the same hole), so Outset's map leaves the
  hilltop empty, as its vector map does. The Fairy Woods' own frame isn't the sea's (its models
  stand about another origin), and no file gives the move from one to the other, so its picture
  isn't laid into Outset's (mabelguide-gamecube#12). The mesh keeps a room's walls and roofs that
  face up, so tilted it can hide a room's floor behind them, as OoT's does. A room the game lights from past
  the stage's palette lists and past the stage file's end (Bird's Peak Rock Cave's rooms 3 to 6)
  draws no model: the game reads its light from past the end of the stage archive it loaded
  (stage.dzs is that archive's last file, and `JKRMemArchive` holds the archive alone), from
  whatever the heap holds there, so what it's lit with isn't on the disc. Its ground takes the
  vector map's floor colour, and a note in the cog names the rooms (mabelguide-gamecube#12); the
  cave's rooms 0 to 2, lit from the file, are drawn textured. A place all of whose rooms were
  lit so would list no textured map, and keep its vector map. The gated disc test holds that
  Bird's Peak Rock Cave is the only such place, so a wrong read of the light chunks can't drop
  others quietly. A sector whose island an actor draws, with no model in its room (the Tower of the Gods'),
  lists no textured map and keeps its vector map.
- **Can be wrong:** a chest ticks from its save bit (Verification, 2026-12-15), seen on the
  game's own screen through one chest, not every pin. A chest kept in the sea's second table
  (function types 7 and 8, the decomp's `checkOpen`) was never seen, so such a pin may read
  unopened when it's open.
- **Not supported:** Dolphin's compressed disc images (RVZ, GCZ, WIA) for the maps; the Japanese and European discs, the Korean revision, the HD remake.

## Verification

- **Shared saves on the gaming PC (2026-12-14, `GZLE01.00`), `verification: shared_save`.** No
  TAS movie and no `verify/*.json` route exists for the build; the runs are shared saves loaded
  on the headless RetroArch profile's own memory card (`gs-game save-import`, never the player's
  card) and followed by the boot recipes in `verify/` (timed presses from power-on to the save,
  written before each run, screens read after). The wrapper attached to each run by the pinned
  build; the image sha1 it hashed on the PC (`baef7b91…`, its image-hash cache) is the pin's.
  Runs ww6 to ww11 ran an evidence build of this source with every group on and `heartsMax` as
  `maxLife / 4`; ww12 and ww13 the v0.1.0 decoder; ww14 to ww22 the v0.2.0 decoder before its
  equipment fix (the sword and shield read in ww14 is what led to it), each with every group on
  (only `TWW_TRACKED` swapped); the shipped equipment choice (`TWW-05`) is held by unit tests
  only, no run has drawn Quest Status through it. Each state was read from a scratch daemon's WebSocket as the
  screenshots were taken. The saves stay in the scratchpad, never committed (each `.gci` holds
  three Quest Logs, QL1 to QL3):
  - `gcsaves-usa.gci` (gc-saves.com, `the_legend_of_zelda_the_wind_waker_usa.gci`, sha1
    `d46efe2e519c4f10cd0085615b1b46a0b31f9b07`).
  - From github.com/CryZe/WindWakerSaves at `e8b4aa6e`, `Any%/NTSC`:
    `01-Outset-AfterMSS-Windfall.gci` (sha1 `a4567d51f42d45053e96a764fbf6f746080ab189`),
    `02-GFCS-PasswordSkip-SwimToFH.gci` (`a0d8b4aef74cb6421bb2cc89556aa49eea069715`),
    `03-DTCS-SwimtoFF2-Helmaroc.gci` (`138d499c9321c0fd432f9311c6e010a1bb2180d8`) and
    `05-PotLidBurn-MorthHover-Ganondorf.gci` (`df967e666fe2a42d2ef9c0f4589f0bf811f455ad`).
- v0.1.0's runs (the gaming PC's `~/.local/share/mabel-dev/runs/headless/20261214-*-3629939604`):
  - **ww6** (`191340`), gcsaves Quest Log 1, `wind-waker-load-1.steps`: the file select shows 16
    hearts, the whole Triforce and three pearls; loaded, the HUD shows 16 hearts, 820 rupees in
    four digits and a doubled magic meter about half full. No state log was kept for this run
    (screens only), so it counts as evidence for nothing.
  - **ww7** (`191625`), Quest Log 2, `wind-waker-load-2.steps`: 9 hearts, 200 rupees in three
    digits, the bow on Y with 25. State as logged: hearts 9 of `heartsMax` 9.5 (38 quarters: 9 containers and 2 pieces; the
    shipped decode floors it to the 9 the HUD draws, pinned by a unit test),
    rupees 200 of 200, magic 22/32, arrows 25. The phase went `loading`, `title` (8 s in, the
    title's stage), `menu` at the Start press, `loading`, `in_stage`.
  - **ww8** (`191917`), `02-GFCS…` Quest Log 1, `wind-waker-load-1.steps`: 3 hearts, 004 rupees, no magic meter, Windfall
    Island on the mini-map. State: `windfall-island` (the sea's room 11), hearts 3/3, rupees 4,
    magic 0/0, and arrows 60 of 60 with no bow in the save (the screen shows no count; the save
    is a speedrun's, edited). Arrows are read only while the bow is in its slot since.
  - **ww9** (`192139`), `05-PotLidBurn…` Quest Log 1, `wind-waker-bomb.steps`: 3 hearts, 032
    rupees, bombs on X with 28, the bow on Y with 39; one press of X held a bomb up (27) and it
    went off in Link's hands: the HUD's third heart lost a quarter. State: bombs 28 then 27,
    hearts 3 then 2.75, arrows 39.
  - **ww10** (`192352`), the same save, `wind-waker-leaf-bow.steps`: Y held and let go fired an
    arrow, the count on Y going 39 to 38; the state's arrows went 39 to 38 with it. Z only took
    the Deku Leaf out (no gust, magic unchanged).
  - **ww11** (`192553`), the same save, `wind-waker-gust.steps`: a second Z didn't swing the
    leaf either; magic stayed 8.
  - **ww12** (`194204`), `02-GFCS…`, `wind-waker-load-1.steps`, v0.1.0's decoder: hearts 3 of
    3, no arrows (no bow), `windfall-island`. The load read `outset-island` for a moment first
    (the sea stage named while its room was still the title's, 44); a loading sea now reads only
    as `the-great-sea`, pinned by a unit test.
  - **ww13** (`194340`), `05-PotLidBurn…`, `wind-waker-leaf-bow.steps`, v0.1.0's decoder:
    hearts 3 of 3, arrows 39 then 38 as the bow fired.
- v0.2.0's runs (2026-12-14, the same folder; the pause menu is Start, then R for Quest Status):
  - **ww14** (`204753`), gcsaves QL1, `wind-waker-menus-1.steps`: Items shows the telescope,
    sail, Wind Waker, grappling hook, Tingle Tuner, Deluxe Picto Box, Iron Boots, Magic Armor,
    two blue potions and two fairies, the three bags, the boomerang, the bow (98), the hookshot,
    the Deku Leaf, bombs (58) and the Skull Hammer; Quest Status shows six songs, the whole
    Triforce, three pearls, the Master Sword, the Mirror Shield, the bracelets and both charms.
    The state: the same items, `bombs` 58, `arrows` 98, `triforceShards` 8, `pearls` 3, `songs`
    6, the HUD's 16 hearts, 820 rupees and magic 17 of 32 (half of the doubled bar). It listed
    the Hero's Sword and Shield beside the Master Sword and Mirror Shield, which the screen
    doesn't: the equipment now lists the best of each (`TWW-05`).
  - **ww15** (`205119`), `03-DTCS…` QL2, `wind-waker-menus-2.steps`, Forest Haven: Items shows
    the sail, the Wind Waker, the Deku Leaf and bombs (27); Quest Status only the Hero's Sword,
    no songs, shards or pearls; the state matched. X held a bomb up and it went off: the count
    went 27 to 26 on X and in the state, and the third heart lost a quarter (3 to 2.75). Z took
    the leaf out; Z again didn't swing it (magic stayed 16).
  - **ww16** (`205327`), `01-Outset…` QL3, `wind-waker-look-3.steps`, Windfall: Items shows only
    the Wind Waker, Quest Status only the Hero's Sword; 60 rupees on the HUD; the state matched.
  - **ww17** (`205522`), gcsaves QL2, `wind-waker-walk-2.steps`: Items as ww14 less the Magic
    Armor, the bait bag and three of the bottles (a fairy left), the bow at 25 and bombs at 60; Quest Status
    as ww14 less the Hero's Charm. Then 8 s of the stick up took Link from the Phantom Ganon room
    through its far doorway: the state went `in_stage` → `loading` → `in_stage` at
    `ganons-tower-stairs-to-puppet-ganon`, the screen a lit stairway between pots.
  - **ww18** (`205726`), `05-PotLidBurn…` QL3, `wind-waker-menus-3.steps`: Items shows the sail,
    the Wind Waker, the bow (37), the hookshot, the Deku Leaf and bombs (27); Quest Status the
    Master Sword and Mirror Shield only; the state matched.
  - **ww19** (`210013`), `03-DTCS…` QL2, `wind-waker-glide-2.steps`: a 0.6 s Z didn't swing the
    leaf either, and the stick walked Link into the sea rather than off a ledge: magic stayed 16.
  - **ww20** to **ww22** (`210203`, `210434`, `210658`), gcsaves QL1, `wind-waker-pots-1/2/3`:
    the walk into the stairway again (the same place change, a second save), then the sword at a
    pot. ww22 broke it, but nothing came out to pick up: rupees stayed 820.
- Shipped from these: the phase and the place (every logged run; the game moved them itself from
  the title through the file select into play, and in ww17 and ww20 to ww22 from one stage to the
  next), **hearts** (ww7, ww8, ww9, ww12 to ww18; changes in ww9 and ww15), **arrows** (ww7, ww9,
  ww10, ww13, ww14, ww17, ww18; the change in ww10 and ww13) and **bombs** (ww9, ww14, ww15,
  ww17, ww18; changes in ww9 and ww15, two saves). The item, equipment, song and quest grids
  matched Items and Quest Status in ww14 to ww18 (four saves, five Quest Logs at different
  progress), but they change only at a pickup none of these saves sits beside, so no run showed
  one change and they stayed untracked until the maintainer's decision below.
- **The grids, on the pause menus alone (2026-12-15, `items`, `equipment`, `songs`, `quest`
  shipped):** the maintainer decided that what a pause menu draws ships when it matches the menus
  of two shared saves, each bit seen set in one and clear in another, with no change in a run
  (`memory-offsets.md`, GameCube); they check it against an end-game save. Taking the gcsaves file
  (ww14, ww17, ww28) and the CryZe saves (`03-DTCS…` ww15, `01-Outset…` ww16, `05-PotLidBurn…`
  ww18) as the saves:
  - Held in gcsaves and not in `01-Outset…` (Items: the Wind Waker alone): the telescope, sail,
    grappling hook, spoils bag, boomerang, Deku Leaf, Tingle Tuner, Deluxe Picto Box, Iron Boots,
    Magic Armor, bait bag, bow, bombs, the four bottle slots, delivery bag, hookshot and Skull
    Hammer; in the bottles, blue potions and fairies (ww14) and an empty bottle (ww28).
  - Quest Status: the Master Sword and Mirror Shield (gcsaves, `05-PotLidBurn…`) against the
    Hero's Sword and no shield (`03-DTCS…`, `01-Outset…`); the bracelets, the Pirate's Charm and
    the Hero's Charm (gcsaves QL1) against none (`03-DTCS…`); the six songs, three pearls and eight
    shards (gcsaves) against none (the CryZe saves). Each song, pearl and shard bit was seen set
    and clear, but all together: which is which still rests on the decomp's bit order. The
    sword and shield were matched by reading the saves' bytes by hand; the decoder's best-of pick
    has not been run on those saves' bytes (its rows are hand-made tests).
  - The Picto Box ships: the decoder lists it whenever its slot holds either camera, as the menu
    draws one there, and that slot was seen full (gcsaves) and empty (`01-Outset…`).
  - Never seen both ways then, so left off the inventory (`unseen`) until 2026-12-23 ("Every
    item slot", below): the Wind Waker, the arrows, and seven of the bottles' contents.
  - The Hero's Shield ships (2026-12-15): it was left off while every save's menu drew the
    Mirror Shield or none. **col-shieldA2, col-shieldB2** (`20261215-145843`, `…-150042`, recipe
    `verify/wind-waker-menus-1.steps`): copies of `gcsaves-usa.gci` (sha1
    `d46efe2e519c4f10cd0085615b1b46a0b31f9b07`) with only Quest Log 1's collect byte 1 edited
    (`item_func_shield` sets bit 0, the Mirror Shield bit 1; on the card at the Quest Log's
    `+0xB3`, the packed parts before `dSv_player_collect_c` summing `0xB2` by a sizeof probe,
    file bytes `0x20FB` and `0x40FB`, the sums at `0x27B2`-`0x27B7`, `0x403C`-`0x403F` and the
    second copy's) by the scratch editor above: `0x01` (sha1 after
    `30a9917c38fd3b5a19032fb465ff1d402ea67f5c`) and `0x00`
    (`47e0395c0663beb370e1aa47edabcef43e6f50a2`). Quest Status drew the Hero's Shield in its
    equipment column in the first and an empty slot in the second; an evidence build with
    `unseen` on listed `heros-shield` in the first and no shield in the second. The bit's other
    value is the shared save's own (`0x03`, both shields, the Mirror Shield drawn: run ww14).
  - Held by `source.test.ts` (`TWW-22`) and `inventory.test.ts` (their slots drawn held or not).
- **The ground shaded by height (2026-12-24, `GZLE01.00`, TWW-57).** The state logs of earlier runs
  on the gaming PC against the maps built from the disc (`tools/height-live.test.ts`, gated on
  `TWW_DISC` and `TWW_STATE_LOGS`): on several islands, the gallery, boss rooms and two dungeons'
  floors, Link's live height is the drawn ground's under him to within 5 units, from 1,600 below
  the sea's level to 9,800 above it. Looked at in the app at phone and iPad size on those maps,
  with made-up positions; not yet played on the PC.
- **The header's logo (2026-12-17, TWW-50):** on the gaming PC, `tools/disc.test.ts` with
  `TWW_DISC` set passed (the logo wider than tall, its edges clear, "Zelda" red over the top
  third and "the Wind Waker" gold over the bottom), and failed with the subtitle's drawing taken
  out; the icons asset built in the QuickJS asset sandbox from the disc with the logo among its
  outputs. The picture was laid beside a headless screenshot of the title screen
  (`gs-game headless`, no input): the subtitle sits under "Zelda", its "the" over the Z's foot,
  as there. The disc, the screenshot and the logo stayed on the PC and in the dev machine's
  scratch folder.
- **Icons (2026-12-15, TWW-24):** on the gaming PC, `mabel extract-assets wind-waker` with
  this plugin's build built `Icons: Items and Quest Status` (55 pictures, the rupee's then among them) beside the 158 maps,
  none failing; `tools/disc.test.ts` there passed, and failed with the sail's texture swapped for
  the telescope's (two ids, one picture). A contact sheet of the 55 was read: each the pause menu's
  picture for its id. Their mean luminance over opaque pixels, 0.36, stands 5.2:1 off the slots'
  background (`disc.test.ts` pins it; the build skill's 3:1 floor). After the review (CMPR's
  middle colours blended 5:3 as the hardware does, I4 and I8 taking their intensity as alpha, the
  rupee's tinted shape dropped) the disc test passed again there, each pearl its goddess's colour,
  and a second contact sheet of the 54 was read.
- What the place rests on: play showed Windfall's sector (room 11), Forest Haven's (41), the
  stage `GanonM`, named Ganon's Tower's Phantom Ganon room (its screen a warp pad before a
  doorway), and the stairway beyond it. The stage table is wwrando's; a stage it lacks makes the
  read throw rather than guess.
- The probe (2026-12-14): `addresses.test.ts` against zeldaret/tww `ebb9a6cc` with clang 18 passed;
  with `life` changed to `0x3` in `addresses.ts` it failed (`life: expected 2 to be 3`).
- **Maps (2026-12-14):** on the gaming PC, `mabel extract-assets wind-waker` with this
  plugin's build built every map it listed from the maintainer's disc image, none failing, and
  `tools/disc.test.ts` passed there with `TWW_DISC` set (the build id; Outset's and Windfall's
  islands each well inside its sector, with exits; every listed map built, one the core takes,
  each exit named for a place the pack knows). With the sea rule taken out, its Outset and Windfall test
  failed. The renders of Outset, Windfall, Dragon Roost Cavern and Link's House were looked at
  after the sea and fall rules went in: before them each island map was its sector's whole square
  and the cavern sat in a ring of its depths. The disc and what's built from it stayed on the PC
  (the renders were viewed on the dev machine, then deleted).
- **Link's position (2026-12-14, `position` shipped):** two runs on the gaming PC with a scratch
  daemon serving the maps built above and an evidence build tracking `position`, the state read
  from its WebSocket as each screen was taken, and Link's read position put on the built map for
  each screen:
  - **ww24** (`20261214-221623`), gcsaves QL2, `wind-waker-walk-tower-2.steps`, Ganon's Tower's
    Phantom Ganon room: loaded, the pin stood on the room's centre, where the screen showed Link
    on the warp pad the game had put him on; a walk ahead moved it up the page, the way he faced;
    a curving walk left turned it to face the room's lower doorway, as the screen's camera did;
    and 8 s of the stick put it in the doorway to the side room, the screen showing Link at that
    door. Each walk's direction on the map matched the heading read at its end.
  - **ww26** (`20261214-222240`), `01-Outset…` QL3, `wind-waker-walk-windfall-3.steps`, Windfall
    Island: the walk left took Link into the shallows of the island's west shore, and the pin stood
    on the map's west shore beside the drawn water, where the game's own mini-map put its marker;
    the walks ahead and back moved it the way the heading read. (ww25, the same recipe, never got
    past the title: the emulator drew no screen, the run gave up.)
- **Magic (2026-12-14, `magic` shipped):** one run on the gaming PC with the scratch daemon and an
  evidence build tracking every group, the state read from its WebSocket as each screen was taken:
  - **ww28** (`20261214-232950`), gcsaves QL1, `wind-waker-potion-1.steps`, Ganon's Tower's
    Phantom Ganon room: loaded, the HUD showed 0820 rupees, a doubled magic bar half full and a
    blue potion on Y; the state read magic 17 of 32 (the screen matches the bar's fill; the exact
    17 is the RAM dump's byte below). The pause menu's first bottle was set to Y
    and Link drank it: the screen showed the bar full and an empty bottle on Y, and Items the first
    bottle empty beside a blue potion and two fairies. The state went to magic 32 of 32 at
    23:31:28.8 and listed an empty bottle 0.8 s later. RAM dumps taken before and after with
    `mabel drive ram` (kept on the PC) hold the meter's two bytes `20 11` then `20 20` and the
    first bottle's item `53` then `50`, the decomp's blue potion and empty bottle.
  - With ww8 (`02-GFCS…` QL1: no meter on the HUD, the state 0 of 0) and ww14 (gcsaves QL1: the
    doubled bar half full, the state 17 of 32), that is the GameCube row: three snapshots from two
    saves, one a change the game made (ww28's drink). ww7, ww15 and ww17 logged magic too, but
    their entries don't record the bar on screen, so they aren't counted.
  - Rupees were tried the same night and not lifted: ww29 and ww31 (`01-Outset…`, aiming for the
    green rupee by the house on the hill) walked Link off the bridge he loads on, ww27 loaded a
    Japanese save the headless card couldn't take (no evidence), and ww32 to ww34 (`02-GFCS…`
    QL3, `wind-waker-pot-windfall-2.steps`, aiming for the pot up Windfall's south dock) never
    reached it. The recipe's comments keep the corrections
    made between runs.
- **Rupees (2026-12-15, `rupees` shipped; the wallet's size moved to `capacities`):** runs on the
  gaming PC with the scratch daemon and an evidence build of v0.5.0's source tracking every group,
  `02-GFCS…` QL3 (Windfall's south dock at night, 004 on the HUD, the state 4), the state read
  from its WebSocket as each screen was taken. The pot where the dock's ground meets the town was
  reached by steering with the camera (`verify/wind-waker-pot-windfall-3.steps`; the presses were
  sent by a scratch driver over the same network pad, the stick a little off the recipe's
  diagonals in ww42, and C-stick turns the recipe names `Right Stick Left`):
  - The run folders are `~/.cache/mabel-dev/ww/runs17/ww35` to `…/ww43` on the PC (screens and
    RAM dumps), each run's state log beside them (`watch-ww35.jsonl` …). The wrapper's launch log
    names `GZLE01.00` for each run, and the image-hash cache's sha1 for the image is the pin's
    (`baef7b91…`). ww35 (calibration) found the shoulder button the scratch driver pressed
    wasn't the GameCube's L (the core's map puts that on the RetroPad's L2), and a sideways push
    curving after the camera; ww36 died at its first step (no state); ww37 (ww33's presses with a
    wider second turn) ran into the sea; ww38 and ww39 measured the C-stick's turn.
  - ww40 ran down the dock and across the ground, stopping against a wall short of the pot; ww41
    stopped with the pot beside Link, where a slash missed it.
  - **ww42**: the same legs, then up and left into the pot, a slash and a
    spin attack. The pot broke, a green rupee came out, and the HUD's counter went 004 to 005 (a
    second green rupee lay by Link's feet in the last screen); the state's rupees went 4 to 5 at
    04:06:08.9. RAM dumps before and after (`mabel drive ram`, kept on the PC) hold `mRupee`
    (`0x803C4C0C`) as `00 04` then `00 05`.
  - **ww43**: the recipe as committed, its diagonals pushed as written (the scratch driver
    sending the recipe's own steps). The legs ran a few degrees off ww42's, the turn into the pot
    still found it, and the spin broke it: three green rupees on the screen, the HUD 004 to 007, the state 4
    to 5 to 7 (04:12:00.8 and 04:12:01.0, as Link walked over them), the RAM dumps `00 04` then
    `00 07`.
  - ww44 (`~/.local/share/mabel-dev/runs/headless/20261215-042713-3629939604`): the same
    file through `gs-game recipe` itself, after the core learned its C-stick and diagonals, missed
    the pot (004 stayed): the recipe still wants tuning under gs-game's own timing.
  - With the counters matched before (the state logs and the HUD: ww7 200, ww8 4, ww9 32, ww16 60,
    ww14 and ww28 820, five saves; ww9's and ww28's logs hold 32 and 820, which their entries above
    don't quote), that is the GameCube row for the rupees: a change the game made (ww42, again in
    ww43), across saves. The wallet's size never changed in a run, and the HUD shows it only as three digits or
    four, so `walletCapacity` stays untracked (the Untracked table). Every logged run kept the rupees
    within the wallet (ww7's 200 of 200, the 820s in the biggest wallet); since 2026-12-17 the
    read shows them as the game holds them, past the wallet too (a hacked save's, `TWW-04`), and
    a wallet byte past the game's three sizes leaves out the capacity alone.
- **The stage read, for the Savage Labyrinth's map (2026-12-15, `TWW-14`):** the place has always
  come from `mCurStage`'s name (`0x803C9D3C`, `dComIfG_play_c` at `0x803C5EA8` + `0x3E94`); the
  Labyrinth's map is the first use that needs the name itself, since its three stages share one
  place. Two runs on the gaming PC with a scratch daemon (the installed 0.6.0 plugin, whose stage
  read is this one), its state logged from the WebSocket and a RAM dump (`mabel drive ram`)
  taken as each place first read in play (by the state, not by a press). Both runs launched the
  same shortcut's image, whose sha1 in the image-hash cache is the pin's (`baef7b91…`); the
  wrapper's launch log names `GZLE01.00` for ww47 (it keeps only the last launch, so ww46's entry
  is gone). Run folders
  `~/.cache/mabel-dev/ww-lab/ww46`, `…/ww47` (dumps, state logs), screens in
  `~/.local/share/mabel-dev/runs/headless/20261215-043842-3629939604` and `…-044033-…`:
  - **ww46**, gcsaves QL2, `verify/wind-waker-stage-2.steps`: loaded, the screen showed Link on
    the Phantom Ganon room's warp pad (200 rupees, the bow on Y with 25), the state
    `ganons-tower-phantom-ganon`, the dump's stage name `GanonM`; 8 s of the stick up took him
    through the doorway ahead (the state `in_stage` → `loading` → `in_stage`), the screen a lit
    stairway between pots, the state `ganons-tower-stairs-to-puppet-ganon`, the dump `GanonL`: a
    stage change the game made.
  - **ww47**, `01-Outset…` QL3, `verify/wind-waker-stage-3.steps`: loaded, Windfall's west shore
    with the island on the mini-map (060 rupees), the state `windfall-island`, the dump `sea`,
    `mCurStage`'s room and `mStayNo` both 11.
  - ww45 (the same recipe as ww46) logged the same state change, but its dumps failed (the watcher
    looked for the emulator by the wrong process name), so it counts for nothing.
  - That is the GameCube row for the stage name: three snapshots, two saves, one change the game
    made. No run reached the Labyrinth: its layers rest on this read and on the disc's own stage
    list: `tools/disc.test.ts` passed on the PC with `TWW_DISC` set (2026-12-15; each of the three
    stages has rooms on the map, a layer a room, each room numbered as the state reports it; every
    listed map built).
- **Enemies' health (2026-12-25, `TWW-64`):** `max_health` at `+0x284`, `health` at `+0x285` and the
  parameters at `+0xB0` of each actor (the probe passed with `TWW_DECOMP` and `TWW_CLANG` set). The
  RAM dumps the runs below took on the gaming PC on 2026-12-15 were read again at those places: the
  tower's four Bokoblins (pins-7) hold 5 of 5 and 7 of 7, the two amounts `d_a_bk.cpp` gives; at
  sea (pins-3), Peahats, Boko Babas and Octoroks hold 1 of 1; Gohdan's three actors (the boss runs) carry
  parts 0, 1 and 2 in their parameters; and an actor still being made holds 0 of 0. In each of the
  six "clear" boss dumps the stage's own table read the opening scene played and the boss not beaten.
- **The live enemies and characters (2026-12-15, `TWW-27`):** the actor queue
  (`g_fopAcTg_Queue`, `0x80372028`; each actor's tag at `+0xC4`, its process id at `+0x4`, its
  name at `+0x8`, position `+0x1F8`, room `+0x20A` and heading `+0x20C`; the probe passed with
  `TWW_DECOMP` and `TWW_CLANG` set, 2026-12-15) read by an evidence build of this source with
  every group on, its state logged from a scratch daemon's WebSocket, a RAM dump taken after each
  recipe's last shot (`mabel drive ram`, by the emulator's PID), walked again offline by
  `readActorQueue` (every node's tag naming its actor, the count matching the queue's). Recipes
  `verify/wind-waker-actors-*.steps`, written before each run; the wrapper attached by the pinned
  build. On the gaming PC: screens in `~/.local/share/mabel-dev/runs/headless/`, state logs
  (`watch-pins-N.jsonl`) and dumps (`ram-pins-N.bin`) in `~/.cache/mabel-dev/ww-pins/`:
  - **pins-6**, `04-BarrierSkip-TrialSkip-PuppetGanon.gci` (CryZe/WindWakerSaves `e8b4aa6e`,
    `Any%/NTSC`, sha1 `201969d3d5202da205ebb8fb7d9039d0f671a918`) QL1,
    `wind-waker-actors-hyrule-1.steps`, screens `20261215-091115-3629939604`: Hyrule Castle's
    hall, Tetra just behind Link in `16-turn-2` and `22-turn-4`; the state logged at each shot has
    one character, Tetra, a step or two from him, and her position follows each step he takes (a
    change the game made). No enemy read, none on screen.
  - **pins-7**, `03-DTCS-SwimtoFF2-Helmaroc.gci` QL3, `wind-waker-actors-helmaroc-1.steps`,
    screens `20261215-091513-3629939604`: the Forsaken Fortress's flooded tower, the Helmaroc
    King's head in the water beside Link in `19-turn-1`; the state logged at that shot has the
    Helmaroc King at Link's water level near him (the token is the actor's own position, its
    body, not the head's tip), and between shots it closes on Link and draws back (a change the
    game made). Bokoblins read on the ledges far above, off screen.
  - What no screen matched: the kinds and names of every creature but Tetra and the Helmaroc King
    come from `actors.ts`, checked against the decomp by `actors.test.ts` (with `TWW_DECOMP` set,
    passed 2026-12-15), not from a screen; and no screen was checked for a creature's heading
    (the field is the one Link's own heading reads, backed by TWW-09's runs). Runs whose lists
    had nothing near enough on screen to match: pins-3 (`03-…` QL1, Forest Haven's sector in the
    rain), pins-5 (`01-…` QL1, Outset) and pins-8 (`01-…` QL3, Windfall by day), each list moving
    as the creatures walk. pins-2 and pins-4 (`02-…` QL3, Windfall at night) read no characters,
    then townsfolk once the table named their process (the pins-4 dump showed it missing).
- **Chests, field items and sunken treasure on the gaming PC (2026-12-15, `GZLE01.00`, disc
  sha1 `baef7b91023a42336cb1e16677a205986fe54e34`, `TWW-26`; `chests` and `fieldItems` shipped,
  `salvage` not).** The bits: each save table's `dSv_memBit_c` (`0x24` long) at
  `g_dComIfG_gameInfo + 0x380`, the sea's salvage words at `+0x5C0`, the stage Link is in kept
  apart at `+0x778`, its table at `+0x79C` (the probe passed with `TWW_DECOMP` and `TWW_CLANG`
  set, 2026-12-15). No shared save loads beside a chest a blind recipe can reach, so the shared
  save `gcsaves-usa.gci` (above, sha1 `d46efe2e519c4f10cd0085615b1b46a0b31f9b07`) was edited
  two ways, as the figurines' was (the lead's brief, 2026-12-15). The tool is a scratch script
  (`edit-bits.mjs`, kept in the scratchpad, never committed): it checks the original's checksums,
  then in both card copies rewrites Quest Log 1's return place (its packed bytes at `+0x30`, file
  bytes `0x2078`-`0x2081`), the bits named (stage tables at `+0x374`, the sea's at `+0x5B4`:
  `dSv_info_c::memory_to_card` packs them `0xC` before RAM's) and every sum it covers (file
  bytes `0x27B2`-`0x27B7` and `0x403C`-`0x403F`, and the same in the second copy). The spawn
  points and the things in view were found from the player's own disc (the room's actor lists),
  on the PC. An evidence build with every group on logged the state from a scratch daemon's
  WebSocket; recipes `verify/wind-waker-look-1.steps` (load, look ahead, turn the camera round, a
  step on) and `verify/wind-waker-open-1.steps`, written before the runs, followed blind; screens
  in `~/.local/share/mabel-dev/runs/headless/20261215-14*-3629939604`, state logs in
  `~/.cache/mabel-dev/ww-col/` on the PC:
  - **Chests: col-chest2A, col-chest2B, col-open1** (`20261215-142311`, `…-142511`,
    `…-142730`), the Dragon Roost Island Secret Cave's chest straight ahead of spawn point 6
    (save table 13, chest 0, the pin `chest_13_0`). chest2A (sha1 after
    `2cbb07c695f6ad539a44de2ea822b9921bc40bcd`) moved only the return
    place: the bit is the player's own, set in play, and the chest stood open, lid up, the
    state's `tbox` bit 1. chest2B (`d47802d642fd65db7b365f424c9db0ae8374421c`) cleared it too
    (file bytes `0x2593` and `0x4593`): the chest stood shut, the bit 0. col-open1 loaded
    chest2B: Link ran to the chest and opened it, a Purple Rupee came out (the pin's name), the
    rupees went 820 to 870, and the bit went 0 to 1 as he opened it, a change the game made.
    (col-chestA and col-chestB, Tower of the Gods' room 1, showed no chest clearly: a Red Bubble
    burned over the dais; they count for nothing.)
  - **Field items: col-itemA, col-itemB, take-1** (`…-142920`, `…-143120`; sha1s
    after `a602c3d0f342fd6f2920ff7c7485c0f44842f3fc`, `b1b7c6c34bd6c6d982bf47d3555d66088ce4bace`),
    the Forsaken Fortress's courtyard from spawn point 15: two red rupees saved under save table
    2's bits 0 and 1, each lying there with its bit clear and gone with it set, the state's
    `fieldItems` bits matching. Both values were written by the edit, so nothing yet shows the
    bits follow play: col-playA and col-playB (`…-144339`, `…-144539`), the Chu Jelly Juice
    Shop with a rupee the player had taken (table 11, bit 27, set in their save), read the bit 1
    then 0 but the camera, close behind Link, never showed the rupee's spot. **take-1**
    (`20261215-154507`, recipe `verify/wind-waker-take-1.steps`, state log in
    `~/.cache/mabel-dev/ww-gc6/take-1/` on the PC) loaded `gcsaves-usa.gci` with only Quest
    Log 1's return place moved to the same spawn point (sha1 after
    `6fc58eaf40e37e34f2c4f8a3e2cb4b143c0cd3f3`; 24 bytes changed, the return place and the sums),
    so both rupees' bits were the player's own, clear: both red rupees lay in the courtyard,
    Link ran straight on and then left across the first one's spot, it was gone, the rupees went
    820 to 840 and table 2's bit 0 went 0 to 1, a change the game made, while the other rupee
    (bit 1) still lay there with its bit clear.
  - **Sunken treasure, seen but not shipped: col-salvA, col-salvB, salvage-1** (`…-143359`, `…-143600`;
    `69d2e5893dfbf45ea29ecdb180c562c4ab910ee7`, `b2bda3f4aadf1c5ffa06d990c2153c9e8f3d7f7a`),
    Two-Eye Reef from spawn point 0 at midnight (the night lights show only then): with sector
    46's bit 7 clear a salvage light shone a third of the way right of ahead, where the disc
    places that spot; with it set, none. Again both values came from the edit. salvage-1
    (`20261215-154647`, `verify/wind-waker-salvage-1.steps`; save sha1 after
    `5cc46b0eb247e48e9e9ccba25f8ee9437065f6ab`: Quest Log 1's return place moved to Cyclops
    Reef's ship start, its clock to night and the grappling hook onto Y, 36 bytes changed) set
    out to turn the boat, paddle to a night light and salvage it, but two seconds into the turn
    something knocked Link out of the boat (a quarter heart lost) and he swam until the game put
    him back at the start: no spot was salvaged, and no run has yet.
  - **Sunken treasure, the player's own salvaged spots (2026-12-16, mabelguide-gamecube#5; not
    shipped).** Quest Log 1 of `gcsaves-usa.gci` has salvaged spots of its own. Runs salv-s37own
    and salv-s37clr (spawn 0 by the island) and salv-s22own and salv-s22clr
    (`verify/wind-waker-look-2.steps`, midnight; save sha1s after `bbc6f067`, `a2a15d7e`,
    `cf26f533`, `d7da189d`: the return place and the clock moved, and in each `clr` copy the
    sector's salvage byte cleared) logged the byte as edited (251 and 3 in sector 37, 160 and 32
    in sector 22). But the island's rock hid sector 37's lights in both runs, and sector 22 showed
    one light behind the rock in both (its unsalvaged spots). Runs salv-s37own100 and
    salv-s37clr100 (`20261216-1010*`, `…-1011*`; `fed2e417`, `283261d1`: the ship start, room 37
    point 100) put Link in the water and in a Gyorg's way before the camera turned, and no light
    was in frame in either. So no frame yet shows the player's own salvaged spot dark beside its
    cleared copy lit. A chart's spots (the Triforce and Treasure Charts' sunken treasure) don't
    use this byte: their pins take the chart's own salvaged bit (`chartSalvagedBy`, the `charts`
    group's), so they ship with that group.
  - **The Sea Chart and the bags on two shared saves, a first try (2026-12-16, mabelguide-gamecube#6, #9; not
    shipped).** Runs cb2-ql1 (`20261216-101341`, save `cf26f533`, Quest Log 1 at sea) and cb2-ql3
    (`20261216-101553`, `3c963f19`, Quest Log 3 returned to the sea), recipe
    `wind-waker-charts-bags-2` (scratch; corrected as `verify/wind-waker-charts-bags-3.steps`). On
    both, the Sea Chart's corner counts matched the state: charts held 25 and 1 (the `charts`
    count), treasure brought up 14 and 0 (the `chartsSalvaged` set's 14 bits: the six Treasure
    Charts the `chartTreasure` count lists and the eight Triforce Charts). Two totals can't show a
    bit given to the wrong chart, and the chart list wasn't reached (R did nothing; the screen
    names Y for it). The bags' runs showed only their notes: A on a bag shows its note, which
    says Y, Z or X opens it. The item screen shows the arrows and bombs held, not the quiver's or
    the bag's size, and no menu showed the wallet's.
  - **The bags opened, shipped (2026-12-16, TWW-43, mabelguide-gamecube#6).** Runs cb3-ql1
    (`20261216-102316`, save `cf26f533`) and cb3-ql3 (`20261216-102609`, `3c963f19`), recipe
    `verify/wind-waker-charts-bags-3.steps` (Y on each bag), on the build with every group on.
    Quest Log 1's Spoils Bag showed Blue Chu Jelly 8, Knight's Crest 6, Skull Necklace 19, Boko
    Baba Seed 3, Red Chu Jelly 6, Golden Feather 1, Joy Pendant 11 and Green Chu Jelly 5; its
    Bait Bag a Hyoi Pear and five bait slots of 1, 3, 3, 3 and 3 (13 bait); its Delivery Bag the
    Sea Flower, the Cabana Deed and the Sickle Moon Flag: kind for kind and count for count what
    the state held. Quest Log 3's Spoils Bag showed Joy Pendant 4, Red Chu Jelly 4, Skull
    Necklace 6, Boko Baba Seed 6, Green Chu Jelly 4 and Knight's Crest 16, as the state held,
    and none of the Blue Chu Jelly or Golden Feather Quest Log 1 held. Quest Log 3 has no Bait
    Bag (the state held none), so its cursor moves fell short and its Delivery Bag wasn't opened;
    the state held no delivery there.
  - **The Sea Chart's list, shipped (2026-12-16, TWW-40, mabelguide-gamecube#9).** Runs cb5-ql1
    (`20261216-103558`, save `cf26f533`) and cb5-ql3 (`20261216-103834`, `3c963f19`), recipe
    `verify/wind-waker-charts-bags-3.steps`: the Sea Chart, Y for its list, R to focus the chart
    panel, then a stick press right a chart with a shot each. Quest Log 1's list paged through
    Triforce Charts 1 to 8, each ticked (its treasure up); Treasure Charts 3, 8, 9, 10, 15, 18,
    22, 24, 27, 28, 29, 30, 31, 33, 37, 38 and 39, of them 8, 15, 28, 29, 33 and 39 ticked; and
    Beedle's, the Ghost Ship's, Tingle's and the IN-credible Chart. The state's held bits named
    exactly those 25 Treasure and Triforce Charts (the four others on bits no checklist reads), its
    salvaged bits exactly the ticked ones. Quest Log 3's list held Treasure Chart 34, unticked,
    with Tingle's and Beedle's Charts, as the state held. The list marks no chart deciphered apart
    from its tick: Quest Log 1's deciphered byte was every Triforce Chart (all eight up, which a
    Triforce Chart needs deciphering for) and Quest Log 3's none (it held none); which bit is which
    Triforce Chart comes from the source (`isTriforce`), not from a screen. Earlier attempts:
    cb3 (Stick Down in the list didn't page), cb4 (R focused the panel; nothing paged).
  - The GameCube row asks for presses only to load a save; col-open1 also walked Link three
    seconds and pressed A to open the chest, and take-1 ran him to the rupee, because that is the
    change the game makes. The lead's brief (2026-12-15) allows exactly that: presses to load a
    save and to make the change being verified (walk to and take a ground item, sail to and
    salvage a spot), nothing else.

- **Bosses beaten on the gaming PC (2026-12-15, `GZLE01.00`, disc sha1
  `baef7b91023a42336cb1e16677a205986fe54e34`, `TWW-36`; `bosses` shipped).** The bit: each save
  table's `dSv_memBit_c::mDungeonItem` (`+0x21`, probed; the probe passed with `TWW_DECOMP` and
  `TWW_CLANG` set, 2026-12-15), bit 3 (`STAGE_BOSS_ENEMY`), which each boss's actor sets in the
  stage's own copy as it dies (`d_a_btd`, `d_a_bmd`, `d_a_bst`, `d_a_bdk`, `d_a_bpw`, `d_a_bwd`).
  Each boss's table is the save table its boss room's stage file names (STAG, read from the
  player's disc on the PC): 3, 4, 5, 2, 6 and 7, d_save.h's `STAGE_DRC`, `STAGE_FW`, `STAGE_TOTG`,
  `STAGE_FF`, `STAGE_ET` and `STAGE_WT` (`save-flags.test.ts` checks the numbers against the
  decomp with `TWW_DECOMP` set). In the decomp only those six actors set the bit; the Forsaken
  Fortress's two visits share table 2, and the Helmaroc King's first visit, where he only carries
  Link off, sets nothing: CryZe's `03-DTCS-SwimtoFF2-Helmaroc.gci` (above), Quest Log 3, saved
  on the tower after the first visit, holds table 2's bit clear. Puppet Ganon and Ganondorf set
  no such bit: their steps tick from the scenes after them instead (Caveats). The save is the maintainer's own: Quest Log 1 of `GZLE01 gczelda` copied off their
  card (`MemoryCardA.USA.raw` read, never written; the file's sha1 as copied
  `672108e3df192d61245676d1fe817b1ea2bc6ec4`). It is `gcsaves-usa.gci` (above), which went on their
  card on 2026-12-15: its save data is byte for byte that file's, its bits set in its owner's play.
  The scratch editor (`edit-bits.mjs`, as for the chests, kept in the scratchpad) made two copies
  per boss, in both card copies with each sum fixed: **set** moved only Quest Log 1's return place
  into the boss's room (its plain spawn point, facing the arena: `M_DragB` 1, `kinBOSS` 1,
  `SirenB` 1, `M2tower` 30 at the tower's top, `M_DaiB` 1, `kazeB` 1; 20 to 28 bytes changed), so
  the bit is the save's own; **clear** also cleared that table's bit 3 (file bytes `0x2449`,
  `0x246D`, `0x2491`, `0x2425`, `0x24B5`, `0x24D9`, and the same `+0x2000` in the second copy).
  sha1s after, set then clear: Gohma `e5d9aa63…`, `050f4ef4…`; Kalle Demos `6a4aa32a…`,
  `c909b5ad…`; Gohdan `1f5d0eaa…`, `be0a8437…`; the Helmaroc King `815c5288…`, `60ac0477…`;
  Jalhalla `1088ab5a…`, `b653fe17…`; Molgera `60d5d7f5…`, `379ba2ae…`. Recipe
  `verify/wind-waker-boss-1.steps` (load, then only look: ahead, round in four steps, ahead
  again after 6 s and 14 s), written before the runs, followed blind, the same for all twelve;
  an evidence build with every group on, its state logged from a scratch daemon's WebSocket;
  screens in `~/.local/share/mabel-dev/runs/headless/20261215-1649*` to `…-171012-3629939604`,
  state logs in `~/.cache/mabel-dev/ww-boss/<boss>-set|clear/` on the PC:
  - **set** (`gohma-set` `164949`, `kalle-set` `165332`, `gohdan-set` `165714`,
    `helmaroc-set` `170057`, `jalhalla-set` `170439`, `molgera-set` `170821`): each room
    empty, its fight over: Dragon Roost Cavern's lava pit cooled dark with the warp's sparkle,
    the Forbidden Woods' arena bare, Gohdan's room with its blue warp pillar, the tower's top
    bare under the searchlights, the Earth and Wind Temples' arenas with the Triforce light on
    the floor. The state's `bosses` read `[252, 0]` in each, tables 2 to 7 beaten; in the boss
    room the stage's table came from its own copy (`mDan.mStageNo` naming it).
  - **clear** (`…-165141`, `…-165523`, `…-165905`, `…-170248`, `…-170630`, `…-171012`): each boss
    there and fighting: Gohma in the hot lava pit, Kalle Demos hanging over Link, Gohdan's eye
    hands firing at him, the Helmaroc King on the tower's top, Jalhalla's flames around him, and
    Molgera's sand pit, then Molgera rising from it. Each lost Link hearts. The state read only
    that table's bit clear: `[244, 0]`, `[236, 0]`, `[220, 0]`, `[248, 0]`, `[188, 0]`,
    `[124, 0]`.
  - No run beat a boss: no blind recipe can win a fight. The set side is the save's own value,
    set by the game in its owner's play, as the chests' was (the lead's brief, 2026-12-15).

- **The pins on the player's disc** (`TWW-25`): `tools/disc.test.ts` passed on the PC with
  `TWW_DISC` set (2026-12-15): every listed map built with its pins one per id on each layer,
  each under a toggle the pack declares, and every toggle with pins somewhere on the disc.
  Rerun on the PC on 2026-12-15 from a scratch copy of this source (deleted after) with the
  Pieces of Heart checklist (TWW-37): each of its ten pinned rows names a Piece of Heart pin
  read from the same bit, on a map of the row's own place, and the only Piece of Heart pins with
  no row are the submarines' two (one stage for every submarine, and nothing on the disc says
  which sea sector enters which room, so neither row names one; superseded on 2026-12-23: the
  ship's own params name the room). Each shard the disc sinks by its
  item number (five of the eight charts' spots are on the sea's maps: 1, 2, 4, 7 and 8) lies at
  the place its Triforce row is named for (TWW-38). Swapping two islands' chests, and then two
  shards' places, each failed it.
- **The songs' beats (2026-12-16, mabelguide-gamecube#13):** our sources disagreed on the Earth
  God's Lyric. The decomp settles it: the game judges a song by `JAIZelInst::mMelodyPattern`
  (each row the beats to the bar, then each beat as the C-Stick's arm, `mDoAud_ARM_*_e`, as
  `mDoAud_getTactDirection` reads it), and `setBeat` takes the time from the Control Stick's arm.
  Its Earth God's Lyric is down, down, centre, right, left, centre in 6/4, as the Ref shows.
  `guide/reference.test.ts` reads that table from zeldaret/tww with `TWW_DECOMP` set and checks
  all six songs' beats and times (passed 2026-12-16; with the Lyric's right and left swapped it
  failed). No screen was needed: the table is the code that decides whether a song was played.
- Unit tests: `source.test.ts` (the decoder on hand-made memory), `tools/*.test.ts` and
  `../gamecube/*.test.ts` (the disc, RARC, Yaz0, collision, exit and map code on hand-made
  files, and the extractor in the sandbox: `plugin/assets.sandbox.test.ts`), `places.test.ts` (the place
  table and the registry agree), `addresses.test.ts` (reruns the probe when `TWW_DECOMP` and
  `TWW_CLANG` are set).

- **Textured maps on the gaming PC (2026-12-15, `GZLE01.00`, TWW-28 to TWW-30).** Scratch
  `extract-assets wind-waker` runs of development builds of this source, in the core's QuickJS
  asset sandbox on the PC, against the player's disc image (outputs to a scratch folder, never
  the player's, deleted after). The last built 374 of 378 assets; of the four that failed, Jabun's
  Cave and Mother and Child Isles used a TEV comparison stage, evaluated since; the Tower of the
  Gods' sector has no model (an actor draws it), listed since as no textured map; Bird's Peak
  Rock Cave's light is past its file (see Limitations), left off the list since. The gated disc
  tests (`TWW_DISC`), run on the PC with the final source, build every listed textured map with
  none failing (rerun on 2026-12-15 from a scratch copy, niced beside a running game, deleted
  after), Bird's Peak Rock Cave's the one left off with its note, its outputs in the core
  writer's order and its layers among the vector map's. The renders were
  read by eye beside the vector maps: Windfall, Outset, Link's House, the Savage Labyrinth's
  rooms and the Earth Temple's 1F lit and textured where their vector maps draw ground, Dragon
  Roost Cavern's 2F lit by its palette (its lava a flat orange), Outset's hilltop forest missing
  (thought then an actor; it is its own stage, the Fairy Woods: Limitations). No number traced from the disc is in the tests.
- **Creature pictures on the gaming PC (2026-12-15, `GZLE01.00`, TWW-31, TWW-32).** The gated
  disc test, run on the PC against the player's disc image from a scratch copy of this source
  (deleted after), builds every listed picture: each a valid image with its corner clear, part
  of its square covered, most of it lit, and no two alike. A contact sheet of the 45 models first
  considered, drawn by the same code, was read by eye: the characters and most enemies textured
  and lit as in the game, in their rest pose; those that didn't read (Limitations) were left
  out. No number traced from the disc is in the tests.

- **Figurine pictures on the gaming PC (2026-12-15, `GZLE01.00`, TWW-39).** From a scratch
  copy of this source on the PC (deleted after), a contact sheet of all 134 figurines, drawn by
  the extractor's own code at full size and at 32 px, was read by eye: the five named in
  Limitations didn't read and were left out; the rest show their subject, textured and lit.
  The gated disc test (`TWW_DISC`) passed there: every hall's asset listed, each picture but the
  five a valid image with its corner clear, part of its square covered, much of it lit, no two
  alike (with every picture drawn black it failed). In the core's QuickJS sandbox (the sdk 0.5.14
  host, niced beside a running game) each hall's asset built inside the sandbox's time for one
  asset; all 134 in one asset did not, so the pictures are an asset a hall. No number traced from
  the disc is in the tests.
- **Figurine tokens, whole framing and Bird's Peak Rock Cave on the gaming PC (2026-12-16,
  `GZLE01.00`, TWW-28, TWW-32, TWW-39).** From a scratch copy of this source on the PC (deleted
  after), run only while no headless game was running, niced: contact sheets of all 75 creature
  pictures (33 from their own models, 42 from their figurines) and of every figurine, drawn by
  the extractor's own code at full size and at 32 px, were read by eye. The 18 creatures and three
  figurines named in Limitations didn't read and were left out; Sue-Belle, Sturgeon and Makar
  read only framed whole. Bird's Peak Rock Cave's render was read beside its vector map: rooms
  0 to 2 textured and lit, rooms 3 to 6 in the floor colour. In the core's QuickJS asset sandbox
  the 75 creature pictures, the seven halls and both Bird's Peak renders (84 assets) built, the
  slowest (the bosses' hall) in 46 s of the 600 s an asset gets. The gated disc tests (`TWW_DISC`)
  passed there: every creature picture, every figurine but the three, and every listed textured
  map, Bird's Peak Rock Cave's among them with its note. No number traced
  from the disc is in the tests.
- **Ref pictures, and the tokens' colours (2026-12-24, `GZLE01.00`, TWW-31, TWW-39, TWW-62).** A
  contact sheet of the 33 Ref pictures, drawn by the extractor's own code from a disc image on the
  dev machine, was read by eye beside their names, as were the 75 creature pictures and the 131
  figurines beside the same drawn before: the creatures drawn from their own model were washed out
  by the point light's stage, which was never cut, and the ChuChus, the Helmaroc King's mask and
  others by a sheen read as white; both now show the colours their figurines have. Ship walls
  that carry a sheen gained their planks on two textured maps (the pirate ship's and the Ghost
  Ship's), the only rooms whose models have one. The gated disc tests for the three passed. In
  the core's asset sandbox on the dev machine, beside other work, the characters took 89 s and the
  enemies 117 s of the 600 s an asset gets (the bosses' hall, 85 s there, had taken 46 s on the
  gaming PC). No number traced from the disc is in the tests.
- **The Nintendo Gallery's figurines on the gaming PC (2026-12-15 and 16, `GZLE01.00`,
  TWW-34, mabelguide-gamecube#2; all 134 shipped, each run named in
  `figurine-sightings.ts`).** Edited copies of `gcsaves-usa.gci` (above), made by a scratch
  save editor that checks the original's checksums, rewrites both card copies and fixes each Quest Log's two sums,
  moved each Quest Log's return place into one of the seven halls and set Quest Log 3's figurine
  registers to every even figurine (`hallA` to `hallG`) or every odd one (`hallA-odd` to
  `hallG-odd`); each file's sha1 before (`d46efe2e…`) and after, and the bytes changed (the
  return place and the registers, in both copies, and the sums), are in the scratchpad's edit
  log, never committed. Runs fig-1 to fig-3 and fig-A-1 to fig-A-odd
  (`~/.local/share/mabel-dev/runs/headless/20261215-12*-3629939604`,
  `verify/wind-waker-gallery-{1,2,3}.steps`) read the state's `figurines` set as each Quest Log
  holds it, but their frames didn't line up across saves.
  - **fd2-A-even to fd2-G-odd** (`20261215-1516*` to `…-1542*`, recipe
    `verify/wind-waker-gallery-door-3.steps`, an evidence build with every group on, state logs in
    `~/.cache/mabel-dev/ww-gc6/fd2-*` on the PC): each hall's even and odd save loaded where
    the game walks Link in at the door; the recipe then only looks, in the first-person view
    (no step), panning a step at a time across the hall, eleven frames, the same presses for both
    saves. The state's `figurines` set read every even bit (`0x55` in each register) or every odd
    one (`0xAA`) in each run. Each frame's heading came from the state log, each stand's place in
    the frame from the hall's actor list on the player's disc (on the PC, never committed), and
    each figurine was cropped from the frame where the fewest nearer stands covered it, the two
    saves side by side. A figurine counts when its own save shows its subject on its stand and
    the other shows that stand empty: 73 did. The rest were hidden from the door: back rows
    behind front ones, two stands of one half side by side whose figures can't be told apart
    (the Koroks, the Rito, two old men), and a visitor walking across a stand in one save's frames.
  - **walk-A0v3 to walk-G4v3, walk-B1, walk-D2v3 and look-A0 to look-E3** (2026-12-16,
    `~/.local/share/mabel-dev/runs/headless/20261216-08*` to `…-10*-3629939604`, state logs in
    `~/.cache/mabel-dev/ww-fig2/<run>/` on the PC; the same evidence build): the other 61,
    split per hall into sparse sets, no two neighbouring stands in one save, so a back-row figure
    shows above the empty stands before it, each set in its own copy of `gcsaves-usa.gci`
    (`hA0` to `hG4` and `hD2`, Quest Log 3 returning to its hall with only that set made; sha1s
    after `1a4cc3dd`, `c556a5ea`, `1efadd2f`, `e1f2c207`, `e863e89c`, `c93c858b`, `6ba70215`,
    `f6a9ed4e`, `7afb821c`, `62c72484`, `fd2e3461`, `99ff0a22`, `069b0e51`, `e781e55d`,
    `21e75cc3`, `397ceb67`, `857d8d19`, `9f16f5aa`, `dfaa16a0`, `3e77017b`, `ea20df38`,
    `632d5c17`, `926de6ba`, `3a404058`, `6c7c8154`, in the scratchpad's edit log with the bytes
    changed). A hall has one spawn point, so a deeper return place can't be set: the walk runs
    (`verify/wind-waker-gallery-walk-3.steps`; walk-B1 ran its previous version, whose first
    stop is the same) walk Link in from the door and look round in the first-person view from two
    stops, and the look runs (`verify/wind-waker-gallery-door-look-1.steps`) look from the door
    without a step, for the front stands the walk passes beside. Each frame's position and
    heading came from the state log; each stand was cropped from every frame that showed it, the
    figurine's own picture beside them. Each figurine's sighting names the run and frame that
    show it on its stand and a run and frame that show that stand empty
    (`figurine-sightings.ts`; `TWW_VERIFIED_FIGURINES` is its list), and
    `figurine-sightings.test.ts`, with `TWW_FIGURINE_RUNS` set to a folder of the runs' state
    logs, holds each run to its hall and to one figurine set in every state it logged, the
    figurine's bit set in its made run and clear in its empty one. With all 134 verified, the
    card counts the made.
  - The GameCube row asks for a change the game made; for figurines that would mean taking a
    pictograph and having Carlov make one, past what a blind recipe can do. The halls' stands are
    the game's own screen for the bits, both ways in one Quest Log, as the lead's brief asked
    (2026-12-15).

- **The whole Great Sea, live and from the disc (2026-12-16, `GZLE01.00`, TWW-44).** The
  maintainer sailed in their own game while a recorder read the daemon's WebSocket, read-only
  (sector, position and heading, about one sample a second for 18 minutes, until the game's GPU
  hang): six sectors, Tower of the Gods, Six-Eye Reef, Cyclops Reef, Greatfish Isle, Western Fairy
  Island and Four-Eye Reef. Then, with the game closed, a scratch build of this source built "Map:
  The Great Sea and its 49 sectors" from the disc on the PC (in under a second) and put every sample
  through the sdk's own layer choice and projection: in every sector the whole sea was the layer
  shown, and every sample but one landed in its own sector's square on the sea chart. The one is
  the first sample after a load, the spawn before the game places Link. The same build pinned 7
  submarines (the game has 7: only the `ikadaS` kind's collision carries exit 0x3B; the
  Beedle-shop ships carry 0x3E), 6 Big Octos, 6 Great Fairies (Outset's unplaced) each in her own
  square, the Dragon, Forbidden, Earth and Wind Tingle Statues, every Triforce Chart's and Treasure
  Chart's spots, and the Lookout Platforms. `disc.test.ts` (TWW-44, gated on `TWW_DISC`) holds those
  from the disc at test time; the samples and the scratch build stay off the repo.

- **Shipped untested (2026-12-16, TWW-46). Decided (the maintainer, 2026-12-16):** "figurines,
  just accept that, just need a caveats in the WW readme.md same with gannon beaten flag. Now why
  can we not do tingle island statue payment & just in caveat say its untested? same with great
  fairies missing?" Each goes out with its line in Caveats, and none is called verified:
  - `capacities` is on with no screen behind it, the one group shipped past the GameCube route.
    The probe ran again that day (`addresses.test.ts` against zeldaret/tww `ebb9a6cc`, clang 18,
    passed), so `mWalletSize`, `mItemMax2.mArrowNum` and `mItemMax2.mBombNum` sit where
    `offsetof` puts them; a size the game's item functions never set (a hacked save's)
    shows as its capacity, its upgrade slot reading not tracked (`TWW-04`, decided 2026-12-17;
    the Great Fairies read their own events since 2026-12-23).
  - Tingle Island's payment: nobody has been paid it on screen.
  - The two pins with no doorway of their own stand where their way in starts (Limitations).
    `disc.test.ts` on the PC with `TWW_DISC` set (2026-12-16) placed every Great Fairy and all
    five Tingle Statues on the sea, each in her or its island's square, with these two, and only
    these, saying their position is approximate. Its textured-map test failed there on
    `render.forsaken-fortress-sector`, as it does on `0fa5434` before this change (the sectors'
    maps moved into the whole sea's asset).
  - That failure was the test's, not the maps': it looked for a `map.<place>` asset beside each
    `render.<place>`, and since TWW-44 a sector's island layer is built by the whole sea's asset
    (the same layer, by the same code), where the core finds it by its id. The first sector
    listed stopped the test, so only the Forsaken Fortress's was named. The test now finds the
    place in whichever vector asset builds it; run on the PC from a scratch copy (niced, deleted
    after, 2026-12-16) the whole gated disc test passed, 17 of 17.
- **Sunken treasure shipped untested (2026-12-16, mabelguide-gamecube#5). Decided (the maintainer,
  2026-12-16):** switch it on and test it by hand; until that test passes it carries its Caveats
  line. A Treasure or Triforce Chart's spots keep the chart's own salvaged bit (the `charts`
  group); the other spots (kinds 2, 3 and 4) read the `salvage` set. The decomp (zeldaret/tww
  `ebb9a6cc`): `dSv_ocean_c` is 50 `u16` words, one a sector (`isOceanSvBit` asserts the grid
  0..0x31 and the bit 0..15); `d_a_salvage.cpp`'s `end_salvage` calls `onOceanSvBit(room,
  saveNo)` for kinds 2, 3 and 4 as the treasure comes up; `dSalvage_control_c::entry` skips a
  spot of those kinds whose bit is set (save number 31 has none), so a salvaged spot never lights
  again. The word sits at `g_dComIfG_gameInfo + 0x5C0` (`addresses.test.ts`'s `offsetof` probe,
  passed 2026-12-15). `entry` checks a spot the sea's own file places under the sector its params
  name, while `end_salvage` sets the bit under the room it stands in; the player's disc places
  none of these kinds there (every one is in a sector's own room, listed on the PC from a scratch
  script, 2026-12-16), so the two agree. Seen on screen so far: Two-Eye Reef's night light lit
  with its bit clear and gone with it set, both values from an edited save (col-salvA, col-salvB).
- **Checked on screen (2026-12-16, `GZLE01`, gamecube 0.8.15, the gaming PC).** The maintainer
  checked three of the things shipped untested above in their own game, so they leave Caveats:
  - Sunken treasure no chart marks, in the maintainer's own run that evening: at Four-Eye Reef
    (room 8), at night, they salvaged a Red Rupee spot. A read-only watcher of the daemon's live state saw
    `flagSets.salvage[16]` go 0 to 1 at 17:04:57 (word 8, bit 0: save number 0), and the map's
    Four-Eye Reef layer then showed that spot's pin collected and the other four uncollected. An
    earlier try at 16:40 showed nothing: the game hung (an amdgpu GPU hang) before the salvage
    scene ended, and `end_salvage` sets the bit only at the scene's end.
  - Every saved spot on the whole sea (TWW-44, the maintainer's rating, 2026-12-16): run on the PC
    from a scratch copy (niced, deleted after), the gated disc test that reads every stage's rooms
    for salvage spots and matches them to the sea layer's pins passed, and failed with
    `sunken-treasure` taken out of the sea's categories; the whole gated disc test passed, 18 of 18.
  - The wallet, quiver and bomb bag sizes (`capacities`): in the retest of 0.8.14 the maintainer
    checked the Inventory's wallet, quiver and bomb bag slots and the Great Fairies checklist's
    rows against their game ("I think thats all ticked").
  - The two approximate pins (Outset Island's Great Fairy, the Tower of the Gods' Tingle Statue):
    seen on the whole sea's map in the same retest. They stay where their way in starts, and
    their text still says the position is approximate.
  Tingle Island's payment is still untested (Caveats).
- **Every item slot (2026-12-23, `GZLE01.00`; TWW-22).** Headless on the gaming PC, the recipe
  `verify/wind-waker-item-slots-1.steps` put the menu's cursor on the Wind Waker, each bottle and
  the bow, the console's RAM dumped with the menu open and decoded by the shipped decoder. Its
  list matched the screen in every slot of all five runs, with nothing left unread:
  - *full* (`20261223-110621`): `gcsaves-usa.gci` as shared. The Wind Waker, two blue potions, two
    fairies, and the bow drawn with three coloured lights (item `0x36`, the Light Arrows).
  - *A2* (`…-110243`), a copy (sha1 after `836dffcd2571a70ebe380814f39c36eef3a49938`) with only
    Quest Log 1's bow and bottle bytes edited, and the sums: red potion, green potion, half and
    whole Elixir Soup by name, and the bow with two lights (`0x35`, Fire and Ice).
  - *C2* (`…-111034`), another (`f9df833c37eefbe8d131560653e1230bcdfd73ce`): water, the firefly,
    an empty bottle and a fairy by name, and the plain bow (`0x27`).
  - *B2* (`…-110432`), another (`312012fbe4443f749df76ca68ff27184b9a0561f`) with forest water in
    the third bottle: the game said the forest water had become plain water, and the slot then
    read water. Its name on the item screen wasn't shot: the message covers the menu.
  - *outset* (`…-110810`, `wind-waker-menus-1.steps`): `01-Outset…` Quest Log 1, an item screen
    with nothing on it, the Wind Waker included, and an empty list.
  - The bow with the Light Arrows lists the Fire and Ice ones too: `d_a_arrow.cpp`'s
    `changeArrowTypeNotReady` turns to fire and ice for either item number.
- **Every Piece of Heart, from the save (2026-12-23, `GZLE01.00`; TWW-37, TWW-55).** Not a
  run: what the pinned disc's own code sets, and what shared saves add up to.
  - *Each reward's bit.* Every actor module on the pinned disc was scanned, on the gaming PC, for
    its calls to `onEventBit` and the constant each passes: the module that gives a piece sets
    the bit `heart-pieces.ts` names (`d_a_npc_ji1` 0x0F10, `d_a_npc_mk` 0x1340, `d_a_npc_people`
    0x1B10, 0x1B20 and 0x2280, `d_a_npc_bs1` 0x2010, `d_a_npc_kg2` 0x2508, `d_a_npc_kg1` 0x2540,
    `d_a_npc_bmcon1` 0x2B40, `d_a_obj_ftree` 0x2E20, `d_a_npc_roten` 0x3E04), and the auction's
    is in the decomp's own table of lots (`d_a_auction.cpp`, 0x1020). The letters' registers and
    their read state are the decomp's (`d_letter.cpp`); Maggie's father's module
    (`d_a_npc_kp1`) asks whether the Moblin's Letter was received and has left the bag.
  - *Where they sit.* The event array is the one the gallery's halls showed on screen (the
    figurines, above); the deliveries' word is in the `offsetof` probe (`addresses.test.ts`).
    The spoils ever got are the byte after that word: `mBeastFlags` is in the probe since 2026-12-27,
    read then with the host's compiler over the save's own header (`d_save.h`), which gave the pack's
    other 48 save offsets and sizes unchanged; the PowerPC probe is still to be run on it. Not yet seen in play.
  - *The totals.* The heart containers the HUD draws are the pieces and the bosses' containers
    together, so max life less three hearts and a heart a boss is the pieces taken. The shipped
    decoder, given the six US shared saves' files unpacked as the game unpacks them, ticks
    exactly that many rows in all 18 Quest Logs: 28 of 28 in gcsaves QL1, 2 of 2 in QL2 and QL3,
    none of none in the 15 speedrun logs. No US log holds the other 16, seen only clear: Orca's,
    the trees', the merchant's, Charts 2, 4, 5, 11, 20, 23, 30, 31 and 38, the two at Seven-Star
    Isles and Rock Spire Isle no chart marks, Six-Eye Reef's submarine and Stone Watcher's
    lookout. In the Japanese disc's saves (`GZLJ01`, the same save layout, not a build the pack
    supports) a finished file ticks all 44, twice; one speedrun set there holds one to three
    more pieces than it ticks in some logs, cause unknown.
  - *On the disc.* The gated disc tests (`TWW_DISC`, all 23 passed on the PC on 2026-12-23) hold
    that each of the 28 placed pieces is a Piece of Heart pin of the row's own place reading the
    row's own bit, that each submarine's row reads the chest in the room that sector's ship
    leads into, and that each giver's module on the disc holds its row's number. Three of the older
    ones had been failing since 0.8.20 unrun, on labels TWW-49 changed; they read the new ones.
  - *Against the decomp.* Three givers in Windfall share one module, so `addresses.test.ts`
    (`TWW_DECOMP`, and `TWW_CLANG` for the probe) holds each one's event to the line that giver
    says as it is set, with the letters' registers and the bag's and deliveries' offsets: all
    passed on 2026-12-23.
  - *The Great Fairies.* Each sets her own event as she leaves: the pinned disc's `d_a_bigelf`
    picks it by her type through a jump table, the gated disc test (`TWW-42`) follows that table
    for each island's fairy, and the
    decomp's `d_a_npc_photo.cpp` checks the same seven. In all 18 US logs the fairies ticked match
    the wallet, bomb bag, quiver and magic sizes: none, Western alone (60 arrows), Southern and
    Two-Eye Reef's (60 bombs, the doubled magic), and all but Eastern (5,000, 60, 99, doubled).
    Eastern's is set only in the Japanese disc's saves, where eight practice files also hold the
    doubled magic with no fairy met: the event is read, not the size.
  - *Not seen:* a reward's row ticking as it's given, on any screen (Caveats).

### Untracked

`plugin/wind-waker/evidence.ts` lists these groups; `TWW_TRACKED` turns one on once its evidence
is recorded here, in the same change. Until then the state leaves the group's fields out. The
route: the value on the game's screen in three snapshots from at least two saves, one of them a
change the game made itself (`.claude/rules/memory-offsets.md`, GameCube).

None since 2026-12-23: every group ships.
