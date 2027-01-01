import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { past } from './story.js';

/*
 * What stands in Mario's way, by kind, and what gets him past: a thing of his own, or one of his partners.
 * Each is told from the step that first asks for it, or once he has what it takes.
 */

/* she comes along only if he wants her to: nobody else names her */
const LATE = Number.MAX_SAFE_INTEGER;

interface InTheWay {
    readonly id: string;
    readonly title: string;
    readonly how: string;
    /** what he needs for it */
    readonly with: string;
    /** the step of the story that first stands before one; without it, from the start */
    readonly met?: number;
}
const inTheWay = ({ id, title, how, with: thing, met }: InTheWay): ReferenceEntry => {
    const told: Condition | undefined = met === undefined ? undefined : { any: [{ has: thing }, past(met)] };
    return { id: `way-${id}`, title, icon: thing, summary: how, needs: [thing], ...(told ? { revealWhen: told } : {}) };
};
/** The same for what no single thing opens. */
const byKey = (id: string, title: string, { summary, needsText, met }: { readonly summary: string; readonly needsText: string; readonly met: number }): ReferenceEntry => ({ id: `way-${id}`, title, summary, needsText, revealWhen: past(met) });

export const WAYS_ON: ReferenceSection = {
    id: 'ways-on',
    title: 'What is in the way',
    intro: 'Each kind of thing that stops Mario, and what gets him past.',
    entries: [
        inTheWay({ id: 'panel', title: 'A panel with a plane on it', how: 'Stand on it and press Y Button: he flies across. Face the way you want to go first.', with: 'plane-mode', met: 14 }),
        inTheWay({ id: 'gap', title: 'Bars, and gaps as thin as paper', how: 'Hold R Button and walk through sideways.', with: 'paper-mode', met: 38 }),
        inTheWay({ id: 'low', title: 'A gap low over the floor', how: 'Hold R Button, turn the stick and roll under it.', with: 'tube-mode', met: 184 }),
        inTheWay({ id: 'landing', title: 'A landing with a boat on it', how: 'Press Y Button on it and sail. He can only get out at another one.', with: 'boat-mode', met: 246 }),
        inTheWay({ id: 'floor', title: 'A cracked or marked floor', how: 'Jump, and press A Button again in the air to spin down through it. Loose panels flip over the same way.', with: 'super-boots', met: 103 }),
        inTheWay({ id: 'bar', title: 'A bar overhead, or something just too high', how: 'Hold A Button and let go: he springs straight up, and can go along a bar hand over hand.', with: 'ultra-boots', met: 318 }),
        inTheWay({ id: 'tan-block', title: 'A big tan block', how: 'One blow breaks it.', with: 'super-hammer', met: 140 }),
        inTheWay({ id: 'stone-block', title: 'A big stone block', how: 'The same, with the strongest hammer.', with: 'ultra-hammer', met: 350 }),
        inTheWay({ id: 'far-switch', title: 'A switch out of reach', how: 'Have Koops throw his shell at it. Hold X Button to keep the shell there until you are ready.', with: 'koops', met: 33 }),
        inTheWay({ id: 'loose-paper', title: 'Paper that hangs loose, leaves or straw', how: 'Have Flurrie blow it away.', with: 'flurrie', met: 87 }),
        inTheWay({ id: 'wide-gap', title: 'A gap too wide for a jump, or a floor of spikes', how: 'Ride Yoshi. He flutters over the gap and runs across spikes.', with: 'yoshi', met: 138 }),
        inTheWay({ id: 'watched', title: 'Somebody who mustn’t see you', how: 'Hide with Vivian in the ground, and wait.', with: 'vivian', met: 206 }),
        inTheWay({ id: 'cracked-wall', title: 'A cracked wall or rock', how: 'Send Bobbery at it.', with: 'bobbery', met: 239 }),
        inTheWay({ id: 'nothing-there', title: 'A room that seems empty', how: 'Ms. Mowz smells whether something is hidden in it.', with: 'ms-mowz', met: LATE }),
        byKey('lock', 'A locked door', { summary: 'The key is in the same building, mostly in a chest. It is used up.', needsText: 'A key from the same place', met: 38 }),
        byKey('black-chest', 'A black chest that talks', { summary: 'It begs to be let out, and then curses Mario. The curse is a gift: each teaches him to fold in a new way.', needsText: 'The Black Key, which lies close by', met: 14 }),
        byKey('steps', 'A place where stairs should be', { summary: 'They lie flat as paper. Look for a blue or a red switch near by: a blow unfolds them.', needsText: 'A hammer, or a partner who reaches the switch', met: 12 }),
    ],
};
