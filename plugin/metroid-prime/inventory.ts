import type { CatalogueItem, CatalogueLayout } from '@mabelguide/sdk';
import { PRIME_ARTIFACTS, PRIME_UPGRADES, type PrimeItem } from './items.js';
import { withPictures } from '../metroid/pictures.js';
import { PICTURED } from './pictures.js';
import { areaBit } from '../metroid/area-bits.js';
import { visitedSet } from './source.js';

/*
 * The Items tab: what the game's own pause screen lists, by its groups, then the twelve artifacts.
 */
interface Group {
    readonly id: string;
    readonly title: string;
    readonly columns: number;
    /** each item's id and its short name, drawn while it has no picture */
    readonly slots: Readonly<Record<string, string>>;
}

const GROUPS: readonly Group[] = [
    { id: 'beams', title: 'Beams', columns: 5, slots: { 'power-beam': 'Power', 'charge-beam': 'Charge', 'wave-beam': 'Wave', 'ice-beam': 'Ice', 'plasma-beam': 'Plasma' } },
    { id: 'missiles', title: 'Missiles and combos', columns: 5, slots: { 'missile-launcher': 'Missile', 'super-missile': 'Super', wavebuster: 'Buster', 'ice-spreader': 'Spread', flamethrower: 'Flame' } },
    { id: 'morph-ball', title: 'Morph Ball', columns: 5, slots: { 'morph-ball': 'Ball', 'morph-ball-bomb': 'Bomb', 'boost-ball': 'Boost', 'spider-ball': 'Spider', 'power-bomb': 'PBomb' } },
    { id: 'suits', title: 'Suits', columns: 4, slots: { 'power-suit': 'Power', 'varia-suit': 'Varia', 'gravity-suit': 'Gravity', 'phazon-suit': 'Phazon' } },
    { id: 'visors', title: 'Visors', columns: 4, slots: { 'combat-visor': 'Combat', 'scan-visor': 'Scan', 'thermal-visor': 'Therm', 'x-ray-visor': 'X-Ray' } },
    { id: 'movement', title: 'Movement', columns: 2, slots: { 'space-jump-boots': 'Jump', 'grapple-beam': 'Grapple' } },
];
const ARTIFACT_WORD = 'Artifact of ';
/* the temple that asks for them: from then on the game itself speaks of artifacts */
const ARTIFACT_TEMPLE = 16;
export const ARTIFACTS_TOLD = { any: [{ bit: { set: visitedSet('tallon-overworld'), ...areaBit(ARTIFACT_TEMPLE) } }, { counter: 'artifacts', gte: 1 }] };

const shorts = new Map(GROUPS.flatMap(g => Object.entries(g.slots)));
const withShort = (item: PrimeItem, short: string | undefined): CatalogueItem => ({ id: item.id, label: item.name, ...(short ? { short } : {}) });

export const primeItems = (): CatalogueItem[] =>
    withPictures([...PRIME_UPGRADES.map(i => withShort(i, shorts.get(i.id))), ...PRIME_ARTIFACTS.map(i => withShort(i, i.name.replace(ARTIFACT_WORD, '')))], PICTURED);

export const primeLayouts = (): CatalogueLayout[] => [
    { kind: 'counters', id: 'found', title: 'Found so far', counters: ['energyTanks', 'missileExpansions', 'powerBombExpansions', 'logBook', 'rooms'] },
    ...GROUPS.map(g => ({ kind: 'slotGrid' as const, id: g.id, title: g.title, columns: g.columns, slots: Object.keys(g.slots) })),
    { kind: 'slotGrid', id: 'artifacts', title: 'Chozo Artifacts', columns: 6, slots: PRIME_ARTIFACTS.map(a => a.id), revealWhen: ARTIFACTS_TOLD },
];
