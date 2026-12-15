/*
 * Every Piece of Heart in the GameCube game (44), one row each: what it is called, which island
 * or place it belongs to, where and how to get it, and the catalogue items it takes. Our own
 * words, cut from the git-ignored private/wind-waker/master-heart-pieces.md and checked with
 * `gameslate-plugin overlap`. The HD remake moves some pieces; this follows the GameCube game.
 * Order: the early islands in story order (Outset, the Fortress, Windfall, Dragon Roost, Forest
 * Haven, Greatfish), then the rest of the Great Sea island by island across the chart grid,
 * west to east and top to bottom. A sunken piece is salvaged with the Grappling Hook on the
 * boat, from the spot its Treasure Chart marks.
 */

export interface HeartPieceGuide {
    /** a stable kebab id, unique: 'windfall-zee-chest' style, from place + how */
    readonly id: string;
    /** short name for the row */
    readonly name: string;
    /** the island or place it's found at, as one group label */
    readonly locationName: string;
    /** where and how, one to three sentences, second person; when in the story it opens */
    readonly where: string;
    /** catalogue item ids it takes */
    readonly needItems: readonly string[];
}

export const HEART_PIECES: readonly HeartPieceGuide[] = [
    {
        id: 'outset-pig-dig',
        name: 'Pig’s digging spot',
        locationName: 'Outset Island',
        where: 'With the Power Bracelets in hand, haul the grown pig across the bridge to the left-hand mud spot below the grass slope. Throw bait down and let it dig.',
        needItems: ['power-bracelets', 'bait-bag'],
    },
    {
        id: 'outset-orca-sword-drill',
        name: 'Orca’s sword drill',
        locationName: 'Outset Island',
        where: 'Later in the game, take on Orca’s sword challenge and keep landing hits until you reach his top tier. Lower tiers only pay rupees.',
        needItems: ['heros-sword'],
    },
    {
        id: 'savage-labyrinth-last-floor',
        name: 'Bottom of the labyrinth',
        locationName: 'Savage Labyrinth',
        where: 'Glide on the Deku Leaf to the far clifftop, heave the great stone head aside with the Power Bracelets and drop in. Fight down to the last floor and open the chest. The Mirror Shield is needed to get past the chart’s floor.',
        needItems: ['deku-leaf', 'power-bracelets', 'mirror-shield'],
    },
    {
        id: 'fortress-cell-chest',
        name: 'Chest in the jail cell',
        locationName: 'Forsaken Fortress',
        where: 'On your first trip through, drop to the lower level. A switch hidden behind the barrels opens a cell, and its chest holds the piece.',
        needItems: [],
    },
    {
        id: 'windfall-battleship-game',
        name: 'Battleship game',
        locationName: 'Windfall Island',
        where: 'In the building across from the school, sink all three squid-shaped ships on the grid. Your first win is the piece; later wins pay out charts.',
        needItems: [],
    },
    {
        id: 'windfall-killer-bees',
        name: 'Killer Bees hide-and-seek',
        locationName: 'Windfall Island',
        where: 'Talk to the teacher at the school, then the gang’s leader outside. Find all four kids: up the tree by the mailbox (roll into it), behind the bomb shop, by the gravestone on the ledge close to Tott, and under the walkway behind a bush.',
        needItems: [],
    },
    {
        id: 'windfall-night-auction',
        name: 'Night auction',
        locationName: 'Windfall Island',
        where: 'Keep bidding at the auction house after dark. Once you have won a few lots, the piece comes up as a prize.',
        needItems: [],
    },
    {
        id: 'windfall-windmill-man',
        name: 'Windmill and lighthouse',
        locationName: 'Windfall Island',
        where: 'Face the wind north and flip the switch up the ladder behind the windmill. At night, ride a blade up and shoot a Fire Arrow into the lamp at the top. The piece is your reward from the townsman who asked for it.',
        needItems: ['wind-waker', 'winds-requiem', 'bow', 'magic-arrows'],
    },
    {
        id: 'windfall-small-island-chest',
        name: 'Chest on the tiny island',
        locationName: 'Windfall Island',
        where: 'Lighting the lighthouse reveals a chest on a little islet by the bomb shop. Reach it by Hookshot from the boat, or glide over with the Deku Leaf from the ledge beside the bomb shop.',
        needItems: ['wind-waker', 'winds-requiem', 'bow', 'magic-arrows'],
    },
    {
        id: 'windfall-maggies-letter',
        name: 'Maggie’s letter',
        locationName: 'Windfall Island',
        where: 'After you have been through the Fortress a second time, Maggie gives you a letter for a moblin. Post it, wait a day, collect the reply from the postman in the cafe above Zunari’s shop, and bring it to Maggie.',
        needItems: [],
    },
    {
        id: 'windfall-linda-and-anton',
        name: 'Linda and Anton’s photo',
        locationName: 'Windfall Island',
        where: 'With the colour Picto Box, photograph Linda and hand it to Anton while he wanders town. A day later, Linda is in the cafe and thanks you with the piece.',
        needItems: ['deluxe-picto-box'],
    },
    {
        id: 'windfall-decorate-town',
        name: 'Decorating the town',
        locationName: 'Windfall Island',
        where: 'Once Zunari’s trading is under way, put a decoration in every outdoor socket (some are on other islands). Then go back to the man seated on the park bench.',
        needItems: [],
    },
    {
        id: 'dragon-roost-mail-sorting',
        name: 'Mail-sorting job',
        locationName: 'Dragon Roost Island',
        where: 'Keep winning the sorting game at the post office counter until a part-time worker arrives. Win again for his note to his mother, post it in the box at the cave entrance, and the piece arrives in the mail later.',
        needItems: [],
    },
    {
        id: 'dragon-roost-golden-feathers',
        name: 'Golden Feathers for the guard',
        locationName: 'Dragon Roost Island',
        where: 'Give the Rito guard upstairs enough Golden Feathers. His girlfriend sends the piece to you by mail.',
        needItems: [],
    },
    {
        id: 'forest-haven-father-letter',
        name: 'Komali’s father’s letter',
        locationName: 'Forest Haven',
        where: 'After the Forbidden Woods, check the mailbox on the island: the letter has a piece attached.',
        needItems: [],
    },
    {
        id: 'forest-haven-korok-trees',
        name: 'Watering the withered trees',
        locationName: 'Forest Haven',
        where: 'Scoop spring water from inside the Great Deku Tree in an empty bottle, then water the withered trees on Needle Rock Isle, Star Island, Mother and Child Isles, Greatfish Isle, Shark Island, Eastern Fairy Island, the Private Oasis and Cliff Plateau Isles. The water goes stale after a while, so refill as you go.',
        needItems: ['empty-bottle'],
    },
    {
        id: 'forest-haven-sunken-chart-31',
        name: 'Sunken chest (Chart 31)',
        locationName: 'Forest Haven',
        where: 'Treasure Chart 31 comes from Windfall: show a photograph of the moon at full to the fellow seated on the steps, in daytime. Salvage the chest with the Grappling Hook.',
        needItems: ['picto-box', 'grappling-hook'],
    },
    {
        id: 'greatfish-rock-wall-cave',
        name: 'Cave in the rock wall',
        locationName: 'Greatfish Isle',
        where: 'From the small spiral peak where the tree spirit stands, face the wind north-west and glide on the Deku Leaf through the gap in the cliff and open the chest.',
        needItems: ['deku-leaf'],
    },
    {
        id: 'greatfish-goron-last-trade',
        name: 'Last trade with the Goron merchant',
        locationName: 'Greatfish Isle',
        where: 'The end of Zunari’s long trading chain: show the merchant on the raft the Shop Guru Statue, and he hands over the piece.',
        needItems: [],
    },
    {
        id: 'star-island-cave-chest',
        name: 'Chest in the hidden cave',
        locationName: 'Star Island',
        where: 'Blow up the south-west boulder to uncover a cave. Defeat every wave of enemies inside and a chest appears.',
        needItems: ['bombs'],
    },
    {
        id: 'crescent-moon-sunken-chart-11',
        name: 'Sunken chest (Chart 11)',
        locationName: 'Crescent Moon Island',
        where: 'Treasure Chart 11 is in a chest inside Dragon Roost Cavern. Salvage the chest with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'seven-star-isles-big-octo',
        name: 'Big Octo’s hiding spot',
        locationName: 'Seven-Star Isles',
        where: 'Follow the flock of gulls to the Big Octo and shoot out its eyes with the Boomerang or the boat’s cannon. Then fish its sunken spot up with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'spectacle-island-cannon-game',
        name: 'Cannon game',
        locationName: 'Spectacle Island',
        where: 'Pay to play the cannon game and hit all the floating targets within your shots. Your first win is the piece.',
        needItems: [],
    },
    {
        id: 'pawprint-dome-chest',
        name: 'Chest in the turtle dome',
        locationName: 'Pawprint Isle',
        where: 'Crawl through the hole in the shell-like dome on top, drop down and go on to the ChuChu cave’s big room. The spiky chest holds the piece.',
        needItems: [],
    },
    {
        id: 'pawprint-sunken-chart-30',
        name: 'Sunken chest (Chart 30)',
        locationName: 'Pawprint Isle',
        where: 'Treasure Chart 30 is a chest prize found while exploring the Tower of the Gods. Salvage the chest with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'flight-platform-glide',
        name: 'Gliding challenge',
        locationName: 'Flight Control Platform',
        where: 'Pay the birdman, then glide with the Deku Leaf to the finish line. You need the bigger magic meter, or the leaf runs dry before the end.',
        needItems: ['deku-leaf'],
    },
    {
        id: 'rock-spire-beedle-ship',
        name: 'Beedle’s shop ship',
        locationName: 'Rock Spire Isle',
        where: 'Beedle’s boat sells it for rupees, but only for a limited time once you step inside.',
        needItems: [],
    },
    {
        id: 'rock-spire-golden-gunboats',
        name: 'Golden gunboats’ chests',
        locationName: 'Rock Spire Isle',
        where: 'Sink both golden gunboats nearby, then lift the chests from where each went down with the Grappling Hook. One holds the piece.',
        needItems: ['bombs', 'grappling-hook'],
    },
    {
        id: 'rock-spire-sunken-chart-2',
        name: 'Sunken chest (Chart 2)',
        locationName: 'Rock Spire Isle',
        where: 'Treasure Chart 2 is the rich man’s thanks on Windfall for a pile of Skull Necklaces. Salvage the chest with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'tingle-island-big-octo',
        name: 'Big Octo’s hiding spot',
        locationName: 'Tingle Island',
        where: 'Follow the flock of gulls to the Big Octo, shoot out its eyes, then fish its sunken spot up with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'three-eye-reef-sunken-chart-38',
        name: 'Sunken chest (Chart 38)',
        locationName: 'Three-Eye Reef',
        where: 'Treasure Chart 38 is a prize at the Windfall auction. Salvage the chest with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'six-eye-reef-submarine',
        name: 'Submarine’s back cabin',
        locationName: 'Six-Eye Reef',
        where: 'Spot the submarine in the big waves with the Telescope and go in. Defeat every Moblin and a ladder up to the rear cabin shows, with the chest.',
        needItems: ['telescope'],
    },
    {
        id: 'thorned-fairy-sunken-chart-5',
        name: 'Sunken chest (Chart 5)',
        locationName: 'Thorned Fairy Island',
        where: 'Treasure Chart 5 is in a chest inside the Wind Temple. Salvage the chest with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'needle-rock-flame-chest',
        name: 'Chest ringed by flames',
        locationName: 'Needle Rock Isle',
        where: 'Up on the spire sits a crystal switch that douses the flames around the chest. Hit it with a Fire Arrow, or send a seagull into it with a Hyoi Pear.',
        needItems: [],
    },
    {
        id: 'stone-watcher-lookout-chest',
        name: 'Lookout platform chest',
        locationName: 'Stone Watcher Island',
        where: 'Destroy every cannon on the lookout platform east of the island and a chest appears.',
        needItems: ['bombs'],
    },
    {
        id: 'bomb-island-magtail-cave',
        name: 'Chest in the Magtail cave',
        locationName: 'Bomb Island',
        where: 'Bomb the big boulder and step inside. Use rolled-up Magtails as weights on the floor switches to put out the flames, then walk the narrow path to the chest.',
        needItems: ['bombs'],
    },
    {
        id: 'bomb-island-sunken-chart-20',
        name: 'Sunken chest (Chart 20)',
        locationName: 'Bomb Island',
        where: 'Treasure Chart 20 is in a chest inside the Earth Temple. Salvage the chest with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'diamond-steppe-sunken-chart-23',
        name: 'Sunken chest (Chart 23)',
        locationName: 'Diamond Steppe Island',
        where: 'Treasure Chart 23 is the reward for beating the top score in the Battleship game on Windfall. Salvage the chest with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'southern-fairy-sunken-chart-4',
        name: 'Sunken chest (Chart 4)',
        locationName: 'Southern Fairy Island',
        where: 'Treasure Chart 4 is sold on Beedle’s shop ship. Salvage the chest with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'headstone-island-seagull-top',
        name: 'Piece on top of the spire',
        locationName: 'Headstone Island',
        where: 'Wear a Hyoi Pear on the beach to summon a seagull, then steer it up to the peak of the central spire. The piece lies out in the open there.',
        needItems: [],
    },
    {
        id: 'angular-isles-top-chest',
        name: 'Chest at the top',
        locationName: 'Angular Isles',
        where: 'Pull and push the marked blocks to climb the man-made maze to the island’s summit, and open the chest.',
        needItems: [],
    },
    {
        id: 'angular-isles-sunken-chart-15',
        name: 'Sunken chest (Chart 15)',
        locationName: 'Angular Isles',
        where: 'Treasure Chart 15 is in a jail room inside the Forbidden Woods. Salvage the chest with the Grappling Hook.',
        needItems: ['grappling-hook'],
    },
    {
        id: 'five-star-isles-submarine',
        name: 'Submarine’s chest',
        locationName: 'Five-Star Isles',
        where: 'Sail south of the pillars and enter the submarine. Beat everything inside, climb the ladder, and a torch lights up to reveal the chest.',
        needItems: [],
    },
    {
        id: 'five-star-isles-sunken-chart-33',
        name: 'Sunken chest (Chart 33)',
        locationName: 'Five-Star Isles',
        where: 'Treasure Chart 33 is the reward on Windfall for a photo of Minenco. Salvage the chest with the Grappling Hook.',
        needItems: ['picto-box', 'grappling-hook'],
    },
];
