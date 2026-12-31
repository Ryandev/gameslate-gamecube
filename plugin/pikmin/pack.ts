import { guard, themeFromSeeds, type Catalogue, type GamePack, type GameState } from '@mabelguide/sdk';
import { COLOUR_NAMES, DAY_COUNTER, GROWTH, NEEDED_COUNTER, PARTS_COUNTER, grownCounter, hasOnion, inFieldCounter, inOnionCounter, SHOWN_ORDER } from './flags.js';
import { PART_COUNT } from './addresses.js';
import { manual, reference } from './guide/manual.js';
import { CREATURE_NOTES } from './guide/creature-notes.js';
import { partsList } from './guide/parts-list.js';
import { missions, missionSections } from './guide/missions.js';
import { walkthrough } from './guide/walkthrough.js';
import { PARTS } from './parts.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { PIKMIN_GAME_ID, PIKMIN_MENUS_ID } from './source.js';
import { AREAS, type Colour } from './stages.js';

const LAST_DAY = 30;
const NEEDED_PARTS = PARTS.filter(p => !p.optional).length;
const GROWN = { leaf: 'leaves', bud: 'buds', flower: 'flowers' } as const;

const counted = (id: string, label: string, colour: Colour): Catalogue['counters'][number] => ({ id, label, amount: true, revealWhen: hasOnion(colour) });

export const catalogue: Catalogue = {
    items: [],
    counters: [
        { id: 'health', label: 'Health', role: 'health', max: 'healthMax', format: 'percent' },
        { id: 'healthMax', label: 'Full health', amount: true },
        { id: DAY_COUNTER, label: 'Day', max: LAST_DAY, amount: true },
        { id: 'dayLeft', label: 'Left of today', format: 'playtime', amount: true },
        { id: NEEDED_COUNTER, label: 'Parts it can’t fly without', max: NEEDED_PARTS, amount: true },
        { id: PARTS_COUNTER, label: 'All ship parts', max: PART_COUNT, amount: true },
        ...SHOWN_ORDER.flatMap(c => [
            counted(inFieldCounter(c), `${COLOUR_NAMES[c]} outside`, c),
            counted(inOnionCounter(c), `${COLOUR_NAMES[c]} in the Onion`, c),
            ...GROWTH.map(g => counted(grownCounter(c, g), `${COLOUR_NAMES[c]} ${GROWN[g]}`, c)),
        ]),
    ],
    flagSets: [],
    inventoryLayouts: [
        { kind: 'counters', id: 'today', title: 'Today', counters: [DAY_COUNTER, 'dayLeft', NEEDED_COUNTER, PARTS_COUNTER], hideMissing: true },
        { kind: 'counters', id: 'field', title: 'Outside', counters: SHOWN_ORDER.map(inFieldCounter), hideMissing: true },
        { kind: 'counters', id: 'onions', title: 'In the Onions', counters: SHOWN_ORDER.map(inOnionCounter), hideMissing: true },
        ...SHOWN_ORDER.map(c => ({ kind: 'counters' as const, id: `${c}-onion`, title: `${COLOUR_NAMES[c]} Onion`, counters: GROWTH.map(g => grownCounter(c, g)), hideMissing: true })),
    ],
    missions: [...missions],
    missionSections,
    walkthrough,
    collectibles: [partsList],
    /* how to beat each, on its card on the Map */
    actorNotes: { file: `notes/${CREATURE_NOTES}.json` },
    reference,
    manual,
    chips: [],
    pinRules: [],
    pinCategories: [
        { id: PIN_CATEGORIES.parts, label: 'Ship parts', shownByDefault: true, icon: 'item', doneWord: 'Collected' },
        { id: PIN_CATEGORIES.onions, label: 'Ship and Onions', shownByDefault: true, icon: 'start' },
        { id: PIN_CATEGORIES.works, label: 'Walls, boxes and bridges', shownByDefault: true, icon: 'door' },
        { id: PIN_CATEGORIES.bosses, label: 'Bosses', shownByDefault: true, icon: 'enemy', doneWord: 'Beaten' },
        { id: PIN_CATEGORIES.bombs, label: 'Bomb rocks', shownByDefault: true, icon: 'ammo' },
    ],
};

function describeState(state: GameState): string[] {
    if (state.locationId === PIKMIN_MENUS_ID) return ['In the menus'];
    const area = AREAS.find(a => a.id === state.locationId);
    guard(area !== undefined, () => `pikmin: no area ${state.locationId}`);
    const c = state.counters;
    if (!c) return [`Loading ${area.name}`];
    return [
        `In ${area.name}`,
        ...(c[DAY_COUNTER] === undefined ? [] : [`Day ${c[DAY_COUNTER]} of ${LAST_DAY}, with ${c[PARTS_COUNTER]} of ${PART_COUNT} ship parts`]),
        ...SHOWN_ORDER.flatMap(colour => {
            const out = c[inFieldCounter(colour)];
            const inside = c[inOnionCounter(colour)];
            return out === undefined ? [] : [`${COLOUR_NAMES[colour]} Pikmin: ${out} outside${inside === undefined ? '' : `, ${inside} in the Onion`}`];
        }),
    ];
}

export const pikminPack: GamePack = {
    id: PIKMIN_GAME_ID,
    title: 'Pikmin',
    /* the captain is 21 of the game's units tall: taken as a metre and a half, for the distances are his to walk */
    world: { unitsPerMeter: 14 },
    theme: themeFromSeeds({ base: '#17301a', accent: '#f2b33d', page: ['#e4f2cf', '#86b563'] }),
    catalogue,
    describeState,
};
