import type { Catalogue, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { ICON, YOSHI_ITEM } from '../icons.js';
import { nozzleMet, sinceYoshi } from './conditions.js';
import { CREATURE_LIST } from './creature-notes.js';
import { ON_SCREEN, SOMETIMES } from './screen.js';
import { BACKSTORY, PEOPLE, STORY } from './story.js';
import { WAYS_ON } from './ways-on.js';

/*
 * The Manual, in our own words: the pad, the moves and the nozzles; the story, the screen and the
 * enemies are in files of their own.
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
                { label: 'Control Stick', detail: 'Moves Mario: a little way to walk, all the way to run.', buttons: ['stick'], short: 'Move' },
                { label: 'A Button', detail: 'Jumps. In water, swims up.', buttons: ['A'], short: 'Jump, swim' },
                { label: 'B Button', detail: 'Talks to people, picks things up and throws them, and pulls what can be pulled.', buttons: ['B'], short: 'Talk, pick up, throw' },
                { label: 'B Button, while you run', detail: 'Dives onto his belly. On wet ground he slides fast.', buttons: ['B'], when: ['running'], short: 'Dive and slide' },
                { label: 'R Button', detail: 'Sprays. Press lightly to spray as you run; press all the way to stand still and aim with the stick.', buttons: ['R'], short: 'Spray' },
                { label: 'R Button, in water', detail: 'Fills the tank.', buttons: ['R'], when: ['in water'], short: 'Fill the tank' },
                { label: 'X Button', detail: 'Swaps the Squirt Nozzle and the other one he carries. On Yoshi, gets off.', buttons: ['X'], short: 'Swap nozzles' },
                { label: 'Y Button', detail: 'Looks from over Mario’s shoulder, to aim up or far away.', buttons: ['Y'], short: 'Look closely' },
                { label: 'L Button', detail: 'Turns the camera behind Mario.', buttons: ['L'], short: 'Camera behind Mario' },
                { label: 'L Button, in the air', detail: 'Ground pound.', buttons: ['L'], when: ['in the air'], short: 'Ground pound' },
                { label: 'C-Stick', detail: 'Turns the camera and brings it nearer or farther.', buttons: ['cstick'], short: 'Move the camera' },
                { label: 'Z Button', detail: 'Opens the guide book: the island’s map and what you have found in each place.', buttons: ['Z'], short: 'Guide book' },
                { label: 'START', detail: 'Pauses. In a course, this is also the way back to the plaza.', buttons: ['start'], short: 'Pause' },
            ],
        },
        {
            id: 'health',
            title: 'Health, coins and lives',
            summary: 'Eight parts of health, and what fills it.',
            notes: [
                'A coin gives back one part of your health; a red or a blue one gives two. Under water the same meter is your air, and coins fill that too.',
                'Fifty coins in one visit give a life. A hundred bring out a Shine Sprite, one in each course and one in the plaza.',
                'You keep Shine Sprites and blue coins for good. Gold and red coins are gone when you leave.',
            ],
        },
        {
            id: 'episodes',
            title: 'Episodes and Shine Sprites',
            summary: 'Seven courses, and you may take them in the order you like.',
            notes: [
                'Each course has eight episodes, one after the other. The Shine Sprite of one opens the next, and you can choose any earlier one again: people, enemies and blue coins differ in each.',
                'The end of the story asks for the seventh episode of all seven courses.',
                'A course has eleven Shine Sprites: its episodes’ eight, one for 100 coins, and two more.',
            ],
        },
    ],
};

/* the buttons stand apart from the words, which go on from them */
const move = (id: string, title: string, sequence: string[], summary: string): ReferenceEntry => ({ id: `move-${id}`, title, sequence, summary });
const MOVES: ReferenceSection = {
    id: 'moves',
    title: 'Jumps and moves',
    intro: 'Ways to get higher and farther. Hover at the top of any of them to go farther still.',
    entries: [
        move('triple', 'Triple jump', ['A Button', 'A Button', 'A Button'], 'Keep running, and jump again each time he lands. The third is the highest.'),
        move('somersault', 'Side somersault', ['Control Stick the other way', 'A Button'], 'Run one way, then turn back sharply as you jump: high, with no run-up.'),
        move('spin', 'Spin jump', ['Control Stick right round', 'A Button'], 'He goes high and comes down slowly.'),
        move('wall', 'Wall kick', ['A Button', 'A Button'], 'Jump at a wall, and again as he slides down it. Between two walls, keep going.'),
        move('spin-spray', 'Spin and spray', ['Spin jump', 'R Button'], 'Washes everything round you.'),
        move('dive', 'Dive', ['B Button'], 'While you run. On wet ground he slides fast.'),
        move('pound', 'Ground pound', ['L Button'], 'In the air. He comes straight down, hard.'),
        move('climb', 'Climb and swing', ['A Button'], 'Under a grate, to hang from it. On a rope, as it springs back, to go higher.'),
    ],
};

const NOZZLES: ReferenceSection = {
    id: 'nozzles',
    title: 'Nozzles',
    intro: 'FLUDD carries the Squirt Nozzle and one more. A box gives you the other in place of the one you have.',
    entries: [
        { id: 'squirt', title: 'Squirt Nozzle', icon: ICON.squirt, summary: 'Washes slime, wakes people up, stuns enemies and turns wheels. A light press lets you run as you spray.', where: 'Always on.' },
        { id: 'hover', title: 'Hover Nozzle', icon: ICON.hover, summary: 'Holds Mario up for a moment, to cross a gap or put a landing right. It wets what is under him as well.', where: 'Blue boxes. You start with it.' },
        { id: 'rocket', title: 'Rocket Nozzle', icon: ICON.rocket, summary: 'Hold the spray button until it goes: a blast straight up. It works in the air and under water too, and takes a good part of the tank.', where: 'Red boxes.', revealWhen: nozzleMet('rocket') },
        { id: 'turbo', title: 'Turbo Nozzle', icon: ICON.turbo, summary: 'A dash across ground or water, fast enough to break through doors. Jump during it to fly far.', where: 'Grey boxes.', revealWhen: nozzleMet('turbo') },
        { id: 'yoshi', title: 'Yoshi', icon: YOSHI_ITEM, summary: 'Eats enemies and fruit, flutters when you hold the jump button, and spits juice that clears orange slime, which water can’t. He vanishes in deep water and when his juice runs out, so keep him fed.', notes: ['Bananas and coconuts turn him pink, pineapples and papayas orange, durians and peppers purple. A sprayed fish becomes a block: a pink one rises, a purple one goes sideways and an orange one stays where it is.'], where: 'An egg wants the fruit shown over it.', revealWhen: sinceYoshi },
    ],
};

export const reference: ReferenceSection[] = [HOW_TO_PLAY, MOVES, SOMETIMES, NOZZLES, WAYS_ON, STORY, BACKSTORY, PEOPLE];

export const manual: NonNullable<Catalogue['manual']> = {
    sections: [
        { id: 'story', title: 'Story', kind: 'story', ref: BACKSTORY.id, soFar: STORY.id },
        { id: 'people', title: 'People', kind: 'people', ref: PEOPLE.id },
        { id: 'controls', title: 'Controls', kind: 'controls', ref: HOW_TO_PLAY.id },
        { id: 'moves', title: 'Moves', kind: 'moves', ref: MOVES.id },
        ON_SCREEN,
        { id: SOMETIMES.id, title: SOMETIMES.title, kind: 'items', ref: SOMETIMES.id },
        { id: 'nozzles', title: 'Nozzles', kind: 'items', ref: NOZZLES.id },
        { id: WAYS_ON.id, title: WAYS_ON.title, kind: 'obstacles', ref: WAYS_ON.id },
        { id: 'enemies', title: 'Enemies', kind: 'bestiary', ref: CREATURE_LIST.id },
    ],
};
