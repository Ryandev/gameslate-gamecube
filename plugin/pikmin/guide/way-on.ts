import type { ReferenceSection } from '@mabelguide/sdk';
import { hasOnion } from '../flags.js';
import { inTheWay, WAY_ON_TEXT } from './both-games.js';

/* What keeps Olimar from a part, by kind: what the Map marks as walls, bridges and boxes, and the ground itself. */

const ANY = hasOnion('red');
const YELLOW = hasOnion('yellow');
const BLUE = hasOnion('blue');

export const WAY_ON: ReferenceSection = {
    id: 'way_on',
    ...WAY_ON_TEXT,
    entries: [
        inTheWay('soft-wall', 'Soft wall', { summary: 'Set a group on it until it is down. It stays down.', needsText: 'Any Pikmin', opens: ANY }),
        inTheWay('hard-wall', 'Hard wall', { summary: 'As a soft one, but it takes longer: bring more.', needsText: 'Any Pikmin', opens: ANY }),
        inTheWay('stone-wall', 'Stone wall', { summary: 'Only bomb rocks break it. A thick one takes more of them.', needsText: 'Yellow Pikmin with bomb rocks', opens: YELLOW }),
        inTheWay('bridge', 'A bridge or ramp not yet built', { summary: 'Set a group on the pile of sticks, and it grows. One that begins in the water is for blue Pikmin.', needsText: 'Any Pikmin, or blue ones from the water', opens: ANY }),
        inTheWay('box', 'Box to push', { summary: 'Once enough lean on it, it slides out of the way.', needsText: '10 Pikmin of any colour', opens: ANY }),
        inTheWay('water', 'Water', { summary: 'All but the blue ones drown in it. Go round, or leave the others on dry land.', needsText: 'Blue Pikmin', opens: BLUE }),
        inTheWay('fire', 'Jets of fire', { summary: 'The others burn. Whistle at one that does to put it out.', needsText: 'Red Pikmin', opens: ANY }),
        inTheWay('ledge', 'A high ledge', { summary: 'Too high for the others to be thrown on.', needsText: 'Yellow Pikmin, thrown', opens: YELLOW }),
    ],
};
