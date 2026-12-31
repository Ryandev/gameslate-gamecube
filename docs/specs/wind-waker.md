# The Wind Waker

From the maintainer's brief for mabelguide-gamecube#1 (2026-12-14): the place and phase at least,
then hearts, rupees, items, Triforce shards and songs as the evidence backs, and everything not
confirmed on the game's screen shipped as not tracked.

- **TWW-01** The app names where Link is: the stage's place, or on the Great Sea the island
  sector he's in, and Menus at the title and the file select (the maintainer, 2026-12-14).
- **TWW-02** Hearts show as the HUD draws them: whole containers, and what's left in quarters
  (the maintainer, 2026-12-14).
- **TWW-03** Arrows show the count beside the bow (the maintainer, 2026-12-14).
- **TWW-04** A value no run has confirmed on screen shows as not tracked, never as 0 or missing
  (the maintainer, 2026-12-14), unless the maintainer ships it untested with a caveat (TWW-46;
  corrected 2026-12-16). A value the save holds past what normal play allows (a hacked save's
  hearts past 20, rupees past the wallet, magic past the meter, arrows, bombs or a spoil past 99,
  a bit no item or song has) shows as the game holds it, and the rest of the state with it; only
  what a number can't name (an item a slot or bag can't hold, a wallet, quiver or bomb bag size
  no upgrade gives) reads not tracked, that slot or row alone (corrected 2026-12-17: the
  maintainer, "If someone has hacked the game, we should be as authentic to the game memory data
  as we can"; each of these threw and blanked the whole state).
- **TWW-05** The inventory shows what the pause menu draws: the item grid's items, one sword and
  one shield (the best held, as Quest Status draws them), the bracelets and charms, the songs and
  the pearls (the lead's brief for v0.2.0, 2026-12-14, after the maintainer's "still a lot to
  add").
- **TWW-06** Bombs show the count beside the bombs, and no count until the bombs are in their slot (the lead's brief for v0.2.0, 2026-12-14; the review of v0.2.0).
- **TWW-07** The Map tab draws the place Link is in, built from the player's own disc by Build in
  the cog: a stage's rooms, or a sector's island with the sea chart as a second layer, and the
  whole chart while the sea loads (the maintainer, 2026-12-14: "go further on wind waker with
  floorplans").
- **TWW-08** A map's exits are pinned where Link walks through them, each named for the place it
  leads to (the lead's brief for v0.3.0, 2026-12-14).
- **TWW-09** Link shows on the map where the game has him, facing his way, once a run backs the
  read (the lead's brief for v0.3.0, 2026-12-14).
- **TWW-10** Magic shows as the HUD's meter: the magic left of a meter of 0, 16 or 32, once a
  run backs the read. Before Link has a meter it reads 0 of 0, the save's own values, not left
  out (the lead's brief for v0.4.0, 2026-12-14).
- **TWW-11** A dungeon's map has a layer per floor, named as the game numbers them (1F, 2F,
  B1F), each drawing the ground in that floor's height band, and the map shows the floor Link
  is on: by his room, and in a room on several floors by his height (the lead's brief for
  v0.5.0, 2026-12-15).
- **TWW-12** Two doorways that share one exit each get their own pin (the review of v0.3.0, left
  open as low; the lead's brief for v0.5.0, 2026-12-15).
- **TWW-13** Rupees show as the HUD counts them, once a run sees the counter change (the lead's
  brief for v0.6.0, 2026-12-15); the wallet's size shows beside them, read from the save
  (TWW-46; corrected 2026-12-16: it waited for a screen that shows it; checked on screen
  2026-12-16).
- **TWW-14** The Savage Labyrinth has a map: a layer for each room of its three stages, and the
  map shows the room Link is in, told apart by the stage the game holds; the place stays one,
  the Savage Labyrinth (the lead's brief for v0.7.0, overnight item 18, 2026-12-15).
- **TWW-15** Missions list the main quests (the three pearls; the Master Sword, Tower of the
  Gods first; both temples, Earth and Wind; the Triforce shards; Ganon's Tower) and side quests,
  each ticked from the save where the pack can read it and not tracked where it can't, never
  shown as not done for want of a read (the lead's brief, 2026-12-15: "use OOT as the goal
  reference").
- **TWW-16** A walkthrough of chapters from Outset Island to Ganondorf, in our own words, whose
  steps tick from the save; the next-step card passes over what the save can't show (the lead's
  brief, 2026-12-15).
- **TWW-17** Tapping an Items or Equipment slot opens the item guide: what the item does and
  where to find it; an item that's upgraded (the bow, the Picto Box, the sword, the shield) counts
  as held once its upgrade is (the lead's brief, 2026-12-15).
- **TWW-18** Ref shows the six songs, each with its conducting pattern
  (directions and beats), where it's learned and what it does, and the three pearls with where
  each comes from (the lead's brief, 2026-12-15).
- **TWW-19** Ref has a Secrets section: the Great Fairies, the Fairy Queen, the Triforce charts,
  the Savage Labyrinth and other optional finds (the lead's brief, 2026-12-15).
- **TWW-20** AI chips offer help that fits the moment: where next, stuck in a dungeon, an island
  passed at sea, low hearts, no magic, the next pearl or shard; a chip whose state isn't tracked
  stays hidden (the lead's brief, 2026-12-15).
- **TWW-21** The AI gets curated hints in three tiers for the main quest's places, each held
  back once the save shows it done (the lead's brief, 2026-12-15).
- **TWW-22** The item grid, the equipment, the songs, the pearls and the Triforce shards show as
  the save holds them, each slot and bit matched on the pause menus of two shared saves, held in
  one and not in the other (the maintainer, 2026-12-15: "pause menu alone is enough"). Since
  2026-12-23 every item is: the Wind Waker, each kind of arrow and everything a bottle holds, forest
  water alone named by the game's message rather than its menu (Caveats, untested); the bow with the Light Arrows holds the Fire and Ice ones too, as the game fires them.
- **TWW-23** The Inventory tab is laid out as the pause menu: Items in the item screen's order,
  six to a row and the Triforce shards four to a row so each slot is a 44 px touch area on a phone
  (corrected 2026-12-15: three rows of seven came out at 39 px and the eight shards at 33 px in
  `yarn ui:demo`), the four bottles each showing what it holds, and Quest Status's sword and
  shield, bracelets and charms, songs, pearls and Triforce shards; an upgrade (the Picto Box, the
  bow's arrows, the sword, the shield, the wallet, the quiver, the bomb bag) takes one slot showing
  the stage held (the maintainer, 2026-12-15: "use OOT as the goal reference"). Each count shows
  once: no Triforce or Pearls card over their grids, and Link leaves the hearts and magic to the
  bar above it (the maintainer, 2026-12-15: "tripled up the triforce shards now, and doubled up
  health/magic").
- **TWW-24** Every item, Quest Status entry and counter the game draws a picture of shows that
  picture, built from the player's own disc by Build in the cog (the maintainer, 2026-12-15:
  "assets loaded in like it too"). A bottle slot not yet found draws the empty bottle, dimmed,
  never its short label, and the Pieces of Heart draw a piece's own picture, on the counter card
  and as the checklist's marker (the maintainer, 2026-12-15: "use an icon when you have one").
- **TWW-25** The Map tab pins what the player's disc places in each room: chests (named only for
  a heart they hold: TWW-48), Pieces of Heart and Heart Containers (in a chest, on the ground or buried), the sea's sunken
  treasure, and the enemies and characters where they spawn, each kind under its own toggle (the
  lead's brief, 2026-12-15: "map support akin to OOT or MM").
- **TWW-26** A collectible's pin reads opened or taken from the save's own bit once a run backs
  the read; until then, and while its set isn't streamed, it reads not tracked, never unopened
  (the lead's brief, 2026-12-15; TWW-04), unless the maintainer ships it untested with a caveat
  (TWW-46; corrected 2026-12-16: the sea's sunken treasure).
- **TWW-27** The enemies and characters loaded around Link show live on the map, each where the
  game has it, facing its way, enemies apart from characters (the lead's brief, 2026-12-15).
- **TWW-28** The Map tab can show each island, dungeon floor and room textured, as OoT's and
  MM's maps are: built from the player's disc by Build in the cog, from the rooms' own models and
  textures, lit as the game lights the room at midday, cut to the ground Link walks on that floor
  (no ceilings, no floor above), and the ground no model draws in the floor's vector colour. The
  Savage Labyrinth builds a room at a time (the maintainer, 2026-12-15: "map support akin to OOT
  or MM, assets loaded in like it too"). A place or room the game lights from past its stage
  file's end lists no textured map, with a note naming it, and keeps its vector map, so a Build
  of the whole disc fails nothing and the cog stops saying the maps were built with an older
  version (the maintainer, 2026-12-15). A place only some of whose rooms are lit from past the
  file's end is listed, with a note naming those rooms: their models aren't drawn, so their
  ground takes the floor's vector colour, never a light the file doesn't hold
  (mabelguide-gamecube#12, Bird's Peak Rock Cave).
- **TWW-29** Each textured layer has a 3D mesh with its texture atlas, so the map tilts and turns
  as OoT's does (the maintainer, 2026-12-15).
- **TWW-30** The textured views keep the vector map's frame: each layer's image and mesh are
  placed by the layer's own transform and height band, so the floors, exit pins and Link's
  marker land where they land on the vector map; the sea chart stays a vector map (the lead's
  brief, 2026-12-15).
- **TWW-31** The map draws each live enemy and character, and each one's pin, as a small picture
  of its own model, as OoT's map does: built from the player's disc by Build in the cog, in the
  pose the model holds at rest, lit as the game lights an actor at noon on the open sea with no
  lamp near it, seen from a little above and to one side, a tall figure from the shoulders up (the maintainer,
  2026-12-15: "use OOT as the goal reference").
- **TWW-32** A creature gets a picture only when every kind the pack names under its label loads
  the same one model and that model is the whole creature; the rest keep the plain marker, so no
  creature shows someone else's picture or part of its own (the lead's brief, 2026-12-15). A
  creature whose own model the decomp's code doesn't name, or doesn't read alone, draws its
  Nintendo Gallery figurine instead, the game's own model of it, framed as that figurine's
  checklist picture is: a label for one kind of creature one of its kind's, a label for two people
  a figurine of the two together. Every label is drawn or left out by name, with why
  (mabelguide-gamecube#10).
- **TWW-33** The Inventory tab's Nintendo Gallery card opens a checklist of the 134 figurines,
  each named by its subject and grouped by the gallery hall it stands in, as the game names and
  places them (the maintainer, 2026-12-15, mabelguide-gamecube#2).
- **TWW-34** A figurine reads made or not made from its own save bit, and the card counts them,
  only once that bit has been seen set and clear on the gallery's own screen across two saves;
  until then it reads not tracked, never missing (the maintainer, 2026-12-15).
- **TWW-35** Every figurine's row says, in our own words, where and when to photograph its
  subject, with a warning where it can be missed, and lists the items it takes (the Deluxe Picto
  Box, and what reaching the subject needs), each shown held or not. A subject the guides
  disagree on, or barely cover, still gets its hall and when it can be taken, never "No
  requirement data" (the maintainer, 2026-12-15: "its not very helpful 'NO requirement data for
  this one' is under most of these, can we do better here?").
- **TWW-36** Each dungeon boss's step in Missions (Gohma, Kalle Demos, Gohdan, the Helmaroc King,
  Jalhalla, Molgera), in the walkthrough and in the mission it ends, ticks once the save marks
  that boss beaten, read from the save, or from the dungeon's own copy while Link is in it.
  Puppet Ganon and Ganondorf, which leave no such mark, tick from the scenes after them (corrected
  2026-12-27, TWW-68) (the maintainer, 2026-12-15: "bosses under missions still not marked").
- **TWW-37** The Pieces of Heart card opens a checklist of all 44 pieces, as Ocarina of Time's
  does: each grouped by its island or place, saying where it is and how to get it, with the items
  it takes shown held or not, and the map pin where the disc places one. Every piece reads taken
  from the save: one in a chest, on the ground or buried from the bit its map pin reads, a sunken
  one from its chart's or its sea square's, a reward from TWW-55's events (the maintainer,
  2026-12-15: "Pieces of heart doesnt help find them. I said reference OOT").
- **TWW-38** Tapping a Triforce Shard in the Inventory tab says where its chart is, who deciphers
  it, where the shard is sunk, and the items the way takes, each shown held or not; the Triforce
  checklist names each shard for where it lies and says the same (the maintainer, 2026-12-15:
  "include more context under the inventory instead of just dumping it under Ref ... list if
  they have the items at a stage to collect it, like MM does").
- **TWW-39** Each figurine's checklist row shows a picture of the figurine itself, in colour once
  it reads made and greyed otherwise (a figurine not yet tracked, TWW-34, stays greyed): its own
  model from the gallery's archives on the player's disc, built by Build in the cog and drawn as
  the map's creature pictures are; one whose prop stands over its head (a staff, a pot) is framed
  whole, not from the shoulders up. A figurine whose model alone doesn't read as it has no
  picture, never another's (the maintainer, 2026-12-15: "could we have the enemy grayed out, and
  then in colour after completing it?").
- **TWW-40** The Inventory tab's Charts card counts the charts held, the Triforce Charts
  deciphered and the Treasure Charts' chests salvaged, and each count opens its checklist: every
  Treasure Chart (1 to 41) and Triforce Chart (1 to 8) by the game's own number, saying where the
  chart is, the square its chest lies in and what it holds, with the items it takes shown held or
  not, each read from the save's own bit for that chart. Until the chart screen of two saves has
  been matched, they read not tracked, never missing (mabelguide-gamecube#6).
- **TWW-41** The Tingle Statues card opens a checklist of the five statues, one a dungeon, each
  saying where it is and what raising its chest takes, pointing at the chest's map pin, and read
  taken from that chest's opened bit, which is all the game keeps of a statue
  (mabelguide-gamecube#7).
- **TWW-42** The Great Fairies card opens a checklist of the seven Great Fairies, by island, each
  saying how to reach her and what she gives, read from the event she sets in the save herself
  (TWW-55), so each of a pair (two wallet, two bomb bag, two quiver) ticks alone, whichever was
  met first (mabelguide-gamecube#8; until 2026-12-23 only the sizes were read, and a pair one step
  up read not tracked for both).
- **TWW-43** The Inventory tab draws the Spoils, Bait and Delivery Bags as grids of everything
  each can hold, with the count held on each (a spoil's own count, the bait in all its slots),
  each picture the game's own, and a tap says what it is for and where it comes from
  (mabelguide-gamecube#9).
- **TWW-44** On the open sea the Map tab opens on the whole Great Sea, all 49 squares at once as
  the game's Sea Chart draws them, every island in its square and Link on it where the game has
  him, facing his way; his island's close-up is the map's second layer. The whole sea pins the
  Treasure and Triforce Charts' sunken spots, the Great Fairies, the Tingle Statues' dungeons,
  the Pieces of Heart on the islands, the submarines, Lookout Platforms and Big Octos, and every
  spot of sunken treasure the disc places (its toggle and the charts' off until the player
  turns them on: several spots for each of 49 charts hid the islands, and Next marks the shard's own
  spots during the hunt, 2026-12-27), each kind
  under its own toggle, each ticking by the condition its checklist or save bit reads (the maintainer,
  2026-12-16: "Yes we need the open sea map."; corrected 2026-12-16: "the only one I see needing
  fixing is the 21/211 sunken treasures", which showed only on the islands' close-ups).
- **TWW-45** An opened row of the Great Fairies, Tingle Statues and chart checklists says what it
  gives on its own Reward line, never at the end of its where sentence: a fairy's upgrade (the
  two sizes in order), the statue's payment from Tingle Island with its amounts, in tiers (TWW-46, TWW-47;
  corrected 2026-12-16: it gave no amount), a Treasure Chart's sunken treasure and a Triforce Chart's shard. A chart's where also says
  the square its chest is sunk in, a Triforce Chart's row puts Tingle's fee for reading it on its
  Needs line, and a salvaged chart's row is named by its number alone (the
  maintainer, 2026-12-16, the core's ITEMS-32 and design rule 10).
- **TWW-46** What ships untested says so in a short Caveats section of the game's README, a line
  or two each for the player, pointing to Limitations for the detail (the maintainer, 2026-12-16:
  "figurines, just accept that, just need a caveats in the WW readme.md same with gannon beaten
  flag. Now why can we not do tingle island statue payment & just in caveat say its untested?
  same with great fairies missing?"): the figurine pictures not drawn and the creatures' plain
  markers, accepted; Puppet Ganon and Ganondorf never ticking; the wallet, quiver and bomb bag
  sizes read from the save where the decomp puts them, so the
  Inventory's upgrade slots read; Tingle Island's payment for the statues, with its amounts,
  untested; and the two whole-sea pins with no doorway of their own, Outset's Great Fairy at the
  Fairy Woods' doorway and the Tower of the Gods' Tingle Statue on the tower, each pin's text
  saying its position is approximate; and the sea's sunken treasure at the spots no chart marks,
  ticking from its sector's salvage bit (the maintainer, 2026-12-16, mabelguide-gamecube#5: switch
  it on and test it by hand). The sizes, the two pins and the sunken treasure were checked on
  screen on 2026-12-16 and leave Caveats; of these only the payment stays there, untested (TWW-55 adds its own).
- **TWW-47** A tapped item slot (Items, Equipment, a bag or a Triforce Shard) and a Ref entry say
  where it is, what it takes and what it gives on their own Where, Needs and Reward lines, never
  in one sentence: the Deku Leaf's magic meter is its Reward, Din's and Farore's Pearls name the
  deed they wait on as Needs, and a letter's Piece of Heart is its Reward. A reward earned by a
  count is tiers, count first: Joy Pendants (20 · The Cabana Deed, 40 · The Hero's Charm), the
  Savage Labyrinth's floors (30 · A Triforce Chart, 50 · its Piece of Heart), Knight's Crests,
  Golden Feathers and Skull Necklaces, and the Tingle Statues brought to Tingle Island (1 · 50
  Rupees each, 5 · a 500-Rupee bonus). What an entry does stays in its uses and notes (the
  maintainer, 2026-12-16, the core's ITEMS-34, ITEMS-35, QUEST-07 and design rule 10).
- **TWW-48** What shows before the player reaches it gives away no story twist: Ref's quest
  screen and secrets (the manual's gated parts are TWW-54's), the missions' titles, places, steps and asks, the section notes, the walkthrough's chapter titles,
  the chips, the item and chart lines and the figurine guide name no Hyrule, Ganon, Ganondorf,
  Zelda, sage, Laruto or Fado, and the walkthrough's last step names no Zelda. A mission step
  names the dungeon to clear, not its boss ("Clear Dragon Roost Cavern"). A chest's map pin is a
  plain "Chest" unless it holds a Piece of Heart or a Heart Container. The "Where next?" chip
  names no pearls or shards, and the Triforce shards reach the AI and the "Next Triforce shard"
  chip only once their hunt has begun, by the save: both temples done, or a shard held (the
  maintainer, 2026-12-16: a spoiler level per game is coming, and this text was wrong under any
  level).
- **TWW-49** Under the core's spoiler levels (sdk 0.6.0, its SPOILERS-01 to 20), what the story
  hasn't set yet waits for its moment, read from the save: Ref's songs and pearls, and its
  Triforce Charts, until the story names them (a pearl once the sail is held or the pearl before
  it, the songs with the baton, the Ballad with the bow, the Command Melody with all three
  pearls, the temples' songs with the Master Sword); the Master Sword's quest until all three
  pearls (no pearl count reaches it early), the Triforce's until both temples are done or a shard
  is held, the Light Arrows' until all eight shards; the walkthrough's chapters and steps ahead
  that would name one of these, or a boss before its dungeon's item is held; the Triforce, Songs
  and Pearls grids and the Triforce Shards, Songs, Pearls, Triforce Charts and Deciphered counters
  at nought, and no count drawn before the shards' hunt includes the Triforce Charts (the Treasure
  and Triforce Charts held are counted apart); a figurine and a character's or boss's map pin naming a boss or a twist (Princess
  Zelda, the King of Hyrule, Ganondorf, the sages Laruto and Fado) until the meeting; what a
  chest holds until it's opened, and what a sunken treasure holds until it's brought up (its pin
  a plain "Sunken treasure", or its chart's, unless it holds a Piece of Heart or a Heart
  Container, which it names and files with the hearts as a chest's pin does); and a sea sector's name and pins, a Great Fairy's and a Tingle
  Statue's pin, and every pin of a place's own map until the player has been there. A gated
  quest's section heading names a place ("The Great Sea"), and no heading or section note drawn
  from the start names what a gate holds back (a heading that does carries the gate itself, below): the Light Arrows sit under "The Great Sea", since "the
  last tower" is a chapter held back with the shards, and the pearls' note doesn't name the tower
  they raise; sdk 0.7.0 checks headings and notes. The pack test
  holds `spoilerProblems` empty (the lead's brief, 2026-12-16: "finish The Wind Waker's spoiler
  work with sdk 0.6.0's new fields").
  **Decided (the maintainer, 2026-12-17): "1, hide both until the pearls".** The Missions
  heading "Tower of the Gods", which names the chapter held back until the pearls, and the
  "Tower of the Gods: call it up" chip wait for all three pearls below level 3: the section
  carries the pearls as its `revealWhen` (sdk 0.7.6, the core's SPOILERS-29), so at levels 1 and
  2 it is left out whole, with no count in its place; the chip carries them as its
  `revealWhen`, and the Master Sword's quest as its `availableWhen`, its real start, so it isn't
  listed before the pearls at any level (the core's SPOILERS-23) and stays listed, done, after the
  sword is drawn (the save keeps the pearls). At level 3 the section is never held back by its
  reveal; its one quest appears with the pearls.
- **TWW-50** The header shows the game's own logo, "The Legend of Zelda" with "the Wind Waker"
  under it as the title screen lays them out, built from the player's disc with the icons by
  Build in the cog (the maintainer, 2026-12-17: "I didn't see the logo on the header for ...
  wind waker").

- **TWW-51** Ref reads like the game's manual, after the quest screen and the secrets: a
  Backstory, The Story So Far, the Characters, How to Play (the GameCube controller, the pause
  screens, hearts and magic, and each item that changes what the buttons do, under the
  inventory's own label) and the Enemies, each person and enemy with a Where line and a one-line
  summary, all in our own words from sources that agree three ways (the maintainer, 2026-12-21:
  "think of [the Ref page] a little like the manuals that used to come with some games").
- **TWW-52** The Story So Far opens a part at a time as the save proves it lived: Outset once the
  bird has taken Aryll (the shield held, the first thing the save keeps after it), then the sail, each pearl, Gohdan beaten, the Master Sword, the Helmaroc King beaten,
  each temple's song (either first), the woken sword or a shard, and all eight shards. A part the
  save can't prove yet is a "?" at "What I've left", left out at "What I've found".
- **TWW-53** A character is named once the save shows the part where they're first met, an enemy once
  Link has been to a place it is in (TWW-80; a boss with its dungeon's item, as its figurine and pin are), and stays named after; an
  item's How to Play once the item is held. Tetra and her pirates are named, on their cards, her figurine and
  their pins, once the girl in the woods is found, and what the bird does to Aryll and Link is on their cards
  only after it. _(a fresh player's look at the first minutes, 2026-12-27)_
- **TWW-54** No entry shown names anyone not yet met, and nothing before the return to the
  Forsaken Fortress names Hyrule, Zelda, Ganon, a sage or the Triforce.
- **TWW-55** What someone gives Link reads from what the game writes in the save as they give it:
  an event bit by the game's own number, a letter only once it's read (sent, or waiting at the
  postbox, isn't yet), a delivery once it was received and has left the Delivery Bag. Each row
  read this way that no one has watched tick on screen is in the README's Caveats as untested.
- **TWW-56** Items' Link card and the AI say which way the wind blows, by the map's eight points, or
  that there is none: the wind the game is using, whether the Wind Waker set it or the place did.
  _(mabelguide-gamecube#16, agreed 2026-12-23; an arrow on the Map needs the core)_
- **TWW-57** Every house, cave, dungeon floor and island hands the Map its ground with its heights,
  up being more, in the units of Link's own height, and in the recorded runs his height is that of
  the drawn ground he stands on: ground at his height is always the same mid grey, higher ground
  lighter, lower ground darker (the look is the core's, MAP-65 to MAP-92). A dungeon's floor hands
  over the ground in its own height band alone, the whole Great Sea stays flat, and an island, which
  the player picks from it, is shaded round its own ground's middle height until the app can go by
  Link's there. _(the maintainer, 2026-12-23, core #291: for "any map outline")_
- **TWW-58** Water and lava keep their own colours, drawn apart from the shaded ground. An app or a
  device that can't shade draws the flat ground as before, with a quiet line round it.
- **TWW-59** Ground that runs over other ground (a bridge, a loft) has a line along its edges,
  whichever of the two Link is on; a plain drop or a step gets none.
- **TWW-60** A creature's pin is on the ground under it, though it waits in the ceiling or flies, so
  the directions' "Higher" and "Lower" are about ground Link can stand on; every other pin keeps
  the height the disc gives it, which is its ground's.
- **TWW-61** A build of the maps starts with the place Link is in: its plain map (on the Great Sea, the
  whole sea's), then its textured one. Then come every other place's plain map, their textured ones,
  and last the pictures. _(the maintainer, 2026-12-24; the core's MAP-51)_
- **TWW-62** Every character in Ref, and every enemy whose Map token is none or small, has a picture of its own,
  large once the entry is opened (any other enemy has its token, TWW-79): its Nintendo Gallery figurine's model (Link's from the one that shows him aboard
  the King of Red Lions), built from the player's disc by Build in the cog, turned and cut to show
  who it is. It shows only while the entry's name does, so a "?" stays a "?". _(the maintainer,
  2026-12-24: Ref had no pictures of its characters, enemies or bosses)_
- **TWW-63** Ref's pictures are built after every map, and the build's list names no one in them.
- **TWW-64** An enemy on the Map has the health they have left and their full health, as the game's
  own meter has it (the one the Hero's Charm shows), whether or not Link wears the charm. One the
  game gives no health, a hand of Gohdan's and a character have none; nor has Ganondorf, whose
  numbers aren't known. _(the maintainer, 2026-12-24, asked of every game: "health bars on enemies
  and bosses")_
- **TWW-65** A dungeon's boss is marked as the boss while the game's own meter for him would show:
  from the end of his opening scene until he is beaten, and in his rematch in Ganon's Tower. Puppet
  Ganon is marked shape by shape, each from its first hurt until it's beaten, since all three stay loaded throughout.
  _(the lead session, 2026-12-25)_
- **TWW-66** Ref's Enemies has filters above it: Bosses, and each place the story goes that has one
  of the listed enemies in it (Outset, the open sea, the Forsaken Fortress, Forest Haven, each dungeon,
  Ganon's Tower). An enemy is in every one of them it is met in, and each enemy in at least one. _(the
  maintainer, 2026-12-24: "how about a filter under enemies instead", bosses and, later, by area)_
- **TWW-67** Below "Everything", a place is offered only once the save shows Link has been there
  (the sea and the Forsaken Fortress by the sail, Forest Haven by the Deku Leaf, a dungeon or Ganon's Tower by
  the item its boss's entry waits for), and each one offered has at least one enemy already named. The
  list opens on the place Link is in, when it is offered and the game reports one place for it. _(the core's QUEST-24 and QUEST-63)_
- **TWW-68** Every step of the walkthrough ticks from the save: an item, a song, a pearl, a count, a
  boss's mark, or an event the game writes as the scene plays (the girl found in the woods, the first
  fortress left, each pearl set, the song played to each sage, the barrier cut, each old boss beaten
  again, and the last two fights). What the player can't be past without counts a step as done, so a
  save that skipped its scene isn't sent back to it. _(the maintainer, 2026-12-27: "bring up the level
  of existing game support", with the three headline games as the measure)_
- **TWW-69** Next never points back: played in the walkthrough's order it shows each step once, in
  order, from the telescope to Ganondorf; a step once done is never next again, whatever order the
  temples, charts and shards are done in; and what the story still needs is never dropped because
  something later was done first.
- **TWW-70** Every step names a place and a pin there (but the Ghost Ship's: TWW-85), so Next and Missions show it on the Map: the
  door or hole it is behind, the person, the chest or the island, read from the player's disc. The pin is
  drawn only while its step is Next, on the floor it is on; the whole Great Sea marks the island
  as well, so a player at sea sees where to sail. A place the player hasn't visited doesn't hide it.
  A boss with a room of its own is marked in that room, so Show on map stays there in the fight, and the door to
  it is marked for the same step on the map of the place before.
- **TWW-71** Each main quest in Missions has Show on map, for the first of its steps still to do. The
  Map draws the pin it goes to whatever Next is: a pin of its own, named in a place not visited too, in
  a category that's off until asked for. It ticks off with its step, and no quest is named before its pin is.
- **TWW-72** The hunt for the shards is a step for each chart, Tingle, and each shard, so Next names
  the island to sail to rather than the whole sea.
- **TWW-73** What the game takes away undoes nothing in the guide. In the first fortress the sword is
  gone; in each old boss's rematch the items, songs, pearls and shards are those of the first fight;
  on the last roof the bow is gone. Through each, the chat offers what it did before, the Manual keeps its pages, what it says he has found and the ways past
  things it has named, Next stays on the fight, no step or quest that was
  done reads undone, and no name shown is hidden again. The Inventory shows what Link holds.
  _(the lead session's review, 2026-12-27)_
- **TWW-74** Ref is the game's manual, page by page, under a tab called Manual, with Ocarina of Time's page names
  in its order: Story, Characters, Controls, Songs, Items, Quest status, Enemies, The way on, Secrets.
  Songs, Items and Quest status wait for the first thing they can name, and open with it named. Every section is on a page, and every
  page but Story opens with a line on what it holds. _(the maintainer, 2026-12-27: "bring up the level of
  existing game support", like the three headline games)_
- **TWW-75** Items there has only what Link has found, or had before an upgrade, in his slots' own words: what is
  still to find is neither shown nor counted.
- **TWW-76** "The way on" has a card for each kind of obstacle: what it is, and what gets Link past it. No card
  names an item before he holds it. One says it's open only when what he owns opens it, a magic meter included
  where it takes one; barred and locked doors never do.
- **TWW-77** Controls says every button of the GameCube pad and Link's moves on it (the roll, the jump attack, the
  parry, crawling), each one what the game's own code does.
- **TWW-78** Every enemy the Map names says how to beat it, in a line or three, on its card there and in the
  Manual's Enemies, a grid of pictures. An ordinary enemy's tip names no place, person or late item, as the Map
  shows it at every spoiler level: the Mirror Shield, the Hookshot and the Skull Hammer are late items. Each rests on the game's own code or on two guides. _(the maintainer, 2026-12-27)_
- **TWW-79** The tips are a part of the build, so they show once the maps are built again. The list has every enemy
  but the traps, the rat hole, the warship and Molgera's young, each with a picture (the Beamos has none).
- **TWW-80** An enemy is named once Link has been to a place it is met in on the first visit, a boss as before
  (TWW-53); on the title screen none is, and a load names only those met from the start. Where says the first of its places, and only that there are others.
- **TWW-81** Each side quest has Show on map, for where its next part is now: the person or the door, on its island's
  map, drawn whatever Next is. Where the save shows there is nowhere to go yet, there is no button and the quest's
  steps say what is missing. A quest is named by the time it has somewhere to go. The pin's name says nothing the quest's own row doesn't,
  and is never a "?" where the quest goes to it. Mrs. Marie's has a button for his first pendant, then with twenty in hand, then with any.
  _(the lead session, 2026-12-27, like the three headline games)_
- **TWW-82** No step sends the player off without what it takes. A thing its words name is in its needs, or an earlier step or
  the step itself gives it; each Triforce Chart's step lists what its checklist row does, and what getting the chart uses up (a Hyoi Pear). Whoever or whatever has to be there first
  has a step of its own before it: Greatfish Isle before the pirates at Windfall, Mrs. Marie's deed before the oasis, Tingle let out
  before he reads the charts, the prince's letter delivered before Medli is met at the spring. A save already past one isn't sent back to
  it. _(the walkthroughs' audit, 2026-12-27, after Majora's Mask sent the maintainer off without bombs)_
- **TWW-83** What a step says to do after the thing that ticks it is said by the next one, which is what Missions shows by then:
  the bell of the Tower of the Gods is in the step after its fight, and the guards who bar the way out in the step after the
  sword. _(the steps' sweep, 2026-12-28: both lines folded away just as they were needed)_
- **TWW-85** A step is one place, so the Map marks where Link is to go now. The way out of the sunken castle is a step before the
  fortress, and the fight in its basement one before the barrier. After the Helmaroc King come the door at the top of his tower,
  which stays Next until Link stands in the castle, then the chamber he takes Tetra to: no boat sails until both are done. Then the way up to the sea is a step again. Out
  of the castle, the barrier is by its lower door and the light by the front one, and each step marks its own. The Ghost
  Ship's own chart is a step before the ship. The ship's step has no pin, because the moon picks its island, and the moon comes from the
  save's day and hour, which the pack doesn't read: it says so, and that the sea chart marks the ship once its chart has been
  opened. _(the lead session, 2026-12-30, from the steps' sweep: Next marked the wrong place, or nothing at all)_
- **TWW-84** Reading the enemies and characters costs few calls out of the sandbox, however many actors are
  loaded: a session's first walk of the queue reads each by itself, those after it fetch them all in one, by
  where the last walk found them. What is said of them is the same as when each was read by itself, and the walk
  is still dropped when the game steps under it. _(the lead session, 2026-12-29, after Doom's: at a call an
  actor, a crowd took longer than a frame on a busy PC, so the poll was made three times over and often gave
  nothing)_
- **TWW-86** A step whose spot is out at sea, where an island's picture has nothing, shows what is to be had there:
  each shard, and the pirates' bombs. _(the lead, 2026-12-31: most of these pictures were empty)_
