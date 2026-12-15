import { themeFromSeeds, type Catalogue, type GamePack, type GameState } from '@gameslate/sdk';
import { TWW_TRACKED } from './evidence.js';
import { twwItems, twwLayouts } from './inventory.js';
import { TWW_PEARLS, TWW_SONGS, TWW_TRIFORCE_SHARDS } from './items.js';
import { chips } from './guide/chips.js';
import { COLLECT_SET } from './guide/conditions.js';
import { ITEM_GUIDE } from './guide/item-guide.js';
import { missions, missionSections } from './guide/missions.js';
import { REFERENCE } from './guide/reference.js';
import { walkthrough } from './guide/walkthrough.js';
import { TWW_PLACES } from './places.js';
import { TWW_FLAG_SETS } from './save-flags.js';
import { TWW_GAME_ID } from './source.js';

const ordinal = (n: number) => ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'][n] ?? `${n + 1}th`;

export const catalogue: Catalogue = {
    items: twwItems(),
    counters: [
        { id: 'hearts', label: 'Hearts', role: 'health', max: 'heartsMax', icon: 'heart-container' },
        { id: 'heartsMax', label: 'Heart Containers', icon: 'heart-container' },
        { id: 'heartPieces', label: 'Pieces of Heart', max: 4, icon: 'heart-container' },
        { id: 'rupees', label: 'Rupees', max: 'walletCapacity' },
        { id: 'walletCapacity', label: 'Wallet' },
        { id: 'magic', label: 'Magic', role: 'magic', max: 'magicMax' },
        { id: 'magicMax', label: 'Magic Meter' },
        { id: 'triforceShards', label: 'Triforce Shards', max: TWW_TRIFORCE_SHARDS },
        { id: 'pearls', label: 'Pearls', max: TWW_PEARLS.length },
        { id: 'songs', label: 'Songs', max: TWW_SONGS.length },
        { id: 'arrows', label: 'Arrows', max: 'arrowsMax', icon: 'bow' },
        { id: 'arrowsMax', label: 'Quiver' },
        { id: 'bombs', label: 'Bombs', max: 'bombsMax', icon: 'bombs' },
        { id: 'bombsMax', label: 'Bomb Bag' },
    ],
    /* collect: the sword's power bits the guide reads (guide/conditions.ts); not streamed yet */
    flagSets: ['triforce', COLLECT_SET, ...TWW_FLAG_SETS],
    counterRow: [
        { kind: 'count', counter: 'triforceShards', label: 'Triforce' },
        { kind: 'count', counter: 'pearls', label: 'Pearls' },
    ],
    inventoryLayouts: twwLayouts(TWW_TRACKED),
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
    /* the map's pins from the actor lists (tools/pins.ts) */
    pinCategories: [
        { id: 'chests', label: 'Chests', shownByDefault: true, icon: 'item' },
        { id: 'heart-pieces', label: 'Pieces of Heart', shownByDefault: true, icon: 'health' },
        { id: 'sunken-treasure', label: 'Sunken treasure', shownByDefault: false, icon: 'secret' },
        { id: 'enemies', label: 'Enemies', shownByDefault: false, icon: 'enemy' },
        { id: 'npcs', label: 'Characters', shownByDefault: true, icon: 'npc' },
    ],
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
