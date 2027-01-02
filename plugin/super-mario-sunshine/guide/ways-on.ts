import type { Condition, ReferenceSection } from '@mabelguide/sdk';
import { inTheWay, WAY_ON_TEXT } from '../../pikmin/guide/both-games.js';
import { AREA } from '../stages.js';
import { nozzleMet, sinceEverySeventh, sinceIn, sinceSquare, sinceYoshi } from './conditions.js';

/* What keeps Mario from a place, by kind, in our own words. One that waits for the story is told of once it is met. */

const ALWAYS: Condition = sinceIn(AREA.plaza);
const COURSES = sinceIn(AREA.bianco);

export const WAYS_ON: ReferenceSection = {
    id: 'ways_on',
    ...WAY_ON_TEXT,
    entries: [
        inTheWay('slime', 'Slime', { summary: 'Spray it away from the edge inwards, and keep off it: some burns, some makes him slip, some pulls him down. What it swallowed comes back once enough is gone.', needsText: 'Water', opens: ALWAYS }),
        inTheWay('sign', 'A painted M, or a gate in the colours of the rainbow', { summary: 'The way into another place. Jump into it. A bare wall has none until the story has painted it.', needsText: 'Nothing', opens: sinceSquare, revealWhen: sinceSquare }),
        inTheWay('manhole', 'A manhole', { summary: 'Ground pound the lid, and you drop into the passages under the place. The same lid lets you up again.', needsText: 'A ground pound', opens: ALWAYS }),
        inTheWay('grate', 'A grate with a trapdoor in it', { summary: 'Hang from it or climb it, and press B Button at the door: it turns and takes you to the other side.', needsText: 'Nothing', opens: ALWAYS }),
        inTheWay('ice', 'A block of ice', { summary: 'Water melts it. What is in it comes free.', needsText: 'Water', opens: ALWAYS, revealWhen: COURSES }),
        inTheWay('fire', 'Flames in the way', { summary: 'Spray it out. If Mario burns himself, jump into water.', needsText: 'Water', opens: ALWAYS, revealWhen: COURSES }),
        inTheWay('wire', 'Something that runs along a rope', { summary: 'It gives a shock. Jump over it, or spray it to slow it down.', needsText: 'Water, or good timing', opens: ALWAYS, revealWhen: COURSES }),
        inTheWay('high', 'A roof or a ledge far too high', { summary: 'Stand right under it and blast off. Under water it works too.', needsText: 'The Rocket Nozzle, from a red box', opens: nozzleMet('rocket'), revealWhen: nozzleMet('rocket') }),
        inTheWay('doors', 'Double doors with no handle', { summary: 'Dash at them in a straight line. They fly open.', needsText: 'The Turbo Nozzle, from a grey box', opens: nozzleMet('turbo'), revealWhen: nozzleMet('turbo') }),
        inTheWay('box', 'A nozzle box you can see through', { summary: 'It turns solid once you have won that nozzle in this place, and stays so.', needsText: 'The nozzle, won in that place', opens: { any: [nozzleMet('rocket'), nozzleMet('turbo')] }, revealWhen: COURSES }),
        inTheWay('orange', 'Slime that water won’t wash off', { summary: 'Water does nothing to it. Yoshi’s juice melts it, whatever its colour.', needsText: 'Yoshi', opens: sinceYoshi, revealWhen: sinceYoshi }),
        inTheWay('pineapple', 'A great fruit stuck in a pipe', { summary: 'Yoshi eats it, and the pipe is free.', needsText: 'Yoshi', opens: sinceYoshi, revealWhen: sinceIn(AREA.sirena) }),
        inTheWay('cave', 'The cave behind the Shine Gate', { summary: 'It lies under water until the plaza has been flooded and the flood has gone again.', needsText: 'The seventh episode of all seven courses', opens: sinceEverySeventh, revealWhen: sinceEverySeventh }),
    ],
};
