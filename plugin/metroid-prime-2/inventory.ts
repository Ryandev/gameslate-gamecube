import type { CatalogueItem, CatalogueLayout, Condition } from '@mabelguide/sdk';
import { hintRaised } from '../metroid/hints.js';
import { withPictures } from '../metroid/pictures.js';
import { PICTURED } from './pictures.js';
import { PRIME2_KEYS, PRIME2_SKY_KEYS, PRIME2_UPGRADES, type Prime2Item } from './items.js';

/*
 * The Items tab: what the game's own pause screen lists, by its groups, then the keys of each dark
 * temple and the nine of the last one. A group whose title tells of something she hasn't met waits.
 */
interface Group {
    readonly id: string;
    readonly title: string;
    readonly columns: number;
    /** each item's id and its short name, drawn while it has no picture */
    readonly slots: Readonly<Record<string, string>>;
    readonly revealWhen?: Condition;
}

const has = (item: string): Condition => ({ has: item });
const hasAny = (items: readonly Prime2Item[]): Condition[] => items.map(i => has(i.id));

const TRANSLATORS = { 'violet-translator': 'Violet', 'amber-translator': 'Amber', 'emerald-translator': 'Emrld', 'cobalt-translator': 'Cobalt' };
const MODULE = 'energy-transfer-module';

const GROUPS: readonly Group[] = [
    { id: 'beams', title: 'Beams', columns: 5, slots: { 'power-beam': 'Power', 'charge-beam': 'Charge', 'dark-beam': 'Dark', 'light-beam': 'Light', 'annihilator-beam': 'Annih' } },
    { id: 'missiles', title: 'Missiles and combos', columns: 6, slots: { 'missile-launcher': 'Missile', 'seeker-launcher': 'Seeker', 'super-missile': 'Super', darkburst: 'DBurst', sunburst: 'SBurst', 'sonic-boom': 'Sonic' } },
    { id: 'morph-ball', title: 'Morph Ball', columns: 5, slots: { 'morph-ball': 'Ball', 'morph-ball-bomb': 'Bomb', 'boost-ball': 'Boost', 'spider-ball': 'Spider', 'power-bomb': 'PBomb' } },
    { id: 'suits', title: 'Suits', columns: 3, slots: { 'varia-suit': 'Varia', 'dark-suit': 'Dark', 'light-suit': 'Light' } },
    { id: 'visors', title: 'Visors', columns: 4, slots: { 'combat-visor': 'Combat', 'scan-visor': 'Scan', 'dark-visor': 'Dark', 'echo-visor': 'Echo' } },
    { id: 'movement', title: 'Movement', columns: 4, slots: { 'space-jump-boots': 'Jump', 'gravity-boost': 'Gravity', 'grapple-beam': 'Grapple', 'screw-attack': 'Screw' } },
    { id: 'translators', title: 'Translators', columns: 4, slots: TRANSLATORS, revealWhen: { any: Object.keys(TRANSLATORS).map(has) } },
    { id: 'module', title: 'Carries the energy', columns: 1, slots: { [MODULE]: 'Module' }, revealWhen: has(MODULE) },
];

/** The game has told her of a temple's keys as it sends her for them; one found first tells as much. */
const temple = (word: string, title: string, hint: number) => {
    const keys = PRIME2_KEYS.filter(k => k.name.startsWith(`${word} Key`));
    return { keys, title, id: word.toLowerCase().replaceAll(' ', '-'), told: { any: [hintRaised(hint), ...hasAny(keys)] } satisfies Condition };
};
export const DARK_TEMPLES = [temple('Dark Agon', 'Dark Agon Temple keys', 11), temple('Dark Torvus', 'Dark Torvus Temple keys', 24), temple('Ing Hive', 'Hive Temple keys', 36)] as const;
/** Their nine keys are one count, and it would tell at the first temple that there are two more. */
export const TEMPLE_KEYS_TOLD: Condition = { all: DARK_TEMPLES.map(t => t.told) };
export const SKY_KEYS_TOLD: Condition = { any: [hintRaised(42), ...hasAny(PRIME2_SKY_KEYS)] };

const shorts = new Map(GROUPS.flatMap(g => Object.entries(g.slots)));
const lastWord = (name: string): string => name.slice(name.lastIndexOf(' ') + 1);

export const prime2Items = (): CatalogueItem[] =>
    withPictures(
        [
            ...PRIME2_UPGRADES.map(({ id, name }) => {
                const short = shorts.get(id);
                return { id, label: name, ...(short ? { short } : {}) };
            }),
            ...PRIME2_KEYS.map(({ id, name }) => ({ id, label: name, short: lastWord(name) })),
        ],
        PICTURED,
    );

export const prime2Layouts = (): CatalogueLayout[] => [
    { kind: 'counters', id: 'found', title: 'Found so far', counters: ['energyTanks', 'missileExpansions', 'powerBombExpansions', 'beamAmmoExpansions', 'skyTempleKeys', 'logBook', 'rooms'] },
    ...GROUPS.map(({ slots, ...g }): CatalogueLayout => ({ kind: 'slotGrid', ...g, slots: Object.keys(slots) })),
    ...DARK_TEMPLES.map((t): CatalogueLayout => ({ kind: 'slotGrid', id: `${t.id}-keys`, title: t.title, columns: 3, slots: t.keys.map(k => k.id), revealWhen: t.told })),
    /* the state has the count only once all three are told of (source.ts): a key held would draw it sooner. The row has
     * no reveal of its own: one would draw a "?" there before the count is */
    { kind: 'counters', id: 'temple-keys', title: 'The dark temples', counters: ['templeKeys'], hideMissing: true },
    { kind: 'slotGrid', id: 'sky-temple-keys', title: 'Sky Temple Keys', columns: 9, slots: PRIME2_SKY_KEYS.map(k => k.id), revealWhen: SKY_KEYS_TOLD },
];
