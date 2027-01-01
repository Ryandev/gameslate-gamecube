import { guardNotNull, themeFromSeeds, type Catalogue, type CollectibleSet, type GamePack, type GameState } from '@mabelguide/sdk';
import { HINTS_SET } from '../metroid/hints.js';
import { pictureRules } from '../metroid/pictures.js';
import { PICKUP_PICTURES } from './pictures.js';
import { itemGuide } from './guide/item-guide.js';
import { missions, missionSections } from './guide/missions.js';
import { walkthrough } from './guide/walkthrough.js';
import { prime2Items, prime2Layouts, SKY_KEYS_TOLD, TEMPLE_KEYS_TOLD } from './inventory.js';
import { pickupSet, pickupsOf } from './pickups.js';
import { LOG_COUNT, mappedSet, PRIME2_GAME_ID, PRIME2_MENUS_ID, visitedSet } from './source.js';
import { anyArea } from '../metroid/area-bits.js';
import { LOG_SET } from '../metroid/log-book.js';
import { CREATURES_ID, creatureList } from '../metroid/log/creature-pages.js';
import { LOG_BOOK_ID } from '../metroid/log/log-list.js';
import { LISTED_ROOMS, PRIME2_WORLD_IDS, PRIME2_WORLDS } from './worlds.js';

const LISTS_FILE = 'notes/lists.json';
/* the lists name rooms, so Build makes them from the player's disc (tools/lists.ts) */
const fromDisc = (key: string) => ({ localSource: { file: LISTS_FILE, key } });
const HAS_POWER_BOMB = { has: 'power-bomb' };
/* either beam brings its ammo, and the expansions add to both */
const HAS_BEAM_AMMO = { any: [{ has: 'dark-beam' }, { has: 'light-beam' }] };

const collectibles: CollectibleSet[] = [
    { id: 'energy-tanks', title: 'Energy Tanks', noun: 'Energy Tank', counter: 'energyTanks', ...fromDisc('energy-tanks') },
    /* 49 of them: late on, the ticked ones would bury the one still to find */
    { id: 'missiles', title: 'Missile Expansions', noun: 'Missile Expansion', counter: 'missileExpansions', rows: 'left', ...fromDisc('missiles') },
    { id: 'power-bombs', title: 'Power Bomb Expansions', noun: 'Power Bomb Expansion', counter: 'powerBombExpansions', revealWhen: HAS_POWER_BOMB, ...fromDisc('power-bombs') },
    { id: 'beam-ammo', title: 'Beam Ammo Expansions', noun: 'Beam Ammo Expansion', counter: 'beamAmmoExpansions', revealWhen: HAS_BEAM_AMMO, ...fromDisc('beam-ammo') },
    { id: 'temple-keys', title: 'Dark temple keys', noun: 'dark temple key', counter: 'templeKeys', revealWhen: TEMPLE_KEYS_TOLD, ...fromDisc('temple-keys') },
    { id: 'sky-temple-keys', title: 'Sky Temple Keys', noun: 'Sky Temple Key', counter: 'skyTempleKeys', revealWhen: SKY_KEYS_TOLD, ...fromDisc('sky-temple-keys') },
    { id: LOG_BOOK_ID, title: 'Log book', noun: 'scan', counter: 'logBook', rows: 'left', ...fromDisc(LOG_BOOK_ID) },
    { id: 'rooms', title: 'Rooms', noun: 'room', counter: 'rooms', rows: 'left', ...fromDisc('rooms') },
];

export const catalogue: Catalogue = {
    items: prime2Items(),
    counters: [
        { id: 'energy', label: 'Energy', role: 'health', max: 'energyMax' },
        { id: 'energyMax', label: 'Energy capacity', amount: true },
        { id: 'missiles', label: 'Missiles', max: 'missilesMax', amount: true },
        { id: 'missilesMax', label: 'Missile capacity', amount: true },
        /* each a "?" until what fires it is found, as the item is */
        { id: 'darkAmmo', label: 'Dark Beam ammo', max: 'darkAmmoMax', amount: true, revealWhen: { has: 'dark-beam' } },
        { id: 'darkAmmoMax', label: 'Dark Beam ammo capacity', amount: true, revealWhen: { has: 'dark-beam' } },
        { id: 'lightAmmo', label: 'Light Beam ammo', max: 'lightAmmoMax', amount: true, revealWhen: { has: 'light-beam' } },
        { id: 'lightAmmoMax', label: 'Light Beam ammo capacity', amount: true, revealWhen: { has: 'light-beam' } },
        { id: 'powerBombs', label: 'Power Bombs', max: 'powerBombsMax', amount: true, revealWhen: HAS_POWER_BOMB },
        { id: 'powerBombsMax', label: 'Power Bomb capacity', amount: true, revealWhen: HAS_POWER_BOMB },
        { id: 'energyTanks', label: 'Energy Tanks', max: pickupsOf('energy-tanks') },
        { id: 'missileExpansions', label: 'Missile Expansions', max: pickupsOf('missiles') },
        { id: 'powerBombExpansions', label: 'Power Bomb Expansions', max: pickupsOf('power-bombs'), revealWhen: HAS_POWER_BOMB },
        { id: 'beamAmmoExpansions', label: 'Beam Ammo Expansions', max: pickupsOf('beam-ammo'), revealWhen: HAS_BEAM_AMMO },
        { id: 'templeKeys', label: 'Dark temple keys', max: pickupsOf('temple-keys'), revealWhen: TEMPLE_KEYS_TOLD },
        { id: 'skyTempleKeys', label: 'Sky Temple Keys', max: pickupsOf('sky-temple-keys'), revealWhen: SKY_KEYS_TOLD },
        { id: 'logBook', label: 'Log book', max: LOG_COUNT },
        { id: 'rooms', label: 'Rooms', max: LISTED_ROOMS },
    ],
    flagSets: [HINTS_SET, LOG_SET, ...PRIME2_WORLD_IDS.flatMap(id => [visitedSet(id), mappedSet(id), pickupSet(id)])],
    inventoryLayouts: prime2Layouts(),
    counterRow: [
        { kind: 'count', counter: 'missiles' },
        { kind: 'count', counter: 'darkAmmo', label: 'Dark ammo' },
        { kind: 'count', counter: 'lightAmmo', label: 'Light ammo' },
        { kind: 'count', counter: 'powerBombs' },
    ],
    missions,
    missionSections,
    walkthrough,
    collectibles,
    reference: [],
    itemGuide: [...itemGuide],
    actorNotes: { file: `notes/${CREATURES_ID}.json`, reference: creatureList(PRIME2_WORLDS.map(w => ({ id: w.id, name: w.name, revealWhen: anyArea(visitedSet(w.id), w.rooms) }))) },
    chips: [],
    pinRules: pictureRules(PICKUP_PICTURES),
    pinCategories: [
        { id: 'upgrades', label: 'Upgrades', shownByDefault: true, icon: 'powerup', doneWord: 'Collected' },
        { id: 'missiles', label: 'Missile Expansions', shownByDefault: true, icon: 'weapon', doneWord: 'Collected' },
        { id: 'energy-tanks', label: 'Energy Tanks', shownByDefault: true, icon: 'health', doneWord: 'Collected' },
        { id: 'power-bombs', label: 'Power Bomb Expansions', shownByDefault: true, icon: 'bonus', doneWord: 'Collected' },
        { id: 'beam-ammo', label: 'Beam Ammo Expansions', shownByDefault: true, icon: 'bonus', doneWord: 'Collected' },
        { id: 'keys', label: 'Keys', shownByDefault: true, icon: 'key', doneWord: 'Collected' },
        { id: 'locked-doors', label: "Doors and gates you can't open yet", shownByDefault: true, icon: 'door' },
        { id: 'doors', label: 'Doors and gates you can open', shownByDefault: false, icon: 'door' },
        { id: 'portals', label: 'Portals', shownByDefault: true, icon: 'exit' },
        { id: 'elevators', label: 'Elevators', shownByDefault: true, icon: 'exit' },
        { id: 'stations', label: 'Save, Map and Ammo Stations', shownByDefault: true, icon: 'start' },
    ],
};

/** Where Samus is, for the AI, then what the state holds. */
function describeState(state: GameState): string[] {
    if (state.locationId === PRIME2_MENUS_ID) return ['In the menus'];
    const world = PRIME2_WORLDS.find(w => w.id === state.locationId);
    guardNotNull(world, `${PRIME2_GAME_ID}: no world ${state.locationId}`);
    const c = state.counters;
    if (!c) return [`Loading ${world.name}`];
    return [
        `In ${world.name}`,
        `${c['energy']} of ${c['energyMax']} energy`,
        `${c['missiles']} of ${c['missilesMax']} missiles`,
        `${c['energyTanks']} of ${pickupsOf('energy-tanks')} Energy Tanks and ${c['missileExpansions']} of ${pickupsOf('missiles')} Missile Expansions found`,
    ];
}

export const prime2Pack: GamePack = {
    id: PRIME2_GAME_ID,
    title: 'Metroid Prime 2: Echoes',
    /* the first game's height for Samus, 2.7 units, taken as two metres in her suit */
    world: { unitsPerMeter: 1.35 },
    /* the cover's dusk: violet dark, the light's pale gold */
    theme: themeFromSeeds({ base: '#130f24', accent: '#e6b85c', page: ['#ddd3f0', '#8f7fbd'] }),
    catalogue,
    describeState,
};
