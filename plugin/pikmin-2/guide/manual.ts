import type { Catalogue, Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { SURPRISES } from '../creatures.js';
import { caveFlag, hasBeen, hasMet, seenFlag, sprayFlag } from '../flags.js';
import { AREAS } from '../stages.js';
import { FOES, SURPRISE_NOTES, type Foe } from './creature-notes.js';

/*
 * Ref, in our own words: the pad, how a day and a cave go, the colours, and the creatures. The two
 * colours that have no Onion are told of once he has met them, and so is a spray once the ship
 * makes it.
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
                { label: 'Control Stick', detail: 'Walks, and moves the cursor ahead of you.', buttons: ['stick'], short: 'Walk and aim' },
                { label: 'A Button', detail: 'Throws a Pikmin at the cursor. At a sprout, plucks it; at an Onion, a hole or a geyser, goes in or calls Pikmin. With none near, you punch.', buttons: ['A'], short: 'Throw, pluck, enter, punch' },
                { label: 'B Button', detail: 'Whistles: hold it, and every Pikmin in the ring comes to you. It also puts out one that burns.', buttons: ['B'], when: ['held'], short: 'Whistle' },
                { label: 'X Button', detail: 'Lets everyone go. They stand apart by colour, so this is also how to sort them.', buttons: ['X'], short: 'Let them go' },
                { label: 'Y Button', detail: 'Changes to the other captain, once you are both up and about.', buttons: ['Y'], short: 'The other captain' },
                { label: 'C-Stick', detail: 'Sends the whole group that way, to swarm, or to steer it round an edge.', buttons: ['cstick'], short: 'Move the group' },
                { label: 'L Button', detail: 'Brings the camera behind you.', buttons: ['L'], short: 'Camera behind you' },
                { label: 'R Button', detail: 'Brings the camera nearer or farther.', buttons: ['R'], short: 'Zoom' },
                { label: 'Z Button', detail: 'Looks from high above, and back.', buttons: ['Z'], short: 'View from above' },
                { label: 'START', detail: 'Opens the game’s own map, the ship and the way out of a day or a cave.', buttons: ['start'], short: 'Map and menu' },
            ],
        },
        {
            id: 'day',
            title: 'A day',
            summary: 'One area a day, and as many days as you like.',
            notes: [
                'At sunset only the Pikmin in your group or at an Onion or the ship come along. Any left elsewhere are lost.',
                'What is done stays done: a gate that is down stays down, a bridge stays built.',
                'With two captains you can do two things at once: leave one with a group, and change over.',
            ],
        },
        {
            id: 'carrying',
            title: 'Carrying and growing',
            summary: 'Twice the hands, twice the speed, up to what there is room for.',
            notes: [
                'The two numbers over a load are how many are at it and how many it takes. More than that make it faster.',
                'Above ground treasures go to the ship, and pellets and beaten creatures to an Onion, for seeds. Down a cave all of it goes to the pod, for Pokos.',
                'A Pikmin left in the ground grows from leaf to bud to flower, and nectar makes it a flower at once. The further grown, the faster it runs.',
                'No more than 100 can be outside at a time.',
            ],
        },
        {
            id: 'caves',
            title: 'Down a cave',
            summary: 'No sun, no clock, no Onion: whom you take in is all you have.',
            notes: [
                'The day stands still while you are down there.',
                'The game saves at each new sublevel, so a bad one can be tried again.',
                'A treasure counts as found as soon as the pod has it. Its Pokos, and the count for the cave, come once you are out again, by a geyser.',
                'Give up half way, or lose both captains or every Pikmin, and what the pod holds is lost.',
                'Each sublevel is laid out anew every time; what is on it stays the same.',
                'Before you go in, see in Missions what waits there and whom to bring.',
            ],
        },
    ],
};

const COLOURS: ReferenceSection = {
    id: 'colours',
    title: 'Pikmin and sprays',
    intro: 'What each can do that the others can’t.',
    entries: [
        { id: 'red', title: 'Red Pikmin', summary: 'Fire does nothing to them, and they hit hard: the ones to fight with.' },
        { id: 'yellow', title: 'Yellow Pikmin', summary: 'Electricity does nothing to them, and thrown they fly higher than the others.', notes: ['Electric gates are theirs alone.'] },
        { id: 'blue', title: 'Blue Pikmin', summary: 'Water is nothing to them: the others drown.', notes: ['What stands in the water, a clog above all, is theirs to do.'] },
        { id: 'purple', title: 'Purple Pikmin', summary: 'Each is as strong and as heavy as ten, but slow.', notes: ['Thrown on a creature, they can stun it.', 'They live in the ship, and only flowers in caves make more.'], revealWhen: hasMet('purple') },
        { id: 'white', title: 'White Pikmin', summary: 'Poison gas does nothing to them, and they are the fastest.', notes: ['Only they find what is wholly in the ground.', 'A creature that eats one is poisoned by it.', 'They live in the ship, and only flowers in caves make more.'], revealWhen: hasMet('white') },
        { id: 'spicy', title: 'Ultra-spicy spray', summary: 'Press Down on the Control Pad: your group runs and fights far better for a while.', notes: ['The ship makes one from ten red berries.'], revealWhen: { flag: sprayFlag('spicy') } },
        { id: 'bitter', title: 'Ultra-bitter spray', summary: 'Press Up on the Control Pad, close to a creature: it turns to stone for a while.', notes: ['The ship makes one from ten purple berries.', 'One that breaks as stone leaves nothing to carry but what it held.'], revealWhen: { flag: sprayFlag('bitter') } },
    ],
};

const PLACES = AREAS.flatMap(({ id, folder, caves }) => [{ code: folder, been: hasBeen(id) }, ...caves.map(c => ({ code: c.code, been: { flag: caveFlag(c.id) } }))]);

const ordinary = ({ id, title, lives, how }: Foe): ReferenceEntry => {
    const codes = lives.split(' ');
    const any: Condition[] = PLACES.filter(p => codes.includes(p.code)).map(p => p.been);
    return { id, title, summary: how, revealWhen: { any } };
};

const CREATURES: ReferenceSection = {
    id: 'creatures',
    title: 'Creatures',
    intro: 'How each is beaten. More appear as you get to where they live, or meet them.',
    entries: [...FOES.map(ordinary), ...SURPRISES.map(({ id }): ReferenceEntry => ({ id, title: SURPRISE_NOTES[id].title, summary: SURPRISE_NOTES[id].how, revealWhen: { flag: seenFlag(id) } }))],
};

export const reference: ReferenceSection[] = [HOW_TO_PLAY, COLOURS, CREATURES];

export const manual: NonNullable<Catalogue['manual']> = {
    sections: [
        { id: 'controls', title: 'Controls', kind: 'controls', ref: HOW_TO_PLAY.id },
        { id: 'colours', title: 'Pikmin and sprays', kind: 'items', ref: COLOURS.id },
        { id: 'creatures', title: 'Creatures', kind: 'people', ref: CREATURES.id },
    ],
};
