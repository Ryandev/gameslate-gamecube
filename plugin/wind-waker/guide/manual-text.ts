/*
 * The Ref manual's text (manual.ts wires when each entry shows), in our own words from the
 * sources the commit names, all on the GameCube release; `gameslate-plugin overlap` finds no run
 * of 6 or more words shared with them. Names of people, places, items and enemies only; no game
 * text.
 */

/**
 * A part of the story, in the order the game tells it: Outset Island (the start, as the
 * booklet's own prologue tells it), then each part from the first moment the save proves.
 */
export type TwwStoryPart =
    | 'outset'
    | 'castaway'
    | 'dragon-roost'
    | 'forest-haven'
    | 'jabun'
    | 'tower'
    | 'master-sword'
    | 'fortress-return'
    | 'earth-temple'
    | 'wind-temple'
    | 'triforce-hunt'
    | 'triforce-whole';

export interface TwwManualText {
    readonly title: string;
    readonly summary: string;
    readonly notes: readonly string[];
}

/** Someone the story meets, or an enemy: shown once the part they are first met in is told. */
export interface TwwPerson {
    readonly id: string;
    readonly title: string;
    readonly metIn: TwwStoryPart;
    readonly summary: string;
    readonly where: string;
    readonly notes?: readonly string[];
}

export interface TwwHowTo {
    readonly id: string;
    readonly title: string;
    readonly summary?: string;
    readonly rows?: ReadonlyArray<{ readonly label: string; readonly detail: string }>;
    readonly notes?: readonly string[];
}

/** How to use an item that changes what the buttons do: below level 3, told once it's held. */
export interface TwwItemHowTo {
    readonly summary: string;
    readonly how: string;
}

export const TWW_BACKSTORY: ReadonlyArray<{ readonly id: string } & TwwManualText> = [
    {
        id: 'hero-of-time',
        title: 'A hero in green, long ago',
        summary: 'A man of great evil seizes a kingdom’s golden power, until a boy in green stops him.',
        notes: [
            'Once there was a kingdom with a golden power hidden inside it. A man of great evil took that power for himself and spread darkness over the land.',
            'Then a boy dressed in green turned up out of nowhere, carrying a blade that drives evil back. He locked the dark one away and the light returned. Because he crossed through time to do it, people called him the Hero of Time, and his story was retold until it became a legend.',
        ],
    },
    {
        id: 'the-flood',
        title: 'The hero does not return',
        summary: 'The evil creeps back, the hero never comes, and the kingdom is forgotten.',
        notes: [
            'Years later a strange wind started up, and the evil crept back up from underground. Everyone hoped the Hero of Time would return, but he never did.',
            'Nobody alive can say what became of that kingdom. Its memory faded, and only the legend travelled on, carried by the wind.',
        ],
    },
    {
        id: 'green-clothes',
        title: 'Boys dressed in green',
        summary: 'On one island, boys are dressed in green on reaching adulthood.',
        notes: [
            'On one island, young boys are dressed in green once they reach adulthood. Wearing the colour of the fields, they dream of finding a hero’s blade and striking down evil.',
            'The elders only hope that the boys will grow up with the same courage as the hero of old.',
        ],
    },
];

export const TWW_STORY: Readonly<Record<TwwStoryPart, TwwManualText>> = {
    outset: {
        title: 'Coming of age on Outset Island',
        summary: 'A giant bird carries off Link’s sister, and he sets out with the pirates.',
        notes: [
            'On his birthday Grandma gives Link his green outfit, and his sister Aryll lends him her telescope. Through it he spots a giant bird with a girl in its claws, chased by a pirate ship. A cannon shot makes the bird let go over the forest.',
            'After Orca shows him the basics of the sword, Link enters the woods and finds the girl, a pirate captain named Tetra, stuck in a tree.',
            'Then the bird comes back and takes Aryll instead, having mistaken her for Tetra. Link asks the pirates for a lift, and Grandma hands him the family shield before he sails.',
        ],
    },
    castaway: {
        title: 'Lost at sea',
        summary: 'Link is flung into the sea and picked up by a talking boat with no sail.',
        notes: [
            'The pirates’ ship heads for the Forsaken Fortress, where Aryll is held. Link sneaks in, dodging searchlights and guards, and gets his sword back, but the giant bird snatches him just as he reaches her and hurls him far out over the sea.',
            'A red-bodied boat fishes him out and brings him to Windfall Island. It can speak: it is the King of Red Lions, an expert on the sea. He has no sail, and Zunari on Windfall Island sells one.',
        ],
    },
    'dragon-roost': {
        title: 'The angry dragon of Dragon Roost Island',
        summary: 'Link calms the raging dragon and wins the first pearl.',
        notes: [
            'The boat steers for Dragon Roost Island, where the bird-folk known as the Rito live. Their dragon Valoo has flown into a rage, and Prince Komali cannot get a scale from him to grow his wings.',
            'Medli, who looks after Valoo, climbs up into Dragon Roost Cavern alone, and Link goes after her. Deep inside, a huge creature is clawing at the dragon’s tail.',
            'Once the creature is beaten Valoo calms down, and Komali gives Link Din’s Pearl.',
        ],
    },
    'forest-haven': {
        title: 'A tree in trouble at Forest Haven',
        summary: 'Link rescues a lost Korok and wins the second pearl.',
        notes: [
            'The boat then sails south to Forest Haven, a giant tree where the Koroks live. ChuChus are swarming over the Great Deku Tree, and Makar, who plays the music at the yearly Korok ceremony, has wandered into the Forbidden Woods.',
            'A monster swallowed Makar there. Link frees him, and the Great Deku Tree thanks Link with Farore’s Pearl.',
        ],
    },
    jabun: {
        title: 'The last pearl at Outset Island',
        summary: 'Link finds the water spirit hiding at home and wins the last pearl.',
        notes: [
            'Evil magic has torn apart the island where the water spirit Jabun lived, but Jabun escaped to a cave on Outset Island.',
            'Link sails home, finds Jabun there, and is given Nayru’s Pearl.',
        ],
    },
    tower: {
        title: 'A tower from the sea',
        summary: 'Three pearls raise a tower from the sea, and Link passes its last test.',
        notes: [
            'On the Triangle Islands, a statue on each island takes one of the pearls. Light from the three pearls joins up and a huge building, the Tower of the Gods, comes up out of the water, put there by the gods to test courage.',
            'Link works through its statue puzzles, finds the Hero’s Bow, and faces Gohdan, the final test. When Gohdan gives way, a path opens ahead.',
        ],
    },
    'master-sword': {
        title: 'A sword in the frozen castle',
        summary: 'Beneath the sea, a castle stands frozen in time, until the sword is drawn.',
        notes: [
            'The way opens beneath the waves, onto a castle where everything is frozen, grey and silent. Under it, a statue of a hero watches over a chamber with a sword on a pedestal.',
            'Link draws the Master Sword, and time begins to move again.',
        ],
    },
    'fortress-return': {
        title: 'Back to the fortress, and the truth',
        summary: 'The captives are freed, and the story’s secrets come out.',
        notes: [
            'Link goes back to the Forsaken Fortress. With the pirates’ help, Aryll and the other captive girls are freed while Link fights the giant bird.',
            'Then Ganondorf, the evil from the legend, steps in. The Master Sword turns out to have lost its strength against evil, and he works out that Tetra is Princess Zelda. The Rito and Valoo come to the rescue.',
            'The King of Red Lions carries them back below the sea. This drowned land is Hyrule, which the gods sank to hold Ganondorf back, and the boat’s true self is its king. The two sages whose prayers powered the sword were both slain.',
        ],
    },
    'earth-temple': {
        title: 'A ghost points the way to a harp',
        summary: 'A ghost points Link to a partner, and they enter a temple together.',
        notes: [
            'Conducting the Earth God’s Lyric calls up Laruto, the ghost of the earlier Earth sage. She tells Link to look for whoever carries a harp like hers.',
            'That is Medli, the new Earth sage. Link plays the song to her, and together they go into the Earth Temple.',
        ],
    },
    'wind-temple': {
        title: 'A ghost points the way to a musician',
        summary: 'A second ghost points Link to a partner for a second temple.',
        notes: [
            'Conducting the Wind God’s Aria calls up Fado, the ghost of the earlier Wind sage. He tells Link to find whoever plays an instrument like his.',
            'That is Makar, the new Wind sage. Link plays the song to him, and together they go into the Wind Temple.',
        ],
    },
    'triforce-hunt': {
        title: 'The hunt for the eight shards',
        summary: 'The sword is restored, but the Triforce of Courage lies in pieces at sea.',
        notes: [
            'With its power back, the sword is ready, but the Triforce of Courage, which the Hero of Time once held, shattered into eight shards that now lie on the sea floor.',
            'Link needs Triforce Charts to find them. Tingle can decipher each chart for a fee.',
        ],
    },
    'triforce-whole': {
        title: 'Eight shards become one',
        summary: 'All eight shards join, but the princess is gone and a tower waits.',
        notes: [
            'With all eight shards in hand, the pieces fuse into one Triforce of Courage, and the way back beneath the sea opens.',
            'But Zelda has been taken, and Ganon’s Tower stands waiting.',
        ],
    },
};

const person = (p: TwwPerson): TwwPerson => p;

export const TWW_PEOPLE: readonly TwwPerson[] = [
    person({
        id: 'link',
        title: 'Link',
        metIn: 'outset',
        summary: 'The boy from Outset Island whom you play.',
        where: 'Outset Island, where the game begins.',
        notes: ['He gets his green clothes on the day he comes of age, and sets out to bring his sister back.'],
    }),
    person({
        id: 'grandma',
        title: 'Grandma',
        metIn: 'outset',
        summary: 'Link’s kind, worried grandmother.',
        where: 'Her house on Outset Island.',
        notes: ['She gives Link his green clothes, and the family shield when he leaves.'],
    }),
    person({
        id: 'aryll',
        title: 'Aryll',
        metIn: 'outset',
        summary: 'Link’s sister, who lends him her telescope.',
        where: 'The lookout platform on Outset Island.',
        notes: ['The bird takes her by mistake, thinking she is Tetra.'],
    }),
    person({
        id: 'tetra',
        title: 'Tetra',
        metIn: 'outset',
        summary: 'The young captain of a band of pirates.',
        where: 'Outset Island, in the woods behind the village.',
        notes: ['The crew call her Miss Tetra, and her whims decide who gets aboard.'],
    }),
    person({
        id: 'pirates',
        title: 'Tetra’s pirates',
        metIn: 'outset',
        summary: 'Tetra’s crew, who give Link a ride.',
        where: 'Their ship, moored off Outset Island.',
        notes: ['Gonzo talks with Link on the beach. Niko, the lowest of the crew, sets Link a swinging test below deck.'],
    }),
    person({
        id: 'orca',
        title: 'Orca',
        metIn: 'outset',
        summary: 'An old swordsman who teaches Link how to fight.',
        where: 'The two-storey house near the shore on Outset Island.',
        notes: ['He walks you through each sword move, one drill at a time, before you head into the woods.'],
    }),
    person({
        id: 'tingle',
        title: 'Tingle',
        metIn: 'outset',
        summary: 'A mapmaker whom Link can call for help.',
        where: 'Windfall Island, where he starts out locked in a cell.',
        notes: ['Link can call him with the Tingle Tuner, which works with a Game Boy Advance on a cable.'],
    }),
    person({
        id: 'king-of-red-lions',
        title: 'The King of Red Lions',
        metIn: 'castaway',
        summary: 'A talking boat that carries Link across the sea.',
        where: 'Near Windfall Island, after Link is thrown into the sea.',
        notes: ['He knows the Great Sea well, and acts as Link’s guide.'],
    }),
    person({
        id: 'medli',
        title: 'Medli',
        metIn: 'dragon-roost',
        summary: 'A young Rito who looks after Valoo.',
        where: 'The first room up the ramp inside the Rito’s mountain home on Dragon Roost Island.',
        notes: ['She is a close friend of Prince Komali and worries about him. When the dragon’s rage grows, she heads up Dragon Roost Cavern alone.'],
    }),
    person({
        id: 'komali',
        title: 'Prince Komali',
        metIn: 'dragon-roost',
        summary: 'The Rito prince, who has no wings yet.',
        where: 'His room in the Rito’s mountain home on Dragon Roost Island.',
        notes: ['He cannot get a scale from Valoo, so he cannot grow his adult wings. In thanks, he gives Link Din’s Pearl.'],
    }),
    person({
        id: 'valoo',
        title: 'Valoo',
        metIn: 'dragon-roost',
        summary: 'The dragon who watches over the Rito.',
        where: 'Dragon Roost Island.',
        notes: ['A scale from him helps a young Rito grow adult wings. He speaks only an ancient tongue, so Medli translates for him.'],
    }),
    person({
        id: 'great-deku-tree',
        title: 'The Great Deku Tree',
        metIn: 'forest-haven',
        summary: 'The giant tree that guards a pearl.',
        where: 'Forest Haven.',
        notes: ['ChuChus cling to his bark, and Link must knock them off. He later gives Link the Deku Leaf.'],
    }),
    person({
        id: 'makar',
        title: 'Makar',
        metIn: 'forest-haven',
        summary: 'A young Korok musician.',
        where: 'The Forbidden Woods, beyond Forest Haven.',
        notes: ['He leads the music at the Korok ceremony. He wandered into the woods and was swallowed by a monster.'],
    }),
    person({
        id: 'jabun',
        title: 'Jabun, the water spirit',
        metIn: 'jabun',
        summary: 'A giant fish who guards a pearl.',
        where: 'A hidden cave on Outset Island.',
        notes: ['His own island was torn apart by evil magic, so he fled to safety.'],
    }),
    person({
        id: 'ganondorf',
        title: 'Ganondorf',
        metIn: 'fortress-return',
        summary: 'The great evil of the legend, returned.',
        where: 'The Forsaken Fortress, on Link’s second visit.',
        notes: ['He sent the giant bird to find a girl with long ears, and was the one who ordered Link thrown into the sea.'],
    }),
    person({
        id: 'princess-zelda',
        title: 'Princess Zelda',
        metIn: 'fortress-return',
        summary: 'The princess, hidden in plain sight as Tetra.',
        where: 'She has been with Link all along, as Tetra.',
        notes: ['She is the heir to the drowned kingdom, and she holds the Triforce of Wisdom.'],
    }),
    person({
        id: 'king-of-hyrule',
        title: 'King of Hyrule',
        metIn: 'fortress-return',
        summary: 'The boat’s true self: the last king of a sunken land.',
        where: 'He is the talking boat that has sailed with Link all along.',
        notes: ['His name is Daphnes Nohansen Hyrule. The gods sank his land to hold the evil back.'],
    }),
    person({
        id: 'laruto',
        title: 'Laruto',
        metIn: 'earth-temple',
        summary: 'The ghost of the earlier Earth sage.',
        where: 'She appears when you first conduct the Earth God’s Lyric.',
        notes: ['She prayed to keep the sword’s power alive until Ganondorf’s forces killed her. Her ghost guides Link to the new Earth sage.'],
    }),
    person({
        id: 'fado',
        title: 'Fado',
        metIn: 'wind-temple',
        summary: 'The ghost of the earlier Wind sage.',
        where: 'He appears when you first conduct the Wind God’s Aria.',
        notes: ['He prayed for the sword until Ganondorf’s forces killed him. His ghost guides Link to the new Wind sage.'],
    }),
];

/** The bosses, each named once it is met (conditions.ts's MET), and the common enemies. */
export const TWW_ENEMIES: readonly TwwPerson[] = [
    person({
        id: 'bokoblin',
        title: 'Bokoblin',
        metIn: 'outset',
        summary: 'A pig-faced goblin armed with sticks, swords or shields.',
        where: 'The woods of Outset Island, the first enemies of the game.',
        notes: ['A few sword hits finish one. If a group closes in, use a spin attack.'],
    }),
    person({
        id: 'moblin',
        title: 'Moblin',
        metIn: 'castaway',
        summary: 'A hulking guard with a long spear.',
        where: 'The Forsaken Fortress, where they patrol.',
        notes: ['In the fortress, slip past them by hiding under a barrel whenever one looks your way.'],
    }),
    person({
        id: 'magtail',
        title: 'Magtail',
        metIn: 'dragon-roost',
        summary: 'A fiery centipede that crawls up out of lava.',
        where: 'Dragon Roost Cavern.',
        notes: ['It can only be hurt when it opens its jaws. Throw a water-filled pot at it and it curls into a ball.'],
    }),
    person({
        id: 'chuchu',
        title: 'ChuChu',
        metIn: 'dragon-roost',
        summary: 'A slime that leaves jelly behind.',
        where: 'Dragon Roost Cavern, and many places after it.',
        notes: ['Red, green and blue jelly can be swapped for potions of the same colour.'],
    }),
    person({
        id: 'boko-baba',
        title: 'Boko Baba',
        metIn: 'forest-haven',
        summary: 'A snapping plant that pops out of the ground.',
        where: 'The streams and ledges on the way into Forest Haven.',
        notes: ['It swallows anyone who stands close. Back away, then hit it with a jump attack.'],
    }),
    person({
        id: 'octorok',
        title: 'Octorok',
        metIn: 'forest-haven',
        summary: 'A river creature that spits rocks.',
        where: 'The water on the way into Forest Haven.',
        notes: ['Raise your shield and its own rocks bounce back and knock it out.'],
    }),
    person({
        id: 'gohma',
        title: 'Gohma',
        metIn: 'dragon-roost',
        summary: 'A giant armoured creature clawing at the dragon’s tail.',
        where: 'The last room of Dragon Roost Cavern.',
        notes: ['Latch the Grappling Hook onto the dragon’s tail on the ceiling and hang from it: the tug drops a rock on Gohma’s shell. Three rocks crack it; then hook its eye and slash it.'],
    }),
    person({
        id: 'kalle-demos',
        title: 'Kalle Demos',
        metIn: 'forest-haven',
        summary: 'A huge plant that hangs from the ceiling.',
        where: 'The last room of the Forbidden Woods.',
        notes: ['Cut the vines holding it up with the Boomerang. It drops and opens, so slash the flower inside, then run before it closes on you.'],
    }),
    person({
        id: 'gohdan',
        title: 'Gohdan',
        metIn: 'tower',
        summary: 'A huge head with two floating hands.',
        where: 'The tower’s highest room, up past the statue puzzles.',
        notes: ['Fire arrows at the eye on each hand, then at the eyes on the head. When it falls, throw a bomb into its open mouth.'],
    }),
    person({
        id: 'phantom-ganon',
        title: 'Phantom Ganon',
        metIn: 'master-sword',
        summary: 'A ghostly foe who fires balls of energy.',
        where: 'The Forsaken Fortress, on Link’s second visit.',
        notes: ['Bat each ball back with your sword until it hits him, then rush in and slash.'],
    }),
    person({
        id: 'helmaroc-king',
        title: 'Helmaroc King',
        metIn: 'fortress-return',
        summary: 'The giant armoured bird of the fortress.',
        where: 'The tall tower inside the Forsaken Fortress.',
        notes: ['Run up the winding walkway first. Then sidestep its beak, which sticks in the floor, and strike its helmet with the Skull Hammer until it cracks.'],
    }),
    person({
        id: 'jalhalla',
        title: 'Jalhalla',
        metIn: 'earth-temple',
        summary: 'A huge ghost made of many small Poes.',
        where: 'The deepest room of the Earth Temple.',
        notes: ['Stand in a patch of light and bounce it onto him with the Mirror Shield. When he is stunned, lift him and throw him at the spiked pillars, then cut down the small Poes.'],
    }),
    person({
        id: 'molgera',
        title: 'Molgera',
        metIn: 'wind-temple',
        summary: 'A giant sand worm in a pit of sand.',
        where: 'The sand-filled arena deep in the Wind Temple.',
        notes: ['Hit its tongue with the Hookshot to pull it in close, then slash. Roll aside when it leaps from the sand.'],
    }),
    person({
        id: 'puppet-ganon',
        title: 'Puppet Ganon',
        metIn: 'triforce-whole',
        summary: 'A three-form puppet, the last trial before the final fight.',
        where: 'Ganon’s Tower.',
        notes: ['Cut its cords with the Boomerang, then fire Light Arrows at the glowing blue orb. It changes form twice before it falls.'],
    }),
];

export const TWW_HOW_TO_PLAY: readonly TwwHowTo[] = [
    {
        id: 'controls',
        title: 'The controller',
        summary: 'What each button and stick does.',
        rows: [
            { label: 'Control Stick', detail: 'Moves Link. Push farther to run faster, and run off a ledge to jump.' },
            { label: 'A Button', detail: 'The action button: open, speak, lift, throw and check. The icon at the top right says which.' },
            { label: 'B Button', detail: 'Swings your sword. Hold it and let go for a spin attack.' },
            { label: 'X, Y and Z Buttons', detail: 'Use the items you set to them on the Items screen.' },
            { label: 'L Button', detail: 'Lock on to a target, or swing the camera behind Link. The Options screen sets it to hold or switch.' },
            { label: 'R Button', detail: 'Raise your shield, grab things to push or pull them, or crouch and crawl when your sword is away.' },
            { label: 'C-Stick', detail: 'Moves the camera. It also conducts songs with the Wind Waker.' },
            { label: 'Control Pad', detail: 'Press Up to open your Sea Chart or, in a dungeon, its map.' },
            { label: 'START', detail: 'Pauses the game and opens the Items and Quest Status screens.' },
        ],
    },
    {
        id: 'screens',
        title: 'Pause screens and maps',
        summary: 'Items, Quest Status, saving, and the charts.',
        notes: [
            'START pauses and shows the Items screen. Swap to the Quest Status screen with L and R, and save from either one. Pick an item and press an item button to set it.',
            'The Items screen holds three bags for spoils, bait and deliveries. Quest Status lists the songs you know and your Pieces of Heart. It also has the Options, where you set targeting, rumble and sound.',
            'Control Pad Up opens the Sea Chart, which also lists your Treasure Charts. In a dungeon it opens the Dungeon Map, and a compass adds the treasure chests and boss room.',
        ],
    },
    {
        id: 'hearts',
        title: 'Hearts and magic',
        summary: 'Your health, how to grow it, and the magic meter.',
        notes: [
            'Enemies take hearts from your life gauge. If it empties the game ends. Hearts, fairies and potions fill it back up.',
            'Beating a dungeon’s boss usually leaves a Heart Container, which adds a heart. Gather four Pieces of Heart and you get one more.',
            'Some items spend magic from the magic meter as you use them. Potions and magic pickups refill it.',
        ],
    },
];

/** By catalogue item id: each told once the item is held. */
export const TWW_ITEM_HOW_TO: Readonly<Record<string, TwwItemHowTo>> = {
    telescope: {
        summary: 'Brings far-off things close, from land or from the boat.',
        how: 'Put it on one of your item buttons and press that button to look through it. It is handy at sea for spotting islands.',
    },
    sail: {
        summary: 'Lets the boat catch the wind.',
        how: 'Put it on an item button, then press it while aboard the boat to raise the sail. The yellow arrow shows the wind: you go fastest with the wind behind you and hardly move heading straight into it. Press the button again to furl it.',
    },
    'wind-waker': {
        summary: 'A conductor’s baton for songs that change the world.',
        how: 'Tilt the Control Stick to set the beat (centred, left or right), then push the C-Stick in each note’s direction as the indicator passes the centre. A song’s notes are always on the Quest Status screen.',
    },
    'grappling-hook': {
        summary: 'Swings you across gaps, and hauls up treasure from a boat.',
        how: 'Press its item button to aim in first person, then hook a marked spot or bar and swing. Aboard the boat it turns into a salvage crane: lower it over glowing spots or a chart’s X.',
    },
    'deku-leaf': {
        summary: 'Blows gusts of wind, and glides you through the air.',
        how: 'On the ground, press its button for a gust that stuns enemies and moves things. In the air it glides you, which spends magic. Outdoors, gliding goes farther with the wind behind you.',
    },
};
