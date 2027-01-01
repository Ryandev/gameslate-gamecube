import type { Catalogue, ReferenceSection } from '@mabelguide/sdk';
import { CREATURES } from './creature-notes.js';
import { MOVES, ON_SCREEN } from './screen.js';
import { BACKSTORY, PEOPLE, STORY } from './story.js';
import { WAY_ON } from './way-on.js';

/*
 * Ref, in our own words: the pad, how a day goes, the moves, the screen and the three colours. Those
 * are told from the start, for Missions says which of them a part takes.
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
                { label: 'A Button', detail: 'Throws a Pikmin at the cursor; keep it down to aim first. At a sprout, plucks it; under an Onion, opens it. With none near, Olimar punches.', buttons: ['A'], short: 'Throw, pluck, punch' },
                { label: 'B Button', detail: 'Whistles: hold it, and every Pikmin in the ring comes to you.', buttons: ['B'], when: ['held'], short: 'Whistle' },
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
                'The ship has lost 30 parts. It needs 25 of them to fly home, by the end of day 30. The other five it can do without: Missions says so at each, and lists them apart.',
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
                'Of the two numbers over a load, the upper one is how many it takes, the lower how many are at it. More than it takes make it faster.',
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

export const reference: ReferenceSection[] = [HOW_TO_PLAY, MOVES, ON_SCREEN, COLOURS, WAY_ON, BACKSTORY, STORY, PEOPLE];

export const manual: NonNullable<Catalogue['manual']> = {
    sections: [
        { id: 'controls', title: 'Controls', kind: 'controls', ref: HOW_TO_PLAY.id },
        { id: 'moves', title: 'Moves', kind: 'moves', ref: MOVES.id },
        { id: 'on_screen', title: 'On the screen', kind: 'items', ref: ON_SCREEN.id },
        { id: 'colours', title: 'The three colours', kind: 'items', ref: COLOURS.id },
        { id: WAY_ON.id, title: WAY_ON.title, kind: 'obstacles', ref: WAY_ON.id },
        { id: 'creatures', title: 'Creatures', kind: 'bestiary', ref: CREATURES.id },
        { id: 'story', title: 'Story', kind: 'story', ref: BACKSTORY.id, soFar: STORY.id },
        { id: 'people', title: 'Who is who', kind: 'people', ref: PEOPLE.id },
    ],
};
