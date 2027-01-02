import { guardNotNull, type Condition, type Walkthrough, type WalkthroughChapter, type WalkthroughStep } from '@mabelguide/sdk';
import { shineOf } from '../shines.js';
import { AREA } from '../stages.js';
import { episodeOpen, LAST_SHINE, plazaRocket, plazaTurbo, shine, sinceBoathouse, sinceChase, sinceEverySeventh, sinceIn, sinceLighthouse, sinceSquare, sinceYoshi } from './conditions.js';
import { COURSES, type Course, type Spot, type Telling } from './courses.js';
import { STEP_EXTRAS } from './step-extras.js';

/*
 * The way to the end of the story, one step at a time: the plaza's own steps, episodes 1 to 7 of
 * each course, then the mountain. The game lets a player leave a course and come back; this keeps
 * one order, so Next never goes back. The Shine Sprites the ending doesn't need are missions.ts'.
 */

const AIRSTRIP_SHINE = 0x56;
/** The episodes the ending asks for: the last of them is each course's chase. */
export const STORY_EPISODES = 7;

interface PlazaStep {
    readonly id: string;
    readonly title: string;
    readonly text: string;
    readonly done: Condition;
    readonly spot?: Spot;
    readonly place?: string;
}

const PLAZA = 'delfino-plaza';
const FLOODED_PLAZA = 'delfino-plaza-flooded';
const plaza = (id: string, title: string, text: string, done: Condition, pin?: string, place = PLAZA): PlazaStep => ({ id, title, text, done, ...(pin ? { spot: [place, pin] as const } : { place }) });

const step = ({ spot, place, ...rest }: PlazaStep): WalkthroughStep => {
    const locationId = spot?.[0] ?? place;
    return { ...rest, ...(locationId === undefined ? {} : { locationId }), ...(spot ? { pinId: spot[1] } : {}) };
};

/* how each course is opened, before its first episode; a chase has no pin, as the disc doesn't say where he runs */
const WAY_IN: Readonly<Record<string, readonly PlazaStep[]>> = {
    'bianco-hills': [plaza('enter-bianco', 'Through the painted M on the statue', 'Spray the scribble at the foot of the big statue in the square until a bright M is left, then jump into it.', sinceIn(AREA.bianco), 'way_bianco_hills_0')],
    'ricco-harbor': [
        plaza('clean-boathouse', 'Slime by the boathouse', 'With three Shine Sprites, a new heap of slime sits by the water. Spray into the plant’s mouth as before, and the boathouse comes up.', sinceBoathouse, 'way_ricco_harbor_0'),
        plaza('enter-ricco', 'Through the M on the boathouse', 'Spray the scribble on the boathouse wall and jump into the M.', sinceIn(AREA.ricco), 'way_ricco_harbor_0'),
    ],
    'gelato-beach': [
        plaza('clean-lighthouse', 'Slime by the lighthouse', 'With five Shine Sprites, slime covers the lighthouse too. Wash a way in from the edge, then deal with the plant.', sinceLighthouse, 'way_gelato_beach_0'),
        plaza('enter-gelato', 'Through the M on the lighthouse', 'Spray the scribble on the lighthouse wall and jump into the M.', sinceIn(AREA.gelato), 'way_gelato_beach_0'),
    ],
    'pinna-beach': [plaza('enter-pinna', 'Into the cannon', 'With ten Shine Sprites, something happens in the plaza. Afterwards, climb into the cannon on the plaza’s west side: it fires you across the water.', sinceIn(AREA.pinna), 'way_pinna_beach_0')],
    'sirena-beach': [
        plaza('enter-sirena', 'A pineapple in a pipe', 'Bring the egg the fruit it asks for. Then ride Yoshi up to the roof where a giant pineapple blocks a pipe, eat it and jump in.', sinceIn(AREA.sirena), 'way_sirena_beach_0'),
    ],
    'noki-bay': [plaza('enter-noki', 'Look up at the sun', 'With twenty Shine Sprites, light falls on the ground near the Shine Gate. Stand in it, hold Y and look straight up at the sun.', sinceIn(AREA.noki), 'way_noki_bay_0')],
    'pianta-village': [
        plaza('turbo-nozzle', 'He has a new nozzle', 'Shadow Mario is out by the boathouse, once you have 25 Shine Sprites and have met Yoshi. What he drops this time is the Turbo Nozzle.', plazaTurbo),
        plaza('rocket-nozzle', 'And one more', 'With 30, he is on the roofs near the lighthouse. Chase him again for the Rocket Nozzle.', plazaRocket),
        plaza('enter-pianta', 'The pipe over the Shine Gate', 'Take the Rocket Nozzle to the grass on the hill behind the gate, then blast up from there to its top and drop into the pipe.', sinceIn(AREA.pianta), 'way_pianta_village_0'),
    ],
};

/* between two episodes of a course: the plaza gives Yoshi before the course needs him */
const BETWEEN: Readonly<Record<string, PlazaStep>> = {
    'pinna-beach-4': plaza('egg-thief', 'Someone has an egg', 'After the sunflowers, Shadow Mario runs round the plaza with a spotted egg. Spray him until he drops it.', sinceYoshi, 'egg_1'),
};

/** When an episode can be played, and so named. */
export const episodeShown = (c: Course, e: Telling, episode: number): Condition => {
    const open = episodeOpen(c.course, c.area, episode);
    return e.yoshi ? { all: [open, sinceYoshi] } : open;
};

/** An episode as the player chooses it: its number, then what it is about. */
export const episodeTitle = (episode: number, title: string): string => `Episode ${episode}: ${title}`;

const between = (id: string): WalkthroughStep[] => {
    const plazaStep = BETWEEN[id];
    return plazaStep ? [step(plazaStep)] : [];
};

function courseChapter(c: Course): WalkthroughChapter {
    const ways = WAY_IN[c.id];
    guardNotNull(ways, () => `nothing says how ${c.name} is opened`);
    const episodes = c.episodes.slice(0, STORY_EPISODES).map((e, i): WalkthroughStep => ({
        id: `${c.id}-${i + 1}`,
        title: episodeTitle(i + 1, e.title),
        text: e.how,
        done: shine(shineOf(c.course, i + 1)),
        revealWhen: episodeShown(c, e, i + 1),
        locationId: e.spot?.[0] ?? c.id,
        ...(e.spot ? { pinId: e.spot[1] } : {}),
    }));
    return { id: c.id, title: c.name, locationId: c.id, revealWhen: sinceIn(c.area), steps: [...ways.map(step), ...episodes.flatMap(e => [e, ...between(e.id)])] };
}

/** Every course's chase won: what floods the plaza. */
export const allChasesWon: Condition = { all: COURSES.map(c => shine(shineOf(c.course, STORY_EPISODES))) };

const chapters: readonly WalkthroughChapter[] = [
    {
        id: 'arrival',
        title: 'Arriving on Isle Delfino',
        locationId: 'delfino-airstrip',
        steps: [
            { id: 'airstrip', title: 'Clean the runway', text: 'Pick up FLUDD and wash the slime off. In the middle something rises: each time it opens its mouth, spray straight in.', done: shine(AIRSTRIP_SHINE), locationId: 'delfino-airstrip', pinId: 'shine_86_0' },
            step(plaza('clean-square', 'Slime in the square', 'In the plaza, clean your way to the heap of slime in the square and spray into the plant’s mouth. A big statue comes up from under it.', sinceSquare)),
            step(plaza('first-chase', 'After the shadow', 'Shadow Mario makes off with Peach. Run after him and keep the water on him until he drops.', sinceChase)),
        ],
    },
    ...COURSES.map(courseChapter),
    {
        id: 'corona-mountain',
        title: 'Corona Mountain',
        revealWhen: sinceEverySeventh,
        steps: [
            step(plaza('enter-corona', 'The cave the Shine Gate hid', 'With the seventh chase won in all seven courses, the plaza floods. Swim to the Shine Gate and go into the cave behind it.', sinceIn(AREA.corona), 'way_corona_mountain_0', FLOODED_PLAZA)),
            { id: 'finish', title: 'To the top of the mountain', text: 'Hover past the spikes, putting out the burning floors. Steer the boat by spraying the other way, in short bursts. The Rocket Nozzle then takes you up from cloud to cloud. At the top, blast off from each of the five marks round the tub and ground pound as you come down.', done: shine(LAST_SHINE), locationId: 'corona-mountain', pinId: 'nozzle_rocket_nozzle_0' },
        ],
    },
];

/* a picture of what the step is about, and what he must have with him */
const withExtras = (s: WalkthroughStep): WalkthroughStep => {
    const extra = STEP_EXTRAS[s.id];
    return { ...s, ...(extra?.needs ? { needs: [...extra.needs] } : {}), ...(extra?.shows ? { shows: extra.shows } : {}) };
};

export const walkthrough: Walkthrough = { chapters: chapters.map(c => ({ ...c, steps: c.steps.map(withExtras) })) };
