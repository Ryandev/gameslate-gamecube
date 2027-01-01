import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { hasBeen, hasOnion, NEEDED_COUNTER, PARTS_COUNTER } from '../flags.js';
import { hasPart, PARTS } from '../parts.js';

/*
 * The story in our own words, by the captain's log on the disc, each part of it once he has played it: by the areas he has set foot
 * in, the Onions he has found and what is back on the ship.
 */

const NEEDED = PARTS.filter(p => !p.optional).length;
const count = (counter: string, gte: number): Condition => ({ counter, gte });
const told = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `story-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

export const BACKSTORY: ReferenceSection = {
    id: 'before',
    title: 'Before the crash',
    entries: [told('before', 'A holiday gone wrong', 'Captain Olimar flies for a living, under a boss with a sharp tongue, on the planet Hocotate. He set out alone on a holiday in his ship, the Dolphin. A meteor hit it on the way, and it came down in pieces on a planet nobody has charted. The air there is poison to him: what his suit makes lasts 30 days.')],
};

export const STORY: ReferenceSection = {
    id: 'story',
    title: 'The story so far',
    intro: 'As far as you have played it.',
    entries: [
        told('first-day', 'The first day', 'Olimar woke beside what was left of the Dolphin and found an odd thing on three legs. It spat out a seed, the seed grew, and he pulled up a small creature that did as he asked. He named them Pikmin, after a carrot of home. Together they brought back the engine, and the ship could hop from place to place again.', hasPart('ust5')),
        told('forest', 'Into the wood', 'From above he saw a thick wood, and went to look there first. Many of the parts had come down in it, among creatures many times his size.', hasBeen('forest-of-hope')),
        told('yellow', 'A second Onion', 'It stood in the wood. Its yellow Pikmin fly higher when thrown and are not afraid of bomb rocks, so walls of stone no longer stopped him.', hasOnion('yellow')),
        told('navel', 'Down into the dark', 'With a few more parts in place the ship could reach a cave under the wood, dark and damp, with fire to walk past and creatures that breathe it.', hasBeen('forest-navel')),
        told('blue', 'The third Onion', 'He found it down there. Its blue Pikmin have gills of a kind, and what lay under water came within reach.', hasOnion('blue')),
        told('half', 'Half a ship', 'With fifteen parts back half of the Dolphin is itself again. At that point it was ten short of flying, or more, if some of those aboard were ones it could do without.', count(PARTS_COUNTER, 15)),
        told('spring', 'Where the water is', 'Deeper still in the forest lay a great stretch of marsh and water, which he saw from the air once the ship could fly farther. No other place hides as many parts of the ship.', hasBeen('distant-spring')),
        told('ready', 'Fit to fly', 'All that the ship can’t do without was aboard. He could leave from now on, and what is still missing is for a captain who wants his whole ship back.', count(NEEDED_COUNTER, NEEDED)),
        told('trial', 'The last place', 'One last place, with one last part in it. Every colour has its share to do before the way there is open.', hasBeen('final-trial')),
        told('whole', 'The whole of it', 'Every one of the 30 parts is back in its place, down to those he only carried for his own pleasure.', count(PARTS_COUNTER, PARTS.length)),
    ],
};

const who = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `who-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

export const PEOPLE: ReferenceSection = {
    id: 'people',
    title: 'Who is who',
    entries: [
        who('olimar', 'Captain Olimar', 'A pilot from Hocotate, and alone here. Each evening he writes in his log what the day has taught him.'),
        who('pikmin', 'The Pikmin', 'Half plant, half animal. They follow whoever pulls them out of the ground, and carry, build and fight when he asks.'),
        who('onions', 'The Onions', 'Where the Pikmin come from and where they sleep, one for each colour. They stand on three legs, and rise into the sky with him at sunset.'),
        who('dolphin', 'The Dolphin', 'His ship, and an old friend. Each part that comes home makes it better: some let it fly farther, to a place it couldn’t reach.'),
        who('family', 'His family', 'A wife, a son and a daughter at home on Hocotate. They are why he counts the days.'),
    ],
};
