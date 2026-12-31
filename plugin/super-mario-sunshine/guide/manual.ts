import type { Catalogue, Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { ICON } from '../icons.js';
import { AREA } from '../stages.js';
import { allChasesWon } from './walkthrough.js';
import { beenTo, episodeOpen, nozzleMet, squareCleaned, yoshiFound } from './conditions.js';

/*
 * Ref, in our own words: the pad, the moves, the nozzles, and every enemy with how it is beaten. An
 * enemy waits until the player can have met it, a boss until its episode is open.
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
            id: 'moves',
            title: 'Jumps and moves',
            summary: 'Ways to get higher and farther. Hover at the top of any of them to go farther still.',
            rows: [
                { label: 'Triple jump', detail: 'Keep running and press A as he lands, twice. The third is the highest.', buttons: ['A'], when: ['running'] },
                { label: 'Side somersault', detail: 'Run one way, push the stick the other way and press A: high, with no run-up.', buttons: ['A'], when: ['with a direction'] },
                { label: 'Spin jump', detail: 'Turn the stick right round and press A. He goes high and comes down slowly.', buttons: ['A'] },
                { label: 'Wall kick', detail: 'Jump at a wall and press A as he slides down it. Between two walls, keep going.', buttons: ['A'], when: ['in the air'] },
                { label: 'Spin and spray', detail: 'Press R during a spin jump to wash everything round you.', buttons: ['R'], when: ['in the air'] },
                { label: 'Climb and swing', detail: 'Press A under a grate to hang from it. On a rope, press A as it springs back to go higher.', buttons: ['A'], when: ['at the right spot'] },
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

const NOZZLES: ReferenceSection = {
    id: 'nozzles',
    title: 'Nozzles',
    intro: 'FLUDD carries the Squirt Nozzle and one more. A box gives you the other in place of the one you have.',
    entries: [
        { id: 'squirt', title: 'Squirt Nozzle', icon: ICON.squirt, summary: 'Washes slime, wakes people up, stuns enemies and turns wheels. A light press lets you run as you spray.', where: 'Always on.' },
        { id: 'hover', title: 'Hover Nozzle', icon: ICON.hover, summary: 'Holds Mario up for a moment, to cross a gap or put a landing right. It wets what is under him as well.', where: 'Blue boxes. You start with it.' },
        { id: 'rocket', title: 'Rocket Nozzle', icon: ICON.rocket, summary: 'Hold the spray button until it goes: a blast straight up. It works in the air and under water too, and takes a good part of the tank.', where: 'Red boxes.', revealWhen: nozzleMet('rocket') },
        { id: 'turbo', title: 'Turbo Nozzle', icon: ICON.turbo, summary: 'A dash across ground or water, fast enough to break through doors. Jump during it to fly far.', where: 'Grey boxes.', revealWhen: nozzleMet('turbo') },
        { id: 'yoshi', title: 'Yoshi', summary: 'Eats enemies and fruit, flutters when you hold the jump button, and spits juice that clears orange slime, which water can’t. He vanishes in deep water and when his juice runs out, so keep him fed.', notes: ['Bananas and coconuts turn him pink, pineapples and papayas orange, durians and peppers purple. A sprayed fish becomes a block: a pink one rises, a purple one goes sideways and an orange one stays where it is.'], where: 'An egg wants the fruit shown over it.', revealWhen: yoshiFound },
    ],
};

const course = { bianco: 0, ricco: 1, gelato: 2, pinna: 3, sirena: 4, noki: 5, pianta: 6 } as const;
type CourseId = keyof typeof course;
const open = (id: CourseId, episode = 1): Condition => episodeOpen(course[id], AREA[id], episode);
const foe = (id: string, title: string, summary: string, where: string, revealWhen?: Condition): ReferenceEntry => ({ id, title, summary, where, ...(revealWhen ? { revealWhen } : {}) });

const ENEMIES: ReferenceSection = {
    id: 'enemies',
    title: 'Enemies',
    intro: 'How each one is beaten. More appear as you get to where they live.',
    entries: [
        foe('slime-plant', 'Piranha made of slime', 'It rises from a heap of slime as you wash it. Wait for its mouth to open and spray right in, a few times over.', 'Wherever a heap of slime sits.'),
        foe('swoopin-stu', 'Swoopin’ Stu', 'A blob that jumps out of slime at you. One squirt ends it. Wash the slime away and no more come.', 'Wherever there is slime.'),
        foe('strollin-stu', 'Strollin’ Stu', 'Jump on it. Water tips it over, but doesn’t finish it.', 'Bianco Hills, and courses after it.', open('bianco')),
        foe('winged-stu', 'Soarin’ Stu', 'Spray it down and stomp it. If one takes Mario’s cap, get it back quickly: the sun hurts him without it.', 'Pinna Beach and secret courses.', open('pinna', 3)),
        foe('pokey', 'Pokey', 'It passes for a flower until you come near. Let it fall at you, then jump on it as it lies there.', 'Bianco Hills, and courses after it.', open('bianco')),
        foe('pokey-head', 'Pokey head', 'Stomp it for one coin, or spray it so that it rolls into a wall for three.', 'Bianco Hills.', open('bianco')),
        foe('seedy-pod', 'Seedy Pod', 'It spits seeds and ducks into the ground when you get close. Stun it with water from a distance, then jump on it.', 'Bianco Hills.', open('bianco', 3)),
        foe('poink', 'Poink', 'It sticks to the nozzle. Hold the spray button to fill it and let go to fire it. That brings Petey down when he flies.', 'Bianco Hills, episode 5.', open('bianco', 5)),
        foe('wind-duppy', 'Wind Duppy', 'A gust that blows you off ropes and roofs. Listen for it and jump as it strikes, or spray it away.', 'High up, on ropes and roofs.', { any: [open('bianco', 4), open('ricco')] }),
        foe('bee', 'Bees', 'Keep away from the hive, or knock it down with water and jump into the nearest pond.', 'Where a hive hangs, by a tree or a roof.', { any: [open('bianco', 8), open('gelato', 6), open('pianta')] }),
        foe('petey', 'Petey Piranha', 'Fill his open mouth with water until he falls on his back, then ground pound his belly. Three times.', 'Bianco Hills, episodes 2 and 5.', open('bianco', 2)),
        foe('blooper', 'Blooper', 'Spray it to make it dizzy, or stomp it for a coin.', 'Ricco Harbor.', open('ricco')),
        foe('wire-spider', 'Scuttlebug', 'It crawls on wire. Hit it from behind, through the grate.', 'On wire grates.', { any: [open('ricco', 3), open('pianta', 3)] }),
        foe('gooper', 'Gooper Blooper', 'When a tentacle slaps down, grab its end and pull it off. Then pull the cork from his mouth. Spray his face when he winds up to spin.', 'Ricco Harbor, episodes 1 and 5, and one course after it.', open('ricco')),
        foe('cataquack', 'Cataquack', 'It flips you high up; a red one hurts you too. Spray it to stun it and stomp, or lead it onto a sand bud and water that.', 'Gelato Beach.', open('gelato')),
        foe('plungelo', 'Plungelo', 'Spray it to the edge of the mirror, then ground pound the far side to fling it off.', 'Gelato Beach, episode 2.', open('gelato', 2)),
        foe('wiggler', 'Wiggler', 'Water a sand bud just as he walks over it. While he is on his back, ground pound the part the arrow shows. Three times.', 'Gelato Beach, episode 3.', open('gelato', 3)),
        foe('mecha-bowser', 'Mecha Bowser', 'From the coaster, take the water rockets off the track and hit him with four. Water puts out his flames and stops the bullets.', 'Pinna Park, episode 1.', open('pinna')),
        foe('bullet-bill', 'Bullet Bill', 'Spray it in the air and it turns into coins.', 'Pinna Park, and later on.', open('pinna', 2)),
        foe('monty-mole', 'Monty Mole', 'Spray his Bob-ombs so they stop ticking, pick them up and throw them back. Three hits.', 'Pinna Park, episode 2, and one course after it.', open('pinna', 2)),
        foe('snooza', 'Snooza Koopa', 'It looks like an egg in the sand. Wake it with water, dodge its leap and ground pound its belly while it is stuck.', 'Pinna Park, episode 4.', open('pinna', 4)),
        foe('electro-koopa', 'Electro-Koopa', 'Never touch the shell. On wire, hit it from the other side. On the ground, jump on it after it throws its shell.', 'On wire grates, and one great one on a Ferris wheel.', { any: [open('pinna', 3), open('pianta', 3)] }),
        foe('phantamanta', 'Phantamanta', 'Keep spraying: it splits into smaller ones until they are too small to split. The tiny ones all come at you at the end; spin as you spray.', 'Sirena Beach, episode 1.', open('sirena')),
        foe('boo', 'Boo', 'Jump on a white one. A pink one becomes a block when sprayed. The great sleeping ones that block the way only Yoshi can shift: he eats them.', 'Hotel Delfino and its casino.', open('sirena', 2)),
        foe('king-boo', 'King Boo', 'Spray him to spin the reels. Of the fruit that comes, throw a hot pepper first, then any other while he gasps. Three times.', 'Casino Delfino, episode 5.', open('sirena', 5)),
        foe('eely-mouth', 'Eely-Mouth', 'Clean, don’t fight: hover over each black tooth until it is white. When he hides, gather coins for air.', 'Noki Bay, episode 4.', open('noki', 4)),
        foe('chomplet', 'Chain Chomplet', 'Spray it until it is blue, then grab its tail and fling it into the pond.', 'Pianta Village, episode 1.', open('pianta')),
        foe('chain-chomp', 'Chain Chomp', 'Cool him with water, or a water barrel, and drag him by the tail into the hot spring.', 'Pianta Village, episode 4.', open('pianta', 4)),
        foe('shadow-mario', 'Shadow Mario', 'Spray him as he runs. He waits when you fall behind and goes nowhere you can’t. After enough water he drops: touch him.', 'The plaza, and episode 7 of every course.', squareCleaned),
        foe('bowser', 'Bowser and his son', 'Leave Bowser be. Blast off from each of the five marks round the tub with the Rocket Nozzle and ground pound as you fall. Spray the son’s bullets.', 'Corona Mountain.', { all: [allChasesWon, beenTo(AREA.corona)] }),
    ],
};

export const reference: ReferenceSection[] = [HOW_TO_PLAY, NOZZLES, ENEMIES];

export const manual: NonNullable<Catalogue['manual']> = {
    sections: [
        { id: 'controls', title: 'Controls', kind: 'controls', ref: HOW_TO_PLAY.id },
        { id: 'nozzles', title: 'Nozzles', kind: 'items', ref: NOZZLES.id },
        { id: 'enemies', title: 'Enemies', kind: 'people', ref: ENEMIES.id },
    ],
};
