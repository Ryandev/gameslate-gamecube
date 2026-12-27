import type { ReferenceRow } from '@gameslate/sdk';

/*
 * The Ref manual's text (manual.ts wires when each entry shows), in our own words from the
 * sources the commit names, all on the GameCube release; `gameslate-plugin overlap` finds no run
 * of 6 or more words shared with them. Names of people, places, items and enemies only; no game
 * text.
 */

/**
 * A part of the story, in the order the game tells it: Outset Island (the start), then each part
 * from the first moment the save proves.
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

/**
 * Someone the story meets, or an enemy: shown once the part they are first met in is told. A name
 * the pack already holds back (conditions.ts's STORY_NAMES) keeps that gate and takes no metIn.
 */
export interface TwwPerson {
    readonly id: string;
    readonly title: string;
    readonly metIn?: TwwStoryPart;
    readonly summary: string;
    readonly where: string;
    readonly notes?: readonly string[];
}

export interface TwwHowTo {
    readonly id: string;
    readonly title: string;
    readonly summary?: string;
    readonly rows?: readonly ReferenceRow[];
    readonly notes?: readonly string[];
}

/** How to use an item that changes what the buttons do: below level 3, told once it's held. */
export interface TwwItemHowTo {
    readonly summary: string;
    readonly rows: readonly ReferenceRow[];
    readonly notes?: readonly string[];
}

export const TWW_BACKSTORY: ReadonlyArray<{ readonly id: string } & TwwManualText> = [
    {
        id: 'green-clothes',
        title: 'Why Link wears green',
        summary: 'Link’s birthday outfit is a tribute to an old island legend.',
        notes: [
            'Outset Island dresses each boy in green on the day he comes of age, after the hero of an old legend, told below. Link reaches that day as the game opens, which is why Grandma has an outfit ready for him.',
        ],
    },
    {
        id: 'hero-of-time',
        title: 'The Hero of Time',
        summary: 'The boy the islands still tell stories about.',
        notes: [
            'A boy in green who could cross time, he once beat the villain of the legend, a man who had taken a kingdom’s golden power, and sealed him away.',
        ],
    },
    {
        id: 'the-flood',
        title: 'How the legend ends',
        summary: 'The tale ends with the villain loose again and no rescuer.',
        notes: [
            'When the villain came back, the hero didn’t, and his kingdom was lost.',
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
            'He comes to on Windfall Island, pulled from the water by a red boat that can speak. It knows the sea, goes by King of Red Lions, and offers to carry Link, but has no sail; the merchant Zunari, in the island’s town, has one for sale.',
        ],
    },
    'dragon-roost': {
        title: 'The angry dragon of Dragon Roost Island',
        summary: 'Link calms the raging dragon and wins the first pearl.',
        notes: [
            'The Rito of Dragon Roost Island keep the first pearl, and they have a problem: Valoo, the dragon on their peak, is furious, so no one can get near him. Prince Komali needs one of his scales before he can fly, and sulks in his room without it.',
            'Medli, Valoo’s young attendant, sets off to calm him. The winds round the peak are too wild for her to fly up, so Link throws her to the cavern mouth; monsters later lock her in a cage near the top. The cause of the rage is deep inside: a huge creature is clawing at the dragon’s tail.',
            'With the creature dead the dragon settles, and a grateful Komali hands over Din’s Pearl.',
        ],
    },
    'forest-haven': {
        title: 'A tree in trouble at Forest Haven',
        summary: 'Link rescues a lost Korok and wins the second pearl.',
        notes: [
            'The second pearl belongs to the Great Deku Tree, in Forest Haven to the south, home of the little Koroks. Link has to knock the ChuChus off his bark first. Then the Koroks’ yearly ceremony stalls: Makar, who should be playing for it, has strayed into the Forbidden Woods.',
            'A monster in the woods has swallowed him. Once Link cuts him free, Farore’s Pearl is his reward.',
        ],
    },
    jabun: {
        title: 'The last pearl at Outset Island',
        summary: 'Link finds the water spirit hiding at home and wins the last pearl.',
        notes: [
            'The water spirit Jabun lost his home to dark magic, and took shelter in a cave on Outset Island.',
            'Link sails home, finds Jabun there, and is given Nayru’s Pearl.',
        ],
    },
    tower: {
        title: 'A tower from the sea',
        summary: 'Three pearls raise a tower from the sea, and Link passes its last test.',
        notes: [
            'Each pearl goes onto a goddess statue, one on each of the three Triangle Islands. Set all three, and their beams meet; up from the water between them comes the Tower of the Gods, a trial the gods left for anyone claiming courage.',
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
            'Here the secrets come out. The land under the sea is Hyrule, drowned by the gods long ago to trap Ganondorf, the evil from the legend. The talking boat was its king all along, and Tetra is Princess Zelda.',
            'It begins as a rescue: Link storms the Forsaken Fortress and fights the giant bird, while Tetra’s crew get Aryll and the other girls out. Ganondorf is waiting, and the new sword does nothing to him. Valoo and the Rito swoop in and get the pair away.',
            'Back beneath the waves the king explains why the blade failed. Its strength came from two sages’ prayers, and those prayers have stopped: both sages are dead.',
        ],
    },
    'earth-temple': {
        title: 'A ghost points the way to a harp',
        summary: 'A ghost points Link to a partner, and they enter a temple together.',
        notes: [
            'Conducting the Earth God’s Lyric calls up Laruto, the ghost of the earlier Earth sage. She tells Link to look for whoever carries a harp like hers.',
            'Someone Link has already met on his travels fits her words. Finding them and playing the song to them is what opens the way into the Earth Temple.',
        ],
    },
    'wind-temple': {
        title: 'A ghost points the way to a musician',
        summary: 'A second ghost points Link to a partner for a second temple.',
        notes: [
            'Conducting the Wind God’s Aria calls up Fado, the ghost of the earlier Wind sage. He tells Link to find whoever plays an instrument like his.',
            'Someone Link has already met on his travels fits his words. Finding them and playing the song to them is what opens the way into the Wind Temple.',
        ],
    },
    'triforce-hunt': {
        title: 'The hunt for the eight shards',
        summary: 'The sword is restored, but the Triforce of Courage lies in pieces at sea.',
        notes: [
            'The sages have done their work and the sword shines again, but one thing is still missing. Link must rebuild the Triforce of Courage, the Hero of Time’s own piece; it lies broken in eight shards across the sea floor.',
            'The shards are marked on Triforce Charts written in a code only Tingle can read, and he charges for each one.',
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
        title: 'Tingle, the mapmaker',
        metIn: 'castaway',
        summary: 'An odd fellow with a map stall, whom Link can call for help.',
        where: 'Windfall Island, where he starts out locked in a cell.',
        notes: ['Plug a Game Boy Advance into the GameCube by cable and the Tingle Tuner puts him on call.'],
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
        notes: ['Until the dragon calms down, Komali can’t earn the scale a Rito needs before flying. In thanks, he gives Link Din’s Pearl.'],
    }),
    person({
        id: 'valoo',
        title: 'Valoo',
        metIn: 'dragon-roost',
        summary: 'The dragon who watches over the Rito.',
        where: 'Dragon Roost Island.',
        notes: ['Each young Rito needs one of his scales before they can fly. Medli is the only one who understands what he says.'],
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
        notes: ['Dark magic wrecked the place he lived, so he moved somewhere safer.'],
    }),
    person({
        id: 'ganondorf',
        title: 'Ganondorf',
        summary: 'The great evil of the legend, returned.',
        where: 'The Forsaken Fortress, on Link’s second visit.',
        notes: ['He sent the giant bird to find a girl with long ears, and was the one who ordered Link thrown into the sea.'],
    }),
    person({
        id: 'princess-zelda',
        title: 'Princess Zelda',
        summary: 'The princess, hidden in plain sight as Tetra.',
        where: 'She has been with Link all along, as Tetra.',
        notes: ['She is the heir to the drowned kingdom, and she holds the Triforce of Wisdom.'],
    }),
    person({
        id: 'king-of-hyrule',
        title: 'King of Hyrule',
        summary: 'The boat’s true self: the last king of a sunken land.',
        where: 'He is the talking boat that has sailed with Link all along.',
        notes: ['His name is Daphnes Nohansen Hyrule. The gods sank his land to hold the evil back.'],
    }),
    person({
        id: 'laruto',
        title: 'Laruto',
        summary: 'The ghost of the earlier Earth sage.',
        where: 'She appears when you first conduct the Earth God’s Lyric.',
        notes: ['Her prayers were part of what kept the sword strong, and Ganondorf’s monsters murdered her. Her ghost now points Link to whoever must take her place.'],
    }),
    person({
        id: 'fado',
        title: 'Fado',
        summary: 'The ghost of the earlier Wind sage.',
        where: 'His ghost shows itself the first time you conduct the Wind God’s Aria.',
        notes: ['Ganondorf killed him as well, which cut off the sword’s second source of power. He returns as a ghost to show Link the heir to his task.'],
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
        summary: 'A big pig-faced brute who fights with a spear.',
        where: 'The Forsaken Fortress, where they patrol.',
        notes: ['In the fortress, slip past them by hiding under a barrel whenever one looks your way.'],
    }),
    person({
        id: 'magtail',
        title: 'Magtail',
        metIn: 'dragon-roost',
        summary: 'A fiery centipede that crawls up out of lava.',
        where: 'Dragon Roost Cavern.',
        notes: ['Strike it and it rolls up tight for a moment; a parry when your sword flashes finishes it.'],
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
        summary: 'A giant armoured creature clawing at the dragon’s tail.',
        where: 'The last room of Dragon Roost Cavern.',
        notes: ['The dragon’s tail pokes through the roof: swing from it on the Grappling Hook, and your weight shakes a rock loose onto Gohma’s back. Three rocks break the armour; then pull in its eye with the hook and cut it.'],
    }),
    person({
        id: 'kalle-demos',
        title: 'Kalle Demos',
        summary: 'A huge plant that hangs from the ceiling.',
        where: 'The last room of the Forbidden Woods.',
        notes: ['Throw the Boomerang through the vines it hangs from. It drops and opens, so slash the flower inside, then run before it closes on you.'],
    }),
    person({
        id: 'gohdan',
        title: 'Gohdan',
        summary: 'A huge head with two floating hands.',
        where: 'The tower’s highest room, up past the statue puzzles.',
        notes: ['Shoot each hand in the eye on its palm, then shoot the head’s two eyes. Once it drops, a bomb in the mouth does the damage.'],
    }),
    person({
        id: 'phantom-ganon',
        title: 'Phantom Ganon',
        summary: 'A ghostly foe who fires balls of energy.',
        where: 'The Forsaken Fortress, on Link’s second visit.',
        notes: ['Bat each ball back with your sword until it hits him, then rush in and slash.'],
    }),
    person({
        id: 'helmaroc-king',
        title: 'Helmaroc King',
        summary: 'The giant armoured bird of the fortress.',
        where: 'The tall tower inside the Forsaken Fortress.',
        notes: ['Climb the spiral walkway to the top. Dodge a peck and its beak sticks fast in the boards: that is your chance to pound the mask with the Skull Hammer, again and again until it breaks.'],
    }),
    person({
        id: 'jalhalla',
        title: 'Jalhalla',
        summary: 'A huge ghost made of many small Poes.',
        where: 'The deepest room of the Earth Temple.',
        notes: ['Catch a sunbeam on the Mirror Shield and turn it on him until he goes solid. Toss the stunned ghost onto a spike to scatter it, then cut down the small Poes.'],
    }),
    person({
        id: 'molgera',
        title: 'Molgera',
        summary: 'A giant sand worm in a pit of sand.',
        where: 'The sand-filled arena deep in the Wind Temple.',
        notes: ['When its tongue comes out, Hookshot it: that drags the worm close enough for sword cuts. Roll aside when it leaps from the sand.'],
    }),
    person({
        id: 'puppet-ganon',
        title: 'Puppet Ganon',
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
            { label: 'Control Stick', detail: 'Moves Link. Push farther to run faster, and run off a ledge to jump.', buttons: ['stick'], short: 'Move' },
            { label: 'A Button', detail: 'The action button: open, speak, lift, throw and check. The icon at the top right says which.', buttons: ['A'], short: 'Open, speak, lift, throw, check' },
            { label: 'B Button', detail: 'Swings your sword.', buttons: ['B'], short: 'Swing your sword' },
            { label: 'X, Y and Z Buttons', detail: 'Use the items you set to them on the Items screen.', buttons: ['X', 'Y', 'Z'], short: 'Use an item' },
            { label: 'L Button', detail: 'Lock on to a target. The Options screen sets it to hold or switch.', buttons: ['L'], short: 'Lock on' },
            { label: 'L Button, with no target', detail: 'Swing the camera behind Link.', buttons: ['L'], short: 'Camera behind Link' },
            { label: 'R Button', detail: 'Raise your shield.', buttons: ['R'], short: 'Raise your shield' },
            { label: 'R Button, at something you can push', detail: 'Grab it to push or pull it.', buttons: ['R'], when: ['at the right spot'], short: 'Grab, to push or pull' },
            { label: 'C-Stick', detail: 'Moves the camera.', buttons: ['cstick'], short: 'Move the camera' },
            { label: 'Control Pad', detail: 'Press Up to open your Sea Chart or, in a dungeon, its map.', buttons: ['dpad'], short: 'Sea Chart or dungeon map' },
            { label: 'START', detail: 'Pauses the game and opens the Items and Quest Status screens.', buttons: ['start'], short: 'Pause, open Items' },
        ],
    },
    {
        id: 'moves',
        title: 'Moves',
        summary: 'What Link can do, and how. The button’s icon says which he would do now.',
        rows: [
            { label: 'Roll', detail: 'A while you run. Roll into a tree or a wall and what’s up there may fall.', buttons: ['A'], when: ['running'] },
            { label: 'Jump attack', detail: 'Hold L to lock on, sword drawn, and press A: a leap that hits hard.', buttons: ['A'], with: ['L'], when: ['in battle'] },
            { label: 'Back-flip', detail: 'Hold L to lock on, pull the stick back and press A to jump clear.', buttons: ['A'], with: ['L'], when: ['with a direction'] },
            { label: 'Side-hop', detail: 'Hold L to lock on, push the stick to one side and press A to go round a foe.', buttons: ['A'], with: ['L'], when: ['with a direction'] },
            { label: 'Parry', detail: 'Hold L to lock on, sword drawn. When the A icon flashes, press A: Link slips past the blow and strikes back.', buttons: ['A'], with: ['L'], when: ['in battle'] },
            { label: 'Spin attack', detail: 'Hold B, then let go: a sweep all round you.', buttons: ['B'], when: ['held'] },
            { label: 'Quick spin', detail: 'Turn the stick right round once and press B: a spin with no wait.', buttons: ['B'], when: ['with a direction'] },
            { label: 'Put your sword away', detail: 'A while you stand still.', buttons: ['A'], when: ['standing still'] },
            { label: 'Crouch and crawl', detail: 'With nothing in your hands, hold R, then use the stick to crawl through a low gap.', buttons: ['R'], when: ['held'] },
            { label: 'Sidle along a wall', detail: 'Face away from a drop with your nose to the wall and press A, then edge along with the stick.', buttons: ['A'], when: ['at the right spot'], short: 'Sidle along a wall' },
            { label: 'Climb up', detail: 'A at the foot of a ledge Link can reach. Ladders and vines he climbs as you walk into them.', buttons: ['A'], when: ['at the right spot'], short: 'Climb a ledge' },
            { label: 'Drop down', detail: 'A while Link hangs from an edge, a ladder or vines.', buttons: ['A'], when: ['at the right spot'], short: 'Drop from an edge' },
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
        rows: [
            { label: 'How', detail: 'Put it on one of your item buttons and press that button to look through it. It is handy at sea for spotting islands.', buttons: ['X', 'Y', 'Z'] },
        ],
    },
    sail: {
        summary: 'Lets the boat catch the wind.',
        rows: [
            { label: 'How', detail: 'Put it on an item button, then press it while aboard the boat to raise the sail. Keep the boat pointing the way the yellow wind arrow points for full speed; turned against the wind, it barely crawls. Press the button again to furl it.', buttons: ['X', 'Y', 'Z'] },
        ],
    },
    'wind-waker': {
        summary: 'A conductor’s baton for songs that change the world.',
        rows: [
            { label: 'Set the beat', detail: 'Tilt the Control Stick: centred, left or right.', buttons: ['stick'], short: 'Set a song’s beat' },
            { label: 'Play the notes', detail: 'Push the C-Stick in each note’s direction as the indicator passes the centre.', buttons: ['cstick'], short: 'Play a song’s notes' },
        ],
        notes: ['Forgot a song? Quest Status lists each one’s beats.'],
    },
    'grappling-hook': {
        summary: 'Swings you across gaps, and hauls up treasure from a boat.',
        rows: [
            { label: 'How', detail: 'Press its item button to aim in first person, then hook a marked spot or bar and swing. Aboard the boat it turns into a salvage crane: lower it over glowing spots or a chart’s X.', buttons: ['X', 'Y', 'Z'] },
        ],
    },
    'deku-leaf': {
        summary: 'Blows gusts of wind, and glides you through the air.',
        rows: [
            { label: 'On the ground', detail: 'Press its button for a gust that stuns enemies and moves things.', buttons: ['X', 'Y', 'Z'], short: 'Blow a gust of wind' },
            { label: 'In the air', detail: 'Press its button to glide, which spends magic. Outdoors, gliding goes farther with the wind behind you.', buttons: ['X', 'Y', 'Z'], when: ['in the air'], short: 'Glide' },
        ],
    },
};
