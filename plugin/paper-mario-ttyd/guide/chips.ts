import type { CatalogueChip, Condition } from '@mabelguide/sdk';
import { past } from './story.js';

/* Questions for the moment the player is in. */

const FEW_POINTS = 5;
const all = (...conditions: Condition[]): Condition => ({ all: conditions });
const FIGHTS = past(20);

export const chips: CatalogueChip[] = [
    { id: 'which-badges', label: 'Which badges should I wear?', prompt: 'With the Badge Points I have and the badges I own, which should I wear from here on, and why?', when: all(FIGHTS, { counter: 'bpMax', gte: 3 }) },
    { id: 'low-health', label: 'I’m low on HP', prompt: 'I have few Heart Points left. With what I carry and where I am, what is the best way to get them back?', when: { not: { counter: 'hp', gte: FEW_POINTS + 1 } } },
    { id: 'whose-rank', label: 'Whose rank should I raise?', prompt: 'I have three Shine Sprites. Which partner should Merlon raise with them, and what would I get from it?', when: all(past(56), { counter: 'shineSprites', gte: 3 }) },
    { id: 'level-up', label: 'What do I pick at the next level?', prompt: 'I’m close to the next level. With the way I have built Mario so far, should I take Heart Points, Flower Points or Badge Points?', when: { counter: 'starPoints', gte: 80 } },
];
