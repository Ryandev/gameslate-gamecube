/*! Derived from zeldaret/tww (CC0-1.0): what each upgrade sets (d_item.cpp's item_func_max_rupee_up1/2, max_bomb_up1/2, max_arrow_up1/2, max_mp_up1) */
import type { CollectibleSet } from '@gameslate/sdk';
import { GREAT_FAIRIES, type GreatFairyGuide } from './guide/great-fairies.js';
import { TWW_UPGRADES } from './items.js';

/*
 * The Great Fairies' checklist. The save keeps no mark of a fairy visited (the decomp hasn't
 * matched daBigelf_c, so no flag of hers is known); what it keeps is the size each one left: the
 * wallet, the bomb bag and the quiver go up a step per fairy of their pair, whichever comes first
 * (item_func_max_rupee_up1 sets the wallet to 1000, _up2 to 5000), and Two-Eye Reef's doubles the
 * magic meter (max_mp_up1, 32). So a pair's size says how many of its two fairies were seen, not
 * which: none or both decide both rows, one decides neither. The decoder streams a flag per fairy
 * only when the size decides it, so the other row reads not tracked, never not visited.
 *
 * The Queen of Fairies (Fire and Ice Arrows) isn't a Great Fairy upgrade: she stays in the
 * Secrets reference.
 */

export type GreatFairy = GreatFairyGuide & { readonly upgrade: 'wallet' | 'bomb-bag' | 'quiver' | 'magic' };

const isGreatFairy = (f: GreatFairyGuide): f is GreatFairy => f.upgrade !== 'fire-and-ice-arrows';
export const TWW_GREAT_FAIRIES: readonly GreatFairy[] = GREAT_FAIRIES.filter(isGreatFairy);

/* the meter's sizes, by the steps Two-Eye Reef's fairy gives: none (no meter, or the single
 * one, 16 to a meter), or one (doubled) */
const MAGIC_STEPS: ReadonlyMap<number, number> = new Map([
    [0, 0],
    [16, 0],
    [32, 1],
]);

/** Each paired upgrade's steps taken: 0, 1 or 2, by the capacity the save holds; none for a size
 * no upgrade gives (a hacked save's), so that pair's rows read not tracked. */
function steps(kind: keyof typeof TWW_UPGRADES, size: number): number | undefined {
    /* no bow or no bombs yet: no fairy of the pair has given hers (each sets a size, not a step) */
    if (size === 0 && kind !== 'wallet') return 0;
    const at = TWW_UPGRADES[kind].sizes.findIndex(s => s === size);
    return at < 0 ? undefined : at;
}

export interface FairySizes {
    /** the capacities, when they're tracked */
    readonly walletCapacity?: number;
    readonly bombsMax?: number;
    readonly arrowsMax?: number;
    /** the magic meter's size, when magic is tracked */
    readonly magicMax?: number;
}

const UPGRADE_KIND = { wallet: 'wallet', 'bomb-bag': 'bombBag', quiver: 'quiver' } as const;
const SIZE_OF = { wallet: 'walletCapacity', 'bomb-bag': 'bombsMax', quiver: 'arrowsMax' } as const;

/** The steps each fairy kind has given, for the kinds whose size was read. */
function stepsByUpgrade(sizes: FairySizes): Partial<Record<GreatFairy['upgrade'], number>> {
    const out: Partial<Record<GreatFairy['upgrade'], number>> = {};
    for (const upgrade of ['wallet', 'bomb-bag', 'quiver'] as const) {
        const size = sizes[SIZE_OF[upgrade]];
        const taken = size === undefined ? undefined : steps(UPGRADE_KIND[upgrade], size);
        if (taken !== undefined) out[upgrade] = taken;
    }
    const magic = sizes.magicMax === undefined ? undefined : MAGIC_STEPS.get(sizes.magicMax);
    if (magic !== undefined) out.magic = magic;
    return out;
}

/** A flag per fairy whose visit the sizes decide; one of a pair with one step taken has none. */
export function greatFairyFlags(sizes: FairySizes): Record<string, boolean> {
    const taken = stepsByUpgrade(sizes);
    const flags: Record<string, boolean> = {};
    for (const f of TWW_GREAT_FAIRIES) {
        const n = taken[f.upgrade];
        if (n === undefined) continue;
        const of = TWW_GREAT_FAIRIES.filter(g => g.upgrade === f.upgrade).length;
        if (n === 0 || n === of) flags[f.id] = n === of;
    }
    return flags;
}

/** How many Great Fairies have given their upgrade: only once every size is read. */
export function greatFairiesVisited(sizes: FairySizes): number | undefined {
    const taken = stepsByUpgrade(sizes);
    const kinds = [...new Set(TWW_GREAT_FAIRIES.map(f => f.upgrade))];
    if (kinds.some(k => taken[k] === undefined)) return undefined;
    return kinds.reduce((sum, k) => sum + (taken[k] ?? 0), 0);
}

/* each fairy's picture: her upgrade's first step, as the game draws it; the magic meter has none */
const FAIRY_ICON: Readonly<Record<GreatFairy['upgrade'], string | undefined>> = {
    wallet: 'wallet-1000',
    'bomb-bag': 'bomb-bag-60',
    quiver: 'quiver-60',
    magic: undefined,
};

export function greatFairyChecklist(): CollectibleSet {
    return {
        id: 'great-fairies',
        title: 'Great Fairies',
        noun: 'Great Fairy',
        icon: 'fairy',
        counter: 'greatFairies',
        entries: TWW_GREAT_FAIRIES.map(f => {
            const icon = FAIRY_ICON[f.upgrade];
            return {
                id: f.id,
                name: f.name,
                locationName: `${f.island} (${f.square})`,
                collectedBy: { flag: f.id },
                where: f.where,
                reward: f.gives,
                ...(f.needItems.length > 0 ? { needItems: [...f.needItems] } : {}),
                ...(icon ? { icon } : {}),
            };
        }),
    };
}
