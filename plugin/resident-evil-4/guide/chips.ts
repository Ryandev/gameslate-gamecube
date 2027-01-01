import type { CatalogueChip } from '@mabelguide/sdk';
import { RE4_SUPPLIES, RE4_TREASURES } from '../items.js';
import { allOf, anyIn, holds } from '../marks.js';
import { FIRST_MERCHANT } from './weapons.js';

/* Questions for the moment the player is in. */

const FEW_BULLETS = 10;
const WORTH_SPENDING = 10_000;
/* Ashley has none, and one who sold them isn't short of their bullets */
const HANDGUNS = RE4_SUPPLIES.find(s => s.counter === 'handgunAmmo')?.guns ?? [];

export const chips: CatalogueChip[] = [
    { id: 'sell-or-keep', label: 'Sell or keep?', prompt: 'Of the treasures I hold, which should I sell to the merchant now, and which should I keep because something still fits them?', when: anyIn(RE4_TREASURES.map(t => holds(t.id))) },
    { id: 'short-of-bullets', label: 'I’m short of bullets', prompt: 'I’m nearly out of handgun ammunition. With what else I hold, how should I fight from here, and how do I save what is left?', when: allOf(anyIn(HANDGUNS.map(holds)), { not: { counter: 'handgunAmmo', gte: FEW_BULLETS } }) },
    { id: 'what-to-buy', label: 'What should I buy next?', prompt: 'With the pesetas I have and the guns I hold, what should I buy or tune up at the next merchant, and what can wait?', when: allOf(FIRST_MERCHANT, { counter: 'pesetas', gte: WORTH_SPENDING }) },
];
