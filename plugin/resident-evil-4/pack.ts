import { guard, themeFromSeeds, type Catalogue, type GamePack, type GameState, type StatusStripView } from '@mabelguide/sdk';
import { chips } from './guide/chips.js';
import { ENEMIES, ENEMY_NOTES } from './guide/enemies.js';
import { missions } from './guide/missions.js';
import { manual, reference } from './guide/reference.js';
import { collectibles, treasureGuide } from './guide/treasures.js';
import { chapterName, walkthrough } from './guide/walkthrough.js';
import { keyGuide, weaponGuide } from './guide/weapons.js';
import { heldCounters, inventoryLayouts, items } from './inventory.js';
import { roomId, ROOMS } from './rooms.js';
import { RE4_FLAG_SETS, RE4_GAME_ID, RE4_MENUS_ID } from './source.js';

export const catalogue: Catalogue = {
    items,
    counters: [
        { id: 'health', label: 'Health', role: 'health', max: 'healthMax' },
        { id: 'healthMax', label: 'Full health', amount: true },
        { id: 'pesetas', label: 'Pesetas', amount: true },
        { id: 'chaptersDone', label: 'Chapters done' },
        ...heldCounters,
    ],
    flagSets: [...RE4_FLAG_SETS],
    inventoryLayouts,
    counterRow: [
        { kind: 'count', counter: 'pesetas' },
        { kind: 'count', counter: 'handgunAmmo' },
    ],
    missions,
    missionSections: [],
    collectibles,
    reference,
    manual,
    actorNotes: { file: `notes/${ENEMY_NOTES}.json`, reference: ENEMIES },
    itemGuide: [...weaponGuide(), ...keyGuide(), ...treasureGuide()],
    walkthrough,
    chips,
    pinRules: [],
    pinCategories: [
        { id: 'ways', label: 'Ways out', shownByDefault: true, icon: 'exit' },
        { id: 'typewriters', label: 'Typewriters', shownByDefault: true, icon: 'start' },
        { id: 'bosses', label: 'Bosses', shownByDefault: true, icon: 'enemy', doneWord: 'Beaten' },
        { id: 'merchant', label: 'Merchant', shownByDefault: true, icon: 'npc' },
        { id: 'ladders', label: 'Ladders', shownByDefault: true, icon: 'switch' },
        { id: 'keys', label: 'Keys and weapons', shownByDefault: true, icon: 'key', doneWord: 'Collected' },
        { id: 'treasure', label: 'Treasure', shownByDefault: true, icon: 'bonus', doneWord: 'Collected' },
        { id: 'medallions', label: 'Blue medallions', shownByDefault: true, icon: 'bonus', doneWord: 'Found' },
        { id: 'supplies', label: 'Ammunition and healing', shownByDefault: false, icon: 'health', doneWord: 'Collected' },
        { id: 'files', label: 'Files', shownByDefault: false, icon: 'item', doneWord: 'Collected' },
    ],
};

function describeState(state: GameState): string[] {
    if (state.locationId === RE4_MENUS_ID) return ['In the menus'];
    const room = ROOMS.find(r => roomId(r.no) === state.locationId);
    guard(room !== undefined, `resident-evil-4: no room ${state.locationId}`);
    const c = state.counters;
    if (!c) return [`Loading ${room.name}`];
    const near = [...new Set((state.enemies ?? []).map(e => e.label))];
    return [`In ${room.name}`, `${c['health']} of ${c['healthMax']} health`, `${c['pesetas']} pesetas`, ...(near.length > 0 ? [`Enemies here: ${near.join(', ')}`] : [])];
}

/** The line at the top of Inventory: the chapter, by its number alone. */
function statusStrip({ counters }: GameState): StatusStripView | null {
    const done = counters?.['chaptersDone'];
    return done === undefined ? null : { label: chapterName(done) };
}

export const re4Pack: GamePack = {
    id: RE4_GAME_ID,
    title: 'Resident Evil 4',
    /* the map's units are hundredths of a metre (units.ts) */
    world: { unitsPerMeter: 100 },
    theme: themeFromSeeds({ base: '#1b1714', accent: '#d8a35c', page: ['#e2d6c4', '#a5917a'] }),
    catalogue,
    describeState,
    ui: { statusStrip },
};
