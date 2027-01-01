import { guard, themeFromSeeds, type Catalogue, type CollectibleSet, type GamePack, type GameState } from '@mabelguide/sdk';
import { ARTIFACTS_TOLD, primeItems, primeLayouts } from './inventory.js';
import { itemGuide } from './guide/item-guide.js';
import { missions, missionSections } from './guide/missions.js';
import { walkthrough } from './guide/walkthrough.js';
import { HINTS_SET } from '../metroid/hints.js';
import { pictureRules } from '../metroid/pictures.js';
import { PICKUP_PICTURES } from './pictures.js';
import { LOG_COUNT, mappedSet, PRIME_GAME_ID, PRIME_MENUS_ID, visitedSet } from './source.js';
import { anyArea } from '../metroid/area-bits.js';
import { LOG_SET } from '../metroid/log-book.js';
import { CREATURES_ID, creatureList } from '../metroid/log/creature-pages.js';
import { LOG_BOOK_ID } from '../metroid/log/log-list.js';
import { pickupSet, pickupsOf } from './pickups.js';
import { LISTED_ROOMS, PRIME_WORLD_IDS, PRIME_WORLDS } from './worlds.js';

const LISTS_FILE = 'notes/lists.json';
/* the lists name rooms, so Build makes them from the player's disc (tools/lists.ts) */
const fromDisc = (key: string) => ({ localSource: { file: LISTS_FILE, key } });

const collectibles: CollectibleSet[] = [
    { id: 'energy-tanks', title: 'Energy Tanks', noun: 'Energy Tank', counter: 'energyTanks', ...fromDisc('energy-tanks') },
    /* 49 of them: late on, the ticked ones would bury the one still to find */
    { id: 'missiles', title: 'Missile Expansions', noun: 'Missile Expansion', counter: 'missileExpansions', rows: 'left', ...fromDisc('missiles') },
    { id: 'power-bombs', title: 'Power Bomb Expansions', noun: 'Power Bomb Expansion', counter: 'powerBombExpansions', ...fromDisc('power-bombs') },
    { id: 'artifacts', title: 'Chozo Artifacts', noun: 'Chozo Artifact', counter: 'artifacts', revealWhen: ARTIFACTS_TOLD, ...fromDisc('artifacts') },
    { id: LOG_BOOK_ID, title: 'Log book', noun: 'scan', counter: 'logBook', rows: 'left', ...fromDisc(LOG_BOOK_ID) },
    { id: 'rooms', title: 'Rooms', noun: 'room', counter: 'rooms', rows: 'left', ...fromDisc('rooms') },
];

export const catalogue: Catalogue = {
    items: primeItems(),
    counters: [
        { id: 'energy', label: 'Energy', role: 'health', max: 'energyMax' },
        { id: 'energyMax', label: 'Energy capacity', amount: true },
        { id: 'missiles', label: 'Missiles', max: 'missilesMax', amount: true },
        { id: 'missilesMax', label: 'Missile capacity', amount: true },
        /* a "?" until the first is found, as the item is */
        { id: 'powerBombs', label: 'Power Bombs', max: 'powerBombsMax', amount: true, revealWhen: { has: 'power-bomb' } },
        { id: 'powerBombsMax', label: 'Power Bomb capacity', amount: true, revealWhen: { has: 'power-bomb' } },
        { id: 'energyTanks', label: 'Energy Tanks', max: pickupsOf('energy-tanks') },
        { id: 'missileExpansions', label: 'Missile Expansions', max: pickupsOf('missiles') },
        { id: 'powerBombExpansions', label: 'Power Bomb Expansions', max: pickupsOf('power-bombs'), revealWhen: { has: 'power-bomb' } },
        { id: 'artifacts', label: 'Chozo Artifacts', max: pickupsOf('artifacts'), revealWhen: ARTIFACTS_TOLD },
        { id: 'logBook', label: 'Log book', max: LOG_COUNT },
        { id: 'rooms', label: 'Rooms', max: LISTED_ROOMS },
    ],
    flagSets: [HINTS_SET, LOG_SET, ...PRIME_WORLD_IDS.flatMap(id => [visitedSet(id), mappedSet(id), pickupSet(id)])],
    inventoryLayouts: primeLayouts(),
    counterRow: [
        { kind: 'count', counter: 'missiles' },
        { kind: 'count', counter: 'powerBombs' },
        { kind: 'count', counter: 'artifacts', label: 'Artifacts' },
    ],
    missions,
    missionSections,
    walkthrough,
    collectibles,
    reference: [],
    itemGuide: [...itemGuide],
    actorNotes: { file: `notes/${CREATURES_ID}.json`, reference: creatureList(PRIME_WORLDS.map(w => ({ id: w.id, name: w.name, revealWhen: anyArea(visitedSet(w.id), w.rooms) }))) },
    chips: [],
    pinRules: pictureRules(PICKUP_PICTURES),
    pinCategories: [
        { id: 'upgrades', label: 'Upgrades', shownByDefault: true, icon: 'powerup', doneWord: 'Collected' },
        { id: 'missiles', label: 'Missile Expansions', shownByDefault: true, icon: 'weapon', doneWord: 'Collected' },
        { id: 'energy-tanks', label: 'Energy Tanks', shownByDefault: true, icon: 'health', doneWord: 'Collected' },
        { id: 'power-bombs', label: 'Power Bomb Expansions', shownByDefault: true, icon: 'bonus', doneWord: 'Collected' },
        { id: 'artifacts', label: 'Chozo Artifacts', shownByDefault: true, icon: 'key', doneWord: 'Collected' },
        { id: 'locked-doors', label: "Doors you can't open yet", shownByDefault: true, icon: 'door' },
        { id: 'doors', label: 'Doors you can open', shownByDefault: false, icon: 'door' },
        { id: 'elevators', label: 'Elevators', shownByDefault: true, icon: 'exit' },
        { id: 'stations', label: 'Save, Map and Missile Stations', shownByDefault: true, icon: 'start' },
    ],
};

/** Where Samus is, for the AI, then what the state holds. */
function describeState(state: GameState): string[] {
    if (state.locationId === PRIME_MENUS_ID) return ['In the menus'];
    const world = PRIME_WORLDS.find(w => w.id === state.locationId);
    guard(world !== undefined, `metroid-prime: no world ${state.locationId}`);
    const c = state.counters;
    if (!c) return [`Loading ${world.name}`];
    return [
        `In ${world.name}`,
        `${c['energy']} of ${c['energyMax']} energy`,
        `${c['missiles']} of ${c['missilesMax']} missiles`,
        `${c['energyTanks']} of ${pickupsOf('energy-tanks')} Energy Tanks and ${c['missileExpansions']} of ${pickupsOf('missiles')} Missile Expansions found`,
    ];
}

export const primePack: GamePack = {
    id: PRIME_GAME_ID,
    title: 'Metroid Prime',
    /* the game's own height for Samus (CTweakPlayer's mPlayerHeight, read in a run's memory) is 2.7
     * units, taken as two metres in her suit */
    world: { unitsPerMeter: 1.35 },
    /* the title screen's embers and the map screen's orange */
    theme: themeFromSeeds({ base: '#1d0d08', accent: '#ff8f3f', page: ['#f1cfb4', '#c47048'] }),
    catalogue,
    describeState,
};
