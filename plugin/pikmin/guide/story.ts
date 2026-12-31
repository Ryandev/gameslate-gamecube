import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { hasBeen, hasOnion, NEEDED_COUNTER, PARTS_COUNTER } from '../flags.js';
import { hasPart, PARTS } from '../parts.js';

/*
 * The story in our own words, each part of it once he has played it: by the areas he has set foot
 * in, the Onions he has found and what is back on the ship.
 */

const NEEDED = PARTS.filter(p => !p.optional).length;
const count = (counter: string, gte: number): Condition => ({ counter, gte });
const told = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `story-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

export const BACKSTORY: ReferenceSection = {
    id: 'before',
    title: 'Before the crash',
    entries: [told('before', 'A holiday gone wrong', 'Captain Olimar hauls freight for a small company on the planet Hocotate. He set out alone on a few days’ rest in his old ship, the Dolphin. A stray rock from space hit it on the way, and it came down in pieces on a planet nobody has charted. The air there is poison to him: what his suit makes lasts 30 days.')],
};

export const STORY: ReferenceSection = {
    id: 'story',
    title: 'The story so far',
    intro: 'As far as you have played it.',
    entries: [
        told('first-day', 'The first day', 'Olimar woke beside what was left of the Dolphin and found an odd thing on three legs. It spat out a seed, the seed grew, and he pulled up a small creature that did as he asked. He named them Pikmin, after a carrot of home. Together they brought back the engine, and the ship could hop from place to place again.', hasPart('ust5')),
        told('forest', 'Into the wood', 'The hop took them to a wood where the ship’s radar found more parts, and creatures many times his size asleep among them.', hasBeen('forest-of-hope')),
        told('yellow', 'The yellow ones', 'A second Onion stood in the wood. Its yellow Pikmin fly higher when thrown and are not afraid of bomb rocks, so walls of stone no longer stopped him.', hasOnion('yellow')),
        told('navel', 'Down into the dark', 'With a few more parts in place the ship could reach a cave under the wood, dark and damp, with fire to walk past and creatures that breathe it.', hasBeen('forest-navel')),
        told('blue', 'The blue ones', 'Down there he found the third Onion. The blue Pikmin have gills of a kind, and what lay under water came within reach.', hasOnion('blue')),
        told('half', 'Half a ship', 'With fifteen parts back half of the Dolphin is itself again. At that point it was ten short of flying, or more, if some of those aboard were ones it could do without.', count(PARTS_COUNTER, 15)),
        told('spring', 'By the wide lake', 'Farther off lay a wide, sunny lake. No other place hides as many parts of the ship.', hasBeen('distant-spring')),
        told('ready', 'Fit to fly', 'All that the ship can’t do without was aboard. He could leave from now on, and what is still missing is for a captain who wants his whole ship back.', count(NEEDED_COUNTER, NEEDED)),
        told('trial', 'The last place', 'One last place, with one last part in it. Every colour has its share to do before the way there is open.', hasBeen('final-trial')),
        told('whole', 'The whole of it', 'Every one of the 30 parts is back in its place, down to those he only carried for his own pleasure.', count(PARTS_COUNTER, PARTS.length)),
    ],
};
