import type { Catalogue, Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { hasBeen } from '../flags.js';

/*
 * Ref, in our own words: the pad, how a day goes, the three colours, and the creatures by how each
 * is beaten. The colours are told from the start, for Missions says which of them a part takes; a
 * creature waits until he has been where it lives.
 */

const HOW_TO_PLAY: ReferenceSection = {
    id: 'how_to_play',
    title: 'How to play',
    pad: 'gamecube',
    entries: [
        {
            id: 'controls',
            title: 'The controller',
            summary: 'What each button and stick does.',
            rows: [
                { label: 'Control Stick', detail: 'Walks, and moves the cursor ahead of Olimar.', buttons: ['stick'], short: 'Walk and aim' },
                { label: 'A Button', detail: 'Throws a Pikmin at the cursor: hold to aim, let go to throw. At a sprout, plucks it. With none near, Olimar punches.', buttons: ['A'], short: 'Throw, pluck, punch' },
                { label: 'B Button', detail: 'Whistles: hold it, and every Pikmin in the ring comes to you.', buttons: ['B'], short: 'Whistle' },
                { label: 'X Button', detail: 'Lets everyone go. They stand apart by colour, so this is also how to sort them.', buttons: ['X'], short: 'Let them go' },
                { label: 'C-Stick', detail: 'Sends the whole group that way, to swarm, or to steer it round an edge.', buttons: ['cstick'], short: 'Move the group' },
                { label: 'Y Button', detail: 'Opens the game’s own screen of the area, the parts and the controls.', buttons: ['Y'], short: 'Area and parts' },
                { label: 'L Button', detail: 'Turns the camera behind Olimar.', buttons: ['L'], short: 'Camera behind' },
                { label: 'R Button', detail: 'Brings the camera nearer or farther.', buttons: ['R'], short: 'Zoom' },
                { label: 'Z Button', detail: 'Looks from high above, and back.', buttons: ['Z'], short: 'View from above' },
                { label: 'START', detail: 'Pauses. From here you can also end the day early.', buttons: ['start'], short: 'Pause' },
            ],
        },
        {
            id: 'day',
            title: 'A day',
            summary: 'One day, one area, and everyone home before the sun is down.',
            notes: [
                'Olimar’s air lasts 30 days, and a day begins when you land.',
                'At sunset only the Pikmin in his group or at an Onion come along. Any left elsewhere are lost.',
                'What is done stays done: a wall that is down stays down, and a part carried half way is still there next time.',
                'You may end a day early, but it counts as a whole one.',
            ],
        },
        {
            id: 'carrying',
            title: 'Carrying and growing',
            summary: 'Twice the hands, twice the speed, up to what there is room for.',
            notes: [
                'The two numbers over a load are how many are at it and how many it takes. More than that make it faster.',
                'A pellet gives most seeds at the Onion of its own colour. A beaten creature gives seeds too: it goes to the colour with the most Pikmin at it.',
                'A Pikmin left in the ground grows from leaf to bud to flower, and nectar makes it a flower at once. The further grown, the faster it runs.',
                'No more than 100 can be outside at a time; the rest wait in the Onions.',
                'A part goes the way the game finds for it. If a wall is in that way, they walk in circles: take the wall down first.',
            ],
        },
    ],
};

const COLOURS: ReferenceSection = {
    id: 'colours',
    title: 'The three colours',
    intro: 'What each can do that the others can’t.',
    entries: [
        { id: 'red', title: 'Red Pikmin', summary: 'Fire does nothing to them, and they hit hardest: the ones to fight with.' },
        { id: 'yellow', title: 'Yellow Pikmin', summary: 'Thrown, they fly higher than the others. Only they pick up bomb rocks.', notes: ['Whistle near a bomb rock and one takes it up. Throw it at a stone wall or a creature, and call the rest back.', 'One who carries a bomb rock sets it off when it is let go to work or caught: keep them apart from the group.'] },
        { id: 'blue', title: 'Blue Pikmin', summary: 'Water is nothing to them: the others drown.', notes: ['Blue ones near a drowning Pikmin throw it back to dry land.', 'A bridge that begins in the water, or a wall under it, is theirs to do.'] },
    ],
};

const AREA = { impact: hasBeen('impact-site'), forest: hasBeen('forest-of-hope'), navel: hasBeen('forest-navel'), spring: hasBeen('distant-spring'), trial: hasBeen('final-trial') } as const;
const anyOf = (...any: Condition[]): Condition => ({ any });
const foe = (id: string, title: string, where: string, revealWhen: Condition, summary: string): ReferenceEntry => ({ id, title, summary, where, revealWhen });

const CREATURES: ReferenceSection = {
    id: 'creatures',
    title: 'Creatures',
    intro: 'How each is beaten. More appear as you get to where they live.',
    entries: [
        foe('clamclamp', 'Pearly Clamclamp', 'The Impact Site', AREA.impact, 'It only bites who is inside. Throw a few at what it holds while it is open, and whistle them out before it shuts.'),
        foe('flint-beetle', 'Iridescent Flint Beetle', 'Under stones and in the grass', AREA.impact, 'Harmless, and it runs off after a while. Each hit makes it drop pellets or nectar: throw as fast as you can.'),
        foe('goolix', 'Goolix', 'The Impact Site, on some later days', { all: [AREA.impact, { counter: 'day', gte: 8 }] }, 'A walking puddle. The two bright balls in it are what you hit, the big one above all. It drowns every Pikmin but the blue.'),
        foe('mamuta', 'Mamuta', 'The Impact Site, on some later days', { all: [AREA.impact, { counter: 'day', gte: 8 }] }, 'It minds its own until it is hit. It beats Pikmin into the ground, where they come up again as flowers: pluck them and go on.'),
        foe('dwarf-bulborb', 'Dwarf Bulborb', 'The Forest of Hope', AREA.forest, 'One Pikmin thrown right on its back ends it. A few of them near a big one: beat them first, quietly.'),
        foe('spotty-bulborb', 'Spotty Bulborb', 'The Forest of Hope', AREA.forest, 'It sleeps until you wake it. Come from behind and throw as many as you can on its back; when it shakes them off or turns, call everyone away from its mouth.'),
        foe('sheargrub', 'Sheargrubs', 'The Forest of Hope, and beyond', AREA.forest, 'They come out of the ground in packs. Only the ones with jaws bite. Swarm them with the C-Stick.'),
        foe('cannon-beetle', 'Armored Cannon Beetle', 'The Forest of Hope, the Distant Spring', anyOf(AREA.forest, AREA.spring), 'It draws in air, then spits a boulder straight ahead. Keep to its side and throw a Pikmin at the hole it breathes by: it chokes, lifts its shell, and its back is soft. Its boulders hurt others of its kind too.'),
        foe('snagret', 'Burrowing Snagret', 'The Forest of Hope', AREA.forest, 'A bird’s head on a snake, out of the ground by your feet. Throw at the head while it is stuck or pecks, and call everyone off before it goes down again.'),
        foe('wogpole', 'Wogpole', 'In ponds', anyOf(AREA.forest, AREA.spring), 'Harmless. It flops on dry land, or blue Pikmin catch it in the water.'),
        foe('honeywisp', 'Honeywisp', 'In the air, all over', anyOf(AREA.navel, AREA.spring), 'Throw a Pikmin at it and it drops its nectar. Harmless.'),
        foe('fiery-blowhog', 'Fiery Blowhog', 'The Forest Navel', AREA.navel, 'It breathes fire in front of it. Red Pikmin don’t mind: throw them on its back. Whistle at one that burns to put it out.'),
        foe('wollywog', 'Wollywogs', 'The Forest Navel, the Distant Spring', anyOf(AREA.navel, AREA.spring), 'They jump and come down on the group. Watch the shadow, and run. When it has landed, throw a few and get clear again.'),
        foe('breadbug', 'Breadbug', 'The Forest Navel', AREA.navel, 'It steals what your Pikmin carry. Have more pull the other way: dragged to the ship or an Onion, it is hurt. Throwing at its back does little.'),
        foe('shearwig', 'Shearwig', 'The Forest Navel, the Distant Spring', anyOf(AREA.navel, AREA.spring), 'A sheargrub that takes wing when it is hurt. Swarm it, and wait for it to land.'),
        foe('puffstool', 'Puffstool', 'The Forest Navel', AREA.navel, 'Strike its foot until it falls, then throw everyone on. Up again, it lets out dust that turns Pikmin against you: be gone by then. Hit or whistle at one that is turned.'),
        foe('long-legs', 'Beady Long Legs', 'The Forest Navel', AREA.navel, 'Only the round body can be hurt, and it is high: throw yellow Pikmin. Stay near the middle, and move when a foot lifts. It shakes them off now and then.'),
        foe('spotty-bulbear', 'Spotty Bulbear', 'The Distant Spring', AREA.spring, 'As a bulborb, but tougher and quicker. From behind, asleep, with many flowers; or a bomb rock at its mouth.'),
        foe('dwarf-bulbear', 'Dwarf Bulbear', 'The Distant Spring', AREA.spring, 'A few hits rather than one, and it cries out to the big ones. Take them one by one.'),
        foe('water-dumple', 'Water Dumple', 'The Distant Spring, in water', AREA.spring, 'Slow and nearly blind, with a big mouth. Blue Pikmin on its back, from behind.'),
        foe('snitchbug', 'Swooping Snitchbug', 'The Distant Spring, and the Forest of Hope on later days', anyOf(AREA.forest, AREA.spring), 'It snatches Pikmin and plants them somewhere, as leaves. Nobody dies of it. Throw at it as it swoops low.'),
        foe('puffy-blowhog', 'Puffy Blowhog', 'The Distant Spring', AREA.spring, 'It floats, and blows Pikmin away and their flowers off. Throw from its side: with enough of them on it, it comes down.'),
        foe('smoky-progg', 'Smoky Progg', 'The Distant Spring, up to day 15', AREA.spring, 'It is in the great egg to the south. Leave that be, and nothing happens. Once out it makes for the ship, and its smoke kills at a touch: throw at the head, with nobody behind it.'),
        foe('candypop', 'Candypop Bud', 'The Distant Spring', anyOf(AREA.spring, AREA.trial), 'No enemy: a Pikmin thrown in comes out as a seed of the flower’s own colour. It takes a limited number, then wilts.'),
        foe('emperor', 'Emperor Bulblax', 'The Final Trial', AREA.trial, 'Buried but for its face. When the tongue comes out, let it lick up a bomb rock: it lies stunned, and that is when everyone strikes the face. When it jumps, be well away.'),
    ],
};

export const reference: ReferenceSection[] = [HOW_TO_PLAY, COLOURS, CREATURES];

export const manual: NonNullable<Catalogue['manual']> = {
    sections: [
        { id: 'controls', title: 'Controls', kind: 'controls', ref: HOW_TO_PLAY.id },
        { id: 'colours', title: 'The three colours', kind: 'items', ref: COLOURS.id },
        { id: 'creatures', title: 'Creatures', kind: 'people', ref: CREATURES.id },
    ],
};
