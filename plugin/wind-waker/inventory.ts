import type { CatalogueItem, CatalogueLayout, CatalogueSlot, Condition } from '@gameslate/sdk';
import { TWW_UNSEEN_ITEMS, type TwwEvidenceGroup } from './evidence.js';
import { TWW_BORROWED_ICONS, TWW_ICON_TEXTURES } from './icons.js';
import {
    bottleContentId,
    bottleSlotId,
    TWW_BOTTLE_CONTENTS,
    TWW_BOTTLE_SLOTS,
    TWW_EQUIPMENT,
    TWW_INVENTORY_READ_FLAG,
    TWW_ITEMS,
    TWW_PEARLS,
    TWW_SHARD_ITEMS,
    TWW_SONGS,
    TWW_UPGRADES,
} from './items.js';

/*
 * The Inventory tab as the pause menu lays it out (TWW-23): Items, the 21 slots of the item
 * screen in its order (six to a row, for 44 px touch areas on a phone), and Quest Status's equipment, songs, pearls and shards; then
 * the capacities as upgrades. An upgrade chain (the Picto Box, the bow's arrows, the sword, the
 * shield, a bottle's contents, the wallet, quiver and bomb bag) takes one slot, showing the
 * stage held, as the menu draws one picture in its place.
 */

/* A flag the decoder never sets: a slot drawn while it holds is drawn not tracked. The inventory
 * is one list, so an item it leaves off (TWW_UNSEEN_ITEMS) would read as not held: its slot says
 * it isn't known instead. */
export const TWW_UNREAD: Condition = { flag: 'wind-waker.unread' };

/* At the title, the file select and while a stage loads the inventory isn't read, so every stage
 * of a chain would be unknown and drawn: then only the first stage is (not tracked). */
const INVENTORY_READ: Condition = { flag: TWW_INVENTORY_READ_FLAG };

/** The slot builders, for the ids the decoder leaves off the inventory (`leftOff`). */
function slotsFor(leftOff: ReadonlySet<string>) {
    const unseen = (id: string, when: Condition): Condition => (leftOff.has(id) ? { all: [when, TWW_UNREAD] } : when);
    /** A grid's slot for an item: drawn not tracked when no menu confirmed it. */
    const slotFor = (id: string): CatalogueSlot => (leftOff.has(id) ? { id, when: TWW_UNREAD } : id);
    /**
     * One place in the menu holding one of several items, each later one replacing those before
     * it (the Master Sword the Hero's): the first while none of the others is held, each other
     * while it is and no later one is.
     */
    const readChain = (first: string, rest: readonly string[]): CatalogueSlot[] => {
        const laterHeld = (from: number): Condition => ({ any: rest.slice(from).map(has => ({ has })) });
        return [
            { id: first, when: unseen(first, { not: laterHeld(0) }) },
            ...rest.map((id, i): CatalogueSlot => {
                const own: Condition =
                    i + 1 < rest.length
                        ? { all: [{ has: id }, { not: laterHeld(i + 1) }, INVENTORY_READ] }
                        : { all: [{ has: id }, INVENTORY_READ] };
                return { id, when: unseen(id, own) };
            }),
        ];
    };
    /* A chain whose later stages the decoder leaves off: the stages before them as above, but the
     * last of those, held, may stand for one of the stages not read (the bow for the Light
     * Arrows), so it's drawn not tracked; not held, it's known missing. */
    const chain = (ids: readonly string[]): CatalogueSlot[] => {
        const [first, ...rest] = ids;
        if (first === undefined) throw new Error('a chain of no items');
        const cut = rest.findIndex(id => leftOff.has(id));
        if (cut === -1) return readChain(first, rest);
        if (cut === 0) return [leftOff.has(first) ? slotFor(first) : { id: first, when: { any: [{ not: { has: first } }, TWW_UNREAD] } }];
        const read = readChain(first, rest.slice(0, cut));
        const last = read.at(-1);
        if (last === undefined || typeof last === 'string') throw new Error(`a chain's stage ${String(last)} with no condition`);
        return [...read.slice(0, -1), { id: last.id, when: { all: [last.when, TWW_UNREAD] } }];
    };
    /* A bottle: what it holds, else the bottle itself: known missing with no bottle, not tracked
     * while it holds a content the decoder leaves off. */
    const bottleSlot = (n: number): CatalogueSlot[] => {
        const contents = TWW_BOTTLE_CONTENTS.filter(c => !leftOff.has(c.id)).map(c => ({ id: bottleContentId(n, c.id) }));
        const held: Condition = { has: bottleSlotId(n) };
        const noContent: Condition = { not: { any: contents.map(c => ({ has: c.id })) } };
        const base: Condition = leftOff.size ? { all: [noContent, { any: [{ not: held }, TWW_UNREAD] }] } : noContent;
        return [{ id: bottleSlotId(n), when: base }, ...contents.map((c): CatalogueSlot => ({ id: c.id, when: { all: [{ has: c.id }, INVENTORY_READ] } }))];
    };
    return { slotFor, chain, bottleSlot };
}

/** One slot standing for a chain whose state isn't read: its first stage, not tracked. */
const unreadChain = (ids: readonly string[]): CatalogueSlot[] => {
    const [first] = ids;
    if (first === undefined) throw new Error('a chain of no items');
    return [{ id: first, when: TWW_UNREAD }];
};

function getAt<T>(list: readonly T[], i: number): T {
    const v = list[i];
    if (v === undefined) throw new Error(`wind-waker: upgrade stage ${i} of ${list.length}`);
    return v;
}

const iconOf = (id: string): { icon?: string } => (id in TWW_ICON_TEXTURES || id in TWW_BORROWED_ICONS ? { icon: id } : {});

const bottleItems = (n: number): CatalogueItem[] => [
    { id: bottleSlotId(n), label: `Bottle ${n}`, short: 'Btl', category: 'bottle' },
    ...TWW_BOTTLE_CONTENTS.map(c => ({ id: bottleContentId(n, c.id), label: c.label, short: c.short, category: 'bottle', icon: c.id })),
];

const upgradeItems = (): CatalogueItem[] =>
    Object.values(TWW_UPGRADES).flatMap(u =>
        u.ids.map((id, i) => ({ id, label: getAt(u.labels, i), short: String(getAt(u.sizes, i)), category: 'upgrade', ...iconOf(id) })),
    );

/** The catalogue's items: what the menus draw, each with its picture when the disc has one. */
export function twwItems(): CatalogueItem[] {
    const withIcon = (item: CatalogueItem): CatalogueItem => ({ ...item, ...iconOf(item.id) });
    return [
        /* a bottle's content stays an item of its own too: the inventory lists it beside its bottle */
        ...TWW_ITEMS.map(({ itemNo: _, ...item }) => withIcon(item)),
        ...TWW_BOTTLE_SLOTS.flatMap((_, i) => bottleItems(i + 1)),
        ...TWW_EQUIPMENT.map(([, , item]) => withIcon(item)),
        /* every song is drawn with the baton, as Quest Status draws them */
        ...TWW_SONGS.map(s => ({ ...s, icon: 'wind-waker' })),
        ...TWW_PEARLS.map(withIcon),
        ...TWW_SHARD_ITEMS.map(withIcon),
        ...upgradeItems(),
    ];
}

/** The layouts, for the groups the decoder ships: an untracked chain is one slot, not tracked. */
export function twwLayouts(tracked: ReadonlySet<TwwEvidenceGroup>): CatalogueLayout[] {
    const { slotFor, chain, bottleSlot } = slotsFor(tracked.has('unseen') ? new Set() : TWW_UNSEEN_ITEMS);
    const items: CatalogueSlot[] = [
        ...['telescope', 'sail', 'wind-waker', 'grappling-hook', 'spoils-bag', 'boomerang', 'deku-leaf'].map(slotFor),
        slotFor('tingle-tuner'),
        ...chain(['picto-box', 'deluxe-picto-box']),
        ...['iron-boots', 'magic-armor', 'bait-bag'].map(slotFor),
        ...chain(['bow', 'magic-arrows', 'light-arrows']),
        slotFor('bombs'),
        ...TWW_BOTTLE_SLOTS.flatMap((_, i) => bottleSlot(i + 1)),
        ...['delivery-bag', 'hookshot', 'skull-hammer'].map(slotFor),
    ];
    const equipment: CatalogueSlot[] = [
        ...chain(['heros-sword', 'master-sword']),
        ...chain(['heros-shield', 'mirror-shield']),
        ...['power-bracelets', 'pirates-charm', 'heros-charm'].map(slotFor),
    ];
    const upgrades = Object.values(TWW_UPGRADES).flatMap(u => (tracked.has('capacities') ? chain(u.ids) : unreadChain(u.ids)));
    return [
        { kind: 'counters', id: 'link', title: 'Link', counters: ['heartPieces', 'rupees', 'arrows', 'bombs'] },
        { kind: 'slotGrid', id: 'items', title: 'Items', columns: 6, slots: items },
        { kind: 'slotGrid', id: 'equipment', title: 'Equipment', columns: 5, slots: equipment },
        { kind: 'slotGrid', id: 'songs', title: 'Songs', columns: 6, slots: TWW_SONGS.map(s => s.id) },
        { kind: 'slotGrid', id: 'pearls', title: 'Pearls', columns: 3, slots: TWW_PEARLS.map(p => p.id) },
        { kind: 'slotGrid', id: 'triforce', title: 'Triforce', columns: 4, slots: TWW_SHARD_ITEMS.map(s => s.id) },
        { kind: 'slotGrid', id: 'upgrades', title: 'Upgrades', columns: 3, slots: upgrades },
        /* its card opens the figurines' checklist, counted or not */
        { kind: 'counters', id: 'gallery', title: 'Nintendo Gallery', counters: ['figurines'] },
    ];
}
