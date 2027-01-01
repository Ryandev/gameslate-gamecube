import type { ReferenceSection } from '@mabelguide/sdk';
import { inTheWay, WAY_ON_TEXT } from '../../pikmin/guide/both-games.js';
import { hasMet, hasOnion } from '../flags.js';

/* What keeps the captains from a treasure, by kind, above ground and down the caves. */

const ANY = hasOnion('red');
const YELLOW = hasOnion('yellow');
const BLUE = hasOnion('blue');
const WHITE = hasMet('white');

export const WAY_ON: ReferenceSection = {
    id: 'way_on',
    ...WAY_ON_TEXT,
    entries: [
        inTheWay('white-gate', 'White gate', { summary: 'Set a group on it until it is down. It stays down.', needsText: 'Any Pikmin', opens: ANY }),
        inTheWay('black-gate', 'Black gate', { summary: 'As a white one, but it takes longer: bring more.', needsText: 'Any Pikmin', opens: ANY }),
        inTheWay('electric-gate', 'Electric gate', { summary: 'It kills all others that touch it.', needsText: 'Yellow Pikmin', opens: YELLOW }),
        inTheWay('bridge', 'A bridge or ramp not yet built', { summary: 'Set a group on the sticks, and it grows. One that begins in the water is for blue Pikmin.', needsText: 'Any Pikmin, or blue ones from the water', opens: ANY }),
        inTheWay('bag', 'Paper bag', { summary: 'Enough weight on top flattens it. The Map says how much each one takes.', needsText: 'As many Pikmin as it says', opens: ANY }),
        inTheWay('seesaw', 'Seesaw block', { summary: 'Pikmin thrown on one end push it down, and the other goes up.', needsText: 'Any Pikmin, more on one end than on the other', opens: ANY }),
        inTheWay('clog', 'Clog', { summary: 'It stands in the water. Knocked out, it lets the water run off.', needsText: 'Blue Pikmin', opens: BLUE }),
        inTheWay('water', 'Water', { summary: 'All but the blue ones drown in it. Go round, or leave the others on dry land.', needsText: 'Blue Pikmin', opens: BLUE }),
        inTheWay('fire', 'Jets of fire', { summary: 'The others burn. Whistle at one that does to put it out.', needsText: 'Red Pikmin', opens: ANY }),
        inTheWay('electricity', 'Sparks between two posts', { summary: 'One touch kills the others at once.', needsText: 'Yellow Pikmin', opens: YELLOW }),
        inTheWay('poison', 'Clouds of gas', { summary: 'The others choke in it. Whistle at one that does, and lead it out.', needsText: 'White Pikmin', opens: WHITE, revealWhen: WHITE }),
    ],
};
