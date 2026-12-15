import { themeFromSeeds, type Catalogue, type GamePack, type GameState } from '@gameslate/sdk';
import { TWW_EQUIPMENT, TWW_ITEMS, TWW_PEARLS, TWW_SONGS, TWW_TRIFORCE_SHARDS } from './items.js';
import { chips } from './guide/chips.js';
import { COLLECT_SET } from './guide/conditions.js';
import { ITEM_GUIDE } from './guide/item-guide.js';
import { missions, missionSections } from './guide/missions.js';
import { REFERENCE } from './guide/reference.js';
import { walkthrough } from './guide/walkthrough.js';
import { TWW_PLACES } from './places.js';
import { TWW_GAME_ID } from './source.js';

const SLOT_ORDER = [
    'telescope',
    'sail',
    'wind-waker',
    'grappling-hook',
    'spoils-bag',
    'boomerang',
    'deku-leaf',
    'tingle-tuner',
    'picto-box',
    'iron-boots',
    'magic-armor',
    'bait-bag',
    'bow',
    'bombs',
    'delivery-bag',
    'hookshot',
    'skull-hammer',
];

const ordinal = (n: number) => ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'][n] ?? `${n + 1}th`;

export const catalogue: Catalogue = {
    items: [
        ...TWW_ITEMS.map(({ itemNo: _, ...item }) => item),
        ...TWW_EQUIPMENT.map(([, , item]) => item),
        ...TWW_SONGS,
        ...TWW_PEARLS,
    ],
    counters: [
        { id: 'hearts', label: 'Hearts', role: 'health', max: 'heartsMax' },
        { id: 'heartsMax', label: 'Heart Containers' },
        { id: 'rupees', label: 'Rupees', max: 'walletCapacity' },
        { id: 'walletCapacity', label: 'Wallet' },
        { id: 'magic', label: 'Magic', role: 'magic', max: 'magicMax' },
        { id: 'magicMax', label: 'Magic Meter' },
        { id: 'triforceShards', label: 'Triforce Shards', max: TWW_TRIFORCE_SHARDS },
        { id: 'pearls', label: 'Pearls', max: TWW_PEARLS.length },
        { id: 'songs', label: 'Songs', max: TWW_SONGS.length },
        { id: 'arrows', label: 'Arrows', max: 'arrowsMax' },
        { id: 'arrowsMax', label: 'Quiver' },
        { id: 'bombs', label: 'Bombs', max: 'bombsMax' },
        { id: 'bombsMax', label: 'Bomb Bag' },
    ],
    /* collect: the sword's power bits the guide reads (guide/conditions.ts); not streamed yet */
    flagSets: ['triforce', COLLECT_SET],
    counterRow: [
        { kind: 'count', counter: 'triforceShards', label: 'Triforce' },
        { kind: 'count', counter: 'pearls', label: 'Pearls' },
    ],
    inventoryLayouts: [
        {
            kind: 'counters',
            id: 'link',
            title: 'Link',
            counters: ['hearts', 'rupees', 'magic', 'arrows', 'bombs'],
        },
        { kind: 'slotGrid', id: 'items', title: 'Items', columns: 6, slots: SLOT_ORDER },
        {
            kind: 'slotGrid',
            id: 'equipment',
            title: 'Equipment',
            columns: 6,
            slots: TWW_EQUIPMENT.map(([, , item]) => item.id),
        },
        { kind: 'slotGrid', id: 'songs', title: 'Songs', columns: 6, slots: TWW_SONGS.map(s => s.id) },
        { kind: 'slotGrid', id: 'pearls', title: 'Pearls', columns: 3, slots: TWW_PEARLS.map(p => p.id) },
    ],
    missions,
    missionSections,
    collectibles: [
        {
            id: 'triforce',
            title: 'Triforce Shards',
            noun: 'Triforce Shard',
            counter: 'triforceShards',
            entries: Array.from({ length: TWW_TRIFORCE_SHARDS }, (_, i) => ({
                id: `shard-${i + 1}`,
                name: `${ordinal(i)} shard`,
                collectedBy: { bit: { set: 'triforce', index: 0, mask: 1 << i } },
            })),
        },
    ],
    reference: REFERENCE,
    itemGuide: ITEM_GUIDE,
    walkthrough,
    chips,
    pinRules: [],
};

/** Where Link is, for the AI: the place, then what the state holds. */
function describeState(state: GameState): string[] {
    const c = state.counters ?? {};
    const place = TWW_PLACES.get(state.locationId);
    /* every id the source reports is a place's: a miss is a bug */
    if (!place) throw new Error(`wind-waker: no place ${state.locationId}`);
    return [
        `At ${place.name}`,
        ...(c['hearts'] !== undefined && c['heartsMax'] !== undefined
            ? [`${c['hearts']}/${c['heartsMax']} hearts`]
            : []),
        ...(c['rupees'] !== undefined ? [`${c['rupees']} rupees`] : []),
        ...(c['triforceShards'] !== undefined
            ? [`${c['triforceShards']}/${TWW_TRIFORCE_SHARDS} Triforce shards`]
            : []),
        ...(c['arrows'] !== undefined ? [`${c['arrows']} arrows`] : []),
    ];
}

export const twwPack: GamePack = {
    id: TWW_GAME_ID,
    title: 'The Legend of Zelda: The Wind Waker',
    /* not measured: no map shows positions yet (README, Limitations) */
    /* Link stands 125 units tall (daPy_lk_c's mHeight, d_a_player_main.cpp), a child of about
     * 1.25 m: 100 units to the metre */
    world: { unitsPerMeter: 100 },
    /* seeds from the title screen: the night sea, the Wind Waker's gold, the sky's blues */
    theme: themeFromSeeds({ base: '#0b1d33', accent: '#f0c24a', page: ['#bfe3f5', '#6aa8d8'] }),
    catalogue,
    describeState,
};
