import { evaluate, themeFromSeeds, type Catalogue, type CollectibleSet, type GamePack, type GameState } from '@mabelguide/sdk';
import { TWW_VERIFIED_FIGURINES } from './evidence.js';
import { bagCounters, bagItemGuide } from './bags.js';
import { CHARTS_DECIPHERED_SET, CHARTS_HELD_SET, CHARTS_SALVAGED_SET, TRIFORCE_CHART_COUNT } from './chart-bits.js';
import { chartsDecipheredChecklist, chartTreasureChecklist, treasureChartsHeldChecklist, triforceChartsHeldChecklist } from './charts.js';
import { greatFairyChecklist, TWW_GREAT_FAIRIES } from './great-fairies.js';
import { TWW_LOGO_ICON } from './icons.js';
import { heartPieceChecklist } from './heart-pieces.js';
import { tingleStatueChecklist } from './tingle-statues.js';
import { TINGLE_STATUES } from './guide/tingle-statues.js';
import { TREASURE_CHARTS } from './guide/charts.js';
import { TWW_FIGURINES_NOT_DRAWN } from './figurine-models.js';
import { FIGURINE_SET, figurineCollectedBy, figurineId, FIGURINES_ICON, TWW_FIGURINE_COUNT, TWW_FIGURINES, TWW_HALL_NAMES } from './figurines.js';
import { twwItems, twwLayouts } from './inventory.js';
import { ITEMS_GOT_SET, shardIcon, TWW_PEARLS, TWW_SONGS, TWW_TRIFORCE_SHARDS } from './items.js';
import { chips } from './guide/chips.js';
import { BATON_HELD, COLLECT_SET, DINS_PEARL_TOLD, findStoryReveal, TRIFORCE_QUEST_STARTED } from './guide/conditions.js';
import { FIGURINE_GUIDE, type FigurineGuide } from './guide/figurines.js';
import { ITEM_GUIDE } from './guide/item-guide.js';
import { missions, missionSections } from './guide/missions.js';
import { TWW_MANUAL } from './guide/manual.js';
import { foeMet, TWW_ENEMIES_REFERENCE } from './guide/enemy-filters.js';
import { TWW_FOES } from './guide/foes.js';
import { FOUND_ITEMS, TWW_MANUAL_PAGES } from './guide/pages.js';
import { REFERENCE } from './guide/reference.js';
import { wayOnSection } from './guide/way-on.js';
import { SHARDS, shardWhere } from './guide/triforce.js';
import { walkthrough } from './guide/walkthrough.js';
import { TWW_PLACES } from './places.js';
import { DELIVERIES_SET, EVENTS_SET, SPOILS_GOT_SET } from './events.js';
import { TWW_FLAG_SETS } from './save-flags.js';
import { NO_WIND, WIND_DISPLAY, WIND_WAYS } from './wind.js';
import { TWW_GAME_ID } from './source.js';

const revealOf = (name: string) => {
    const gate = findStoryReveal(name);
    return gate ? { revealWhen: gate } : {};
};

/* a spoil or a letter called after an enemy (Boko Baba Seed) gives the enemy's name away, so its
 * count waits for the enemy's own entry in Ref, or for one to be held (SPOILERS-38 in the core) */
const enemyRevealOf = (label: string) => {
    const enemy = Object.entries(TWW_FOES).find(([name]) => label.startsWith(name));
    const gate = enemy && foeMet(enemy[0], enemy[1]);
    return gate ? { revealWhen: gate } : {};
};

/* an item with a song's, a pearl's or a quest's name waits for the same moment: an unheld one with no gate of its
 * own keeps its name out of every title that has it, the quest's own included (unseenNames in the sdk) */
const plainName = (name: string): string => name.replace(/’/g, "'").replace(/^The /, '');
const NAME_GATES = new Map([...REFERENCE.flatMap(s => s.entries), ...missions].flatMap(e => (e.revealWhen ? [[plainName(e.title), e.revealWhen] as const] : [])));
const nameGateOf = (label: string) => {
    const gate = NAME_GATES.get(plainName(label));
    return gate ? { revealWhen: gate } : {};
};

/** The gallery's checklist, grouped by hall: a figurine whose bit no run verified has no
 * condition, so it reads not tracked (TWW-34). */
export function figurineChecklist(
    verified: ReadonlySet<number>,
    guides: ReadonlyMap<number, FigurineGuide> = FIGURINE_GUIDE,
): CollectibleSet {
    const stray = [...verified].filter(no => !TWW_FIGURINES.some(f => f.no === no));
    if (stray.length > 0) throw new Error(`wind-waker: verified figurines ${stray.join(', ')} aren't figurines`);
    return {
        id: 'figurines',
        title: 'Nintendo Gallery figurines',
        noun: 'figurine',
        counter: 'figurines',
        icon: FIGURINES_ICON,
        entries: TWW_FIGURINES.map(f => {
            const guide = guides.get(f.no);
            /* every figurine has its guide entry (TWW-35): a miss is a bug */
            if (!guide) throw new Error(`wind-waker: figurine ${f.no} has no guide entry`);
            return {
                id: figurineId(f.no),
                name: f.name,
                locationName: TWW_HALL_NAMES[f.hall],
                ...(verified.has(f.no) ? { collectedBy: figurineCollectedBy(f.no) } : {}),
                where: guide.where,
                needItems: [...guide.needItems],
                ...(TWW_FIGURINES_NOT_DRAWN.has(f.no) ? {} : { icon: figurineId(f.no) }),
                /* a boss's or a twist's name waits for the meeting, made or not (TWW-49) */
                ...revealOf(f.name),
            };
        }),
    };
}

export const catalogue: Catalogue = {
    items: twwItems().map(i => ({ ...i, ...nameGateOf(i.label) })),
    counters: [
        { id: 'hearts', label: 'Hearts', role: 'health', max: 'heartsMax', icon: 'heart-container' },
        { id: 'heartsMax', label: 'Heart Containers', icon: 'heart-container' },
        { id: 'heartPieces', label: 'Pieces of Heart', max: 4, icon: 'heart-piece' },
        /* quantities held, not progress toward a whole: they open no checklist (design rule 12) */
        { id: 'rupees', label: 'Rupees', max: 'walletCapacity', amount: true },
        { id: 'walletCapacity', label: 'Wallet' },
        { id: 'magic', label: 'Magic', role: 'magic', max: 'magicMax' },
        { id: 'magicMax', label: 'Magic Meter' },
        /* a count of a hunt not yet set tells of it: a "?" until it is, or one is held (TWW-49) */
        { id: 'triforceShards', label: 'Triforce Shards', max: TWW_TRIFORCE_SHARDS, revealWhen: TRIFORCE_QUEST_STARTED },
        { id: 'pearls', label: 'Pearls', max: TWW_PEARLS.length, revealWhen: DINS_PEARL_TOLD },
        { id: 'songs', label: 'Songs', max: TWW_SONGS.length, revealWhen: BATON_HELD },
        { id: 'arrows', label: 'Arrows', max: 'arrowsMax', icon: 'bow', amount: true },
        { id: 'arrowsMax', label: 'Quiver' },
        { id: 'bombs', label: 'Bombs', max: 'bombsMax', icon: 'bombs', amount: true },
        { id: 'bombsMax', label: 'Bomb Bag' },
        /* the way it blows, not a count */
        { id: 'wind', label: 'Wind blows', display: WIND_DISPLAY, amount: true },
        { id: 'figurines', label: 'Figurines', max: TWW_FIGURINE_COUNT, icon: FIGURINES_ICON },
        /* the Treasure Charts' total names nothing ahead; the Triforce Charts' waits for their hunt, so
         * no count drawn before it includes them (TWW-49) */
        { id: 'treasureCharts', label: 'Treasure Charts', max: TREASURE_CHARTS.length, icon: 'chart-treasure' },
        { id: 'triforceCharts', label: 'Triforce Charts', max: TRIFORCE_CHART_COUNT, icon: 'chart-triforce', revealWhen: TRIFORCE_QUEST_STARTED },
        { id: 'chartsDeciphered', label: 'Deciphered', max: TRIFORCE_CHART_COUNT, icon: 'chart-triforce', revealWhen: TRIFORCE_QUEST_STARTED },
        { id: 'chartTreasure', label: 'Salvaged', max: TREASURE_CHARTS.length, icon: 'chart-treasure' },
        { id: 'tingleStatues', label: 'Tingle Statues', max: TINGLE_STATUES.length, icon: 'tingle-statue' },
        { id: 'greatFairies', label: 'Great Fairies', max: TWW_GREAT_FAIRIES.length, icon: 'fairy' },
        ...bagCounters().map(c => ({ ...c, ...enemyRevealOf(c.label) })),
    ],
    /* collect: the sword's power bits the guide reads (guide/conditions.ts); not streamed yet */
    flagSets: ['triforce', ITEMS_GOT_SET, COLLECT_SET, ...TWW_FLAG_SETS, FIGURINE_SET, CHARTS_HELD_SET, CHARTS_SALVAGED_SET, CHARTS_DECIPHERED_SET, EVENTS_SET, DELIVERIES_SET, SPOILS_GOT_SET],
    /* no counterRow: the Triforce and Pearls grids show the same counts (TWW-23) */
    inventoryLayouts: twwLayouts(),
    missions,
    missionSections,
    collectibles: [
        {
            id: 'triforce',
            title: 'Triforce Shards',
            noun: 'Triforce Shard',
            counter: 'triforceShards',
            revealWhen: TRIFORCE_QUEST_STARTED,
            /* each row the shard's own picture, as the Triforce grid draws it (design rule 7) */
            icon: shardIcon(1),
            entries: SHARDS.map(s => ({
                id: `shard-${s.no}`,
                name: s.name,
                where: shardWhere(s),
                needItems: [...s.needItems],
                icon: shardIcon(s.no),
                /* bit no - 1 of mTriforce is shard no (items.ts) */
                collectedBy: { bit: { set: 'triforce', index: 0, mask: 1 << (s.no - 1) } },
            })),
        },
        figurineChecklist(TWW_VERIFIED_FIGURINES),
        heartPieceChecklist(),
        treasureChartsHeldChecklist(),
        chartTreasureChecklist(),
        triforceChartsHeldChecklist(),
        chartsDecipheredChecklist(),
        tingleStatueChecklist(),
        greatFairyChecklist(),
    ],
    /* the quest screen and the secrets, then the manual (guide/manual.ts); which page each is on is guide/pages.ts */
    reference: [...REFERENCE, FOUND_ITEMS, wayOnSection(twwItems()), ...TWW_MANUAL],
    manual: TWW_MANUAL_PAGES,
    /* how to beat each enemy, on its Map card and in the Manual (guide/foes.ts) */
    actorNotes: { file: 'notes/foes.json', reference: TWW_ENEMIES_REFERENCE },
    itemGuide: [...ITEM_GUIDE, ...bagItemGuide()],
    walkthrough,
    chips,
    pinRules: [],
    /* the map's pins from the actor lists (tools/pins.ts) */
    pinCategories: [
        { id: 'chests', label: 'Chests', shownByDefault: true, icon: 'item' },
        { id: 'heart-pieces', label: 'Pieces of Heart', shownByDefault: true, icon: 'health' },
        { id: 'treasure-charts', label: 'Treasure Chart spots', shownByDefault: false, icon: 'secret' },
        { id: 'triforce-charts', label: 'Triforce Chart spots', shownByDefault: false, icon: 'key' },
        { id: 'sunken-treasure', label: 'Sunken treasure', shownByDefault: false, icon: 'secret' },
        { id: 'great-fairies', label: 'Great Fairies', shownByDefault: true, icon: 'powerup' },
        { id: 'tingle-statues', label: 'Tingle Statues', shownByDefault: true, icon: 'bonus' },
        { id: 'big-octos', label: 'Big Octos', shownByDefault: true, icon: 'enemy' },
        { id: 'submarines', label: 'Submarines', shownByDefault: true, icon: 'door' },
        { id: 'platforms', label: 'Lookout Platforms', shownByDefault: false, icon: 'weapon' },
        { id: 'enemies', label: 'Enemies', shownByDefault: false, icon: 'enemy' },
        { id: 'npcs', label: 'Characters', shownByDefault: true, icon: 'npc' },
        /* where the quests' Show on map goes: off, for the Map draws the one asked for whatever is off */
        { id: 'quest-spots', label: 'Quest spots', shownByDefault: false, icon: 'key' },
    ],
};

const describeWind = (way: number): string => {
    if (way === NO_WIND) return 'No wind';
    const to = WIND_WAYS[way];
    if (to === undefined) throw new Error(`wind-waker: no wind blows ${way}`);
    return `The wind blows ${to.toLowerCase()}`;
};

/** Where Link is, for the AI: the place, then what the state holds. The shards only once their
 * hunt has begun, by what the save shows: before, a count of them tells of a quest ahead (TWW-48). */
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
        ...(c['triforceShards'] !== undefined && evaluate(TRIFORCE_QUEST_STARTED, state) === 'met'
            ? [`${c['triforceShards']}/${TWW_TRIFORCE_SHARDS} Triforce shards`]
            : []),
        ...(c['arrows'] !== undefined ? [`${c['arrows']} arrows`] : []),
        ...(c['wind'] !== undefined ? [describeWind(c['wind'])] : []),
    ];
}

export const twwPack: GamePack = {
    id: TWW_GAME_ID,
    title: 'The Legend of Zelda: The Wind Waker',
    /* not measured: no map shows positions yet (README, Limitations) */
    /* Link stands 125 units tall (daPy_lk_c's mHeight, d_a_player_main.cpp), a child of about
     * 1.25 m: 100 units to the metre */
    world: { unitsPerMeter: 100 },
    /* seeds from the title screen: the night sea, the Wind Waker's gold, the sky's blues; its logo
     * built from the player's disc (tools/logo.ts) */
    theme: { ...themeFromSeeds({ base: '#0b1d33', accent: '#f0c24a', page: ['#bfe3f5', '#6aa8d8'] }), logo: TWW_LOGO_ICON, tabTitles: { reference: 'Manual' } },
    catalogue,
    describeState,
};
