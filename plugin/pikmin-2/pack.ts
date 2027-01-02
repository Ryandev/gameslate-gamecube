import { guard, themeFromSeeds, type Catalogue, type Condition, type GamePack, type GameState } from '@mabelguide/sdk';
import { creaturesNear, dayLine, dayQuestions } from '../pikmin/guide/both-games.js';
import { BEST_SET, bestResults } from './best.js';
import { berryCounter, caveCounter, caveFlag, COLOUR_NAMES, DAY_COUNTER, DEBT_COUNTER, fieldCounter, GROWTH, grownCounter, groundCounter, hasBeen, hasMet, insideCounter, LEVEL_COUNTER, PARTNER_COUNTER, PINK_COUNTER, POD_COUNTER, POKOS_COUNTER, SHOWN_ORDER, sprayCounter, sprayFlag, SPRAYS, TREASURES_COUNTER, type Spray } from './flags.js';
import { CAVE_SET } from './cave-treasures.js';
import { LEVEL_SET, levelIs, LEVELS } from './challenge.js';
import { BERRY_ICON, LOGO, onionIcon, SHIP_ICON } from './icons.js';
import { kitGuide, kitItems, kitLayout, treasureIcon } from './kit.js';
import { CHALLENGE_SECTION, pinkFlowers } from './guide/challenge-rows.js';
import { CREATURE_NOTES, CREATURES } from './guide/creature-notes.js';
import { manual, reference } from './guide/manual.js';
import { missions, missionSections } from './guide/missions.js';
import { caveTreasuresLeft } from './guide/cave-treasures-left.js';
import { THINGS } from './guide/things.js';
import { treasuresLeft } from './guide/treasures-left.js';
import { walkthrough } from './guide/walkthrough.js';
import { NOT_MET } from './foes.js';
import { BERRY_PLANT, PIN_CATEGORIES } from './pin-categories.js';
import { PIKMIN2_GAME_ID } from './read.js';
import { DEBT, PIKMIN2_MENUS_ID } from './source.js';
import { AREAS, ONION_COLOURS, type Colour } from './stages.js';
import { GROUND_TREASURES, TREASURE_COUNT } from './treasures.js';

type Counter = Catalogue['counters'][number];

const GROWN = { leaf: 'leaves', bud: 'buds', flower: 'flowers' } as const;
const SPRAY_NAMES: Readonly<Record<Spray, string>> = { spicy: 'Ultra-spicy spray', bitter: 'Ultra-bitter spray' };
/* the ship makes a spray of so many berries */
const BERRIES = 10;

/* out in an area, not in the menus nor down a cave */
const OUTSIDE: Condition = { any: AREAS.map(a => ({ at: a.id })) };
const DOWN_A_CAVE: Condition = { any: AREAS.flatMap(a => a.caves.map(c => ({ at: c.id }))) };

const counted = (id: string, label: string, revealWhen: Condition): Counter => ({ id, label, amount: true, revealWhen });
/* purple and white Pikmin have no Onion: they live in the ship */
const homeOf = (c: Colour): string => (ONION_COLOURS.includes(c) ? 'in the Onion' : 'in the ship');

const pikminCounters: readonly Counter[] = SHOWN_ORDER.flatMap(c => [
    counted(fieldCounter(c), `${COLOUR_NAMES[c]} outside`, hasMet(c)),
    counted(insideCounter(c), `${COLOUR_NAMES[c]} ${homeOf(c)}`, hasMet(c)),
    ...GROWTH.map(g => counted(grownCounter(c, g), `${COLOUR_NAMES[c]} ${GROWN[g]}`, hasMet(c))),
]);

const sprayCounters: readonly Counter[] = SPRAYS.flatMap(s => {
    const made = { flag: sprayFlag(s) };
    return [counted(sprayCounter(s), SPRAY_NAMES[s], made), { ...counted(berryCounter(s), `Berries for ${s === 'spicy' ? 'spicy' : 'bitter'} spray`, made), max: BERRIES }];
});

/* a cave has no name until he has been down it, as in the game */
const areaCounters: readonly Counter[] = AREAS.flatMap(a => [
    { ...counted(groundCounter(a.id), 'Above ground', hasBeen(a.id)), max: a.ground },
    ...a.caves.map(c => ({ ...counted(caveCounter(c.id), c.name, { flag: caveFlag(c.id) }), max: c.treasures })),
]);

/** Questions of the game's own for the chat; none in the menus. */
const ASK = dayQuestions('Pikmin 2', OUTSIDE);
const CHIPS: Catalogue['chips'] = [
    ASK.whatNow,
    ASK.whomToBring,
    { id: 'this-floor', label: 'How do I get through this sublevel?', prompt: 'In Pikmin 2 I am down {location}, on sublevel {counter:sublevel}. How do I get through it without losing Pikmin? Please don’t tell me what waits further down.', when: DOWN_A_CAVE },
    ASK.beatIt,
    ASK.grow,
];

export const catalogue: Catalogue = {
    items: [...kitItems],
    itemGuide: [...kitGuide],
    counters: [
        { id: 'health', label: 'Health', role: 'health', max: 'healthMax', format: 'percent' },
        { id: 'healthMax', label: 'Full health', amount: true },
        { id: PARTNER_COUNTER, label: 'The other captain’s health', max: 'healthMax', format: 'percent', amount: true },
        { id: DAY_COUNTER, label: 'Day', amount: true },
        { id: 'dayLeft', label: 'Left of today', format: 'playtime', amount: true },
        { id: LEVEL_COUNTER, label: 'Sublevel', amount: true },
        { id: POD_COUNTER, label: 'Treasures from this trip', amount: true },
        { id: POKOS_COUNTER, label: 'Pokos', amount: true },
        { id: DEBT_COUNTER, label: 'Debt still to pay', max: DEBT, amount: true },
        { id: TREASURES_COUNTER, label: 'Treasures', max: TREASURE_COUNT, amount: true },
        ...pikminCounters,
        counted(fieldCounter('bulbmin'), 'Bulbmin with you', { counter: fieldCounter('bulbmin'), gte: 1 }),
        ...sprayCounters,
        ...areaCounters,
        { ...counted(PINK_COUNTER, 'Pink flowers', levelIs(0, 'open')), max: LEVELS.length },
    ],
    flagSets: [BEST_SET, LEVEL_SET, CAVE_SET],
    inventoryLayouts: [
        { kind: 'counters', id: 'today', title: 'Today', counters: ['dayLeft', POD_COUNTER, PARTNER_COUNTER], hideMissing: true },
        { kind: 'counters', id: 'ship', title: 'The ship', counters: [POKOS_COUNTER, DEBT_COUNTER, TREASURES_COUNTER], hideMissing: true },
        { kind: 'counters', id: 'field', title: 'Outside', counters: [...SHOWN_ORDER, 'bulbmin' as const].map(fieldCounter), hideMissing: true },
        { kind: 'counters', id: 'inside', title: 'In the Onions and the ship', counters: SHOWN_ORDER.map(insideCounter), hideMissing: true },
        ...SHOWN_ORDER.map(c => ({ kind: 'counters' as const, id: `${c}-grown`, title: `${COLOUR_NAMES[c]}, ${homeOf(c)}`, counters: GROWTH.map(g => grownCounter(c, g)), hideMissing: true })),
        { kind: 'counters', id: 'sprays', title: 'Sprays', counters: SPRAYS.flatMap(s => [sprayCounter(s), berryCounter(s)]), hideMissing: true },
        kitLayout,
        ...AREAS.map(a => ({ kind: 'counters' as const, id: `${a.id}-treasures`, title: `Treasures: ${a.name}`, counters: [groundCounter(a.id), ...a.caves.map(c => caveCounter(c.id))], hideMissing: true, revealWhen: hasBeen(a.id) })),
        { kind: 'counters', id: 'challenge', title: CHALLENGE_SECTION, counters: [PINK_COUNTER], hideMissing: true, revealWhen: levelIs(0, 'open') },
    ],
    missions: [...missions],
    missionSections,
    walkthrough,
    collectibles: [...treasuresLeft, ...caveTreasuresLeft, pinkFlowers],
    actorNotes: { file: `notes/${CREATURE_NOTES}.json`, reference: CREATURES },
    reference,
    manual,
    chips: CHIPS,
    roomThings: [...THINGS],
    /* a treasure the ship has shows itself; until then it is one he hasn't seen, and has the plain sign */
    pinRules: [
        ...GROUND_TREASURES.map(t => ({ id: `${t.id}-pin`, match: { ids: [t.id] }, icon: treasureIcon(t) })),
        ...ONION_COLOURS.map(c => ({ id: `${c}-onion-pin`, match: { ids: [`${c}-onion`, `${c}-onion-waiting`] }, icon: onionIcon(c) })),
        { id: 'ship-pin', match: { ids: ['ship'] }, icon: SHIP_ICON },
        { id: 'berries-pin', match: { label: BERRY_PLANT }, icon: BERRY_ICON },
    ],
    pinCategories: [
        { id: PIN_CATEGORIES.treasures, label: 'Treasures', shownByDefault: true, icon: 'item', doneWord: 'Collected' },
        { id: PIN_CATEGORIES.caves, label: 'Caves', shownByDefault: true, icon: 'exit' },
        { id: PIN_CATEGORIES.onions, label: 'Ship and Onions', shownByDefault: true, icon: 'start' },
        { id: PIN_CATEGORIES.works, label: 'Gates, bridges and weights', shownByDefault: true, icon: 'door' },
        { id: PIN_CATEGORIES.bosses, label: 'Bosses', shownByDefault: true, icon: 'enemy', doneWord: 'Beaten' },
        { id: PIN_CATEGORIES.berries, label: 'Plants with berries', shownByDefault: true, icon: 'bonus' },
    ],
};

function placeName(id: string): string {
    const name = AREAS.flatMap(a => [a, ...a.caves]).find(p => p.id === id)?.name;
    guard(name !== undefined, () => `pikmin-2: no place ${id}`);
    return name;
}

function describeState(state: GameState): string[] {
    if (state.locationId === PIKMIN2_MENUS_ID) return ['In the menus'];
    const place = placeName(state.locationId);
    const c = state.counters;
    if (!c) return [`Loading ${place}`];
    const level = c[LEVEL_COUNTER];
    return [
        `In ${place}${level === undefined ? '' : `, sublevel ${level}`}`,
        ...(c[DAY_COUNTER] === undefined ? [] : [`Day ${c[DAY_COUNTER]}; treasures: ${c[TREASURES_COUNTER]} of ${TREASURE_COUNT}, Pokos: ${c[POKOS_COUNTER]}`]),
        ...SHOWN_ORDER.flatMap(colour => {
            const [out, inside] = [c[fieldCounter(colour)], c[insideCounter(colour)]];
            return out === undefined ? [] : [`${COLOUR_NAMES[colour]} Pikmin: ${out} outside, ${inside} ${homeOf(colour)}`];
        }),
        ...creaturesNear(state, NOT_MET),
    ];
}

export const pikmin2Pack: GamePack = {
    id: PIKMIN2_GAME_ID,
    title: 'Pikmin 2',
    /* the captains are as tall as in the first game, so its measure holds: 14 units a metre of theirs */
    world: { unitsPerMeter: 14 },
    theme: { ...themeFromSeeds({ base: '#16283a', accent: '#f0a03c', page: ['#dcecf5', '#7fae6a'] }), logo: LOGO },
    catalogue,
    describeState,
    ui: {
        timelines: bestResults,
        statusStrip: ({ counters: c = {} }) => dayLine(c[DAY_COUNTER], `Day ${c[DAY_COUNTER]}${c[LEVEL_COUNTER] === undefined ? '' : `, sublevel ${c[LEVEL_COUNTER]}`}`),
    },
};
