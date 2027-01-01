import { guard, themeFromSeeds, type Catalogue, type GamePack, type GameState } from '@mabelguide/sdk';
import { FOUND, foundCounters, shinesIn, blueCoinsIn, TO_TRADE } from './found.js';
import { nozzleMet, sinceIn, sinceYoshi } from './guide/conditions.js';
import { CREATURE_LIST, CREATURE_NOTES } from './guide/creature-notes.js';
import { manual, reference } from './guide/manual.js';
import { missions, missionSections } from './guide/missions.js';
import { walkthrough } from './guide/walkthrough.js';
import { ICON, LOGO, plateOf, YOSHI_ITEM } from './icons.js';
import { EPISODE_COUNTER, FLAG_SET } from './flags.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { SUNSHINE_GAME_ID, SUNSHINE_MENUS_ID } from './source.js';
import { AREA, episodesOf, PLACES } from './stages.js';
import { episodeWords } from './words.js';

const SHINES_IN_ALL = 120;
const BLUE_COINS_IN_ALL = 240;

export const catalogue: Catalogue = {
    items: [
        /* had from the start: faded while another is on, never a question mark */
        { id: ICON.squirt, label: 'Squirt Nozzle', icon: ICON.squirt, revealWhen: sinceIn(AREA.plaza) },
        { id: ICON.hover, label: 'Hover Nozzle', icon: ICON.hover, revealWhen: sinceIn(AREA.plaza) },
        { id: ICON.rocket, label: 'Rocket Nozzle', icon: ICON.rocket, revealWhen: nozzleMet('rocket') },
        { id: ICON.turbo, label: 'Turbo Nozzle', icon: ICON.turbo, revealWhen: nozzleMet('turbo') },
        { id: YOSHI_ITEM, label: 'Yoshi', short: 'Yoshi', revealWhen: sinceYoshi },
    ],
    counters: [
        { id: 'health', label: 'Health', role: 'health', max: 'healthMax' },
        { id: 'healthMax', label: 'Full health', amount: true },
        { id: 'water', label: 'Water', max: 'waterMax', format: 'percent' },
        { id: 'waterMax', label: 'Full tank', amount: true },
        { id: 'lives', label: 'Lives', icon: ICON.mario, amount: true },
        { id: 'coins', label: 'Coins', icon: ICON.coin, amount: true },
        { id: 'redCoins', label: 'Red Coins', icon: ICON.redCoin, amount: true },
        { id: 'shines', label: 'Shine Sprites', icon: ICON.shine, max: SHINES_IN_ALL, amount: true },
        { id: 'blueCoins', label: 'Blue Coins', icon: ICON.blueCoin, max: BLUE_COINS_IN_ALL, amount: true },
        { id: EPISODE_COUNTER, label: 'Episode' },
        ...foundCounters,
    ],
    flagSets: [FLAG_SET],
    inventoryLayouts: [
        { kind: 'slotGrid', id: 'worn', title: 'With Mario now', columns: 5, slots: [ICON.squirt, ICON.hover, ICON.rocket, ICON.turbo, YOSHI_ITEM], count: false },
        { kind: 'counters', id: 'tank', title: 'In the tank', counters: ['water'], hideMissing: true },
        { kind: 'counters', id: 'found', title: 'Found', counters: ['shines', 'blueCoins', TO_TRADE], hideMissing: true },
        { kind: 'counters', id: 'shines-by-place', title: 'Shine Sprites by place', counters: FOUND.map(f => shinesIn(f.id)), hideMissing: true },
        { kind: 'counters', id: 'blue-coins-by-place', title: 'Blue Coins by place', counters: FOUND.map(f => blueCoinsIn(f.id)), hideMissing: true },
    ],
    counterRow: [
        { kind: 'count', counter: 'lives' },
        { kind: 'count', counter: 'coins' },
        { kind: 'count', counter: 'redCoins' },
    ],
    missions: [...missions],
    missionSections,
    collectibles: [],
    reference,
    manual,
    walkthrough,
    actorNotes: { file: `notes/${CREATURE_NOTES}.json`, reference: CREATURE_LIST },
    chips: [],
    /* the game's own picture of each, on a pale plate that shows on dark water */
    pinRules: [
        { id: 'shine-pin', match: { label: 'Shine Sprite' }, icon: plateOf(ICON.shine) },
        { id: 'blue-coin-pin', match: { label: 'Blue Coin' }, icon: plateOf(ICON.blueCoin) },
        { id: 'red-coin-pin', match: { label: 'Red Coin' }, icon: plateOf(ICON.redCoin) },
        { id: 'hover-pin', match: { label: 'Hover Nozzle' }, icon: plateOf(ICON.hover) },
        { id: 'rocket-pin', match: { label: 'Rocket Nozzle' }, icon: plateOf(ICON.rocket) },
        { id: 'turbo-pin', match: { label: 'Turbo Nozzle' }, icon: plateOf(ICON.turbo) },
    ],
    pinCategories: [
        { id: PIN_CATEGORIES.shines, label: 'Shine Sprites', shownByDefault: true, icon: 'powerup', doneWord: 'Collected' },
        { id: PIN_CATEGORIES.blue, label: 'Blue Coins', shownByDefault: true, icon: 'bonus', doneWord: 'Collected' },
        { id: PIN_CATEGORIES.red, label: 'Red Coins', shownByDefault: true, icon: 'item' },
        { id: PIN_CATEGORIES.ways, label: 'Ways in and out', shownByDefault: true, icon: 'exit' },
        { id: PIN_CATEGORIES.nozzles, label: 'Nozzle boxes', shownByDefault: true, icon: 'weapon', doneWord: 'Unlocked', stillAPlace: true },
        { id: PIN_CATEGORIES.eggs, label: 'Yoshi eggs', shownByDefault: true, icon: 'npc' },
    ],
};

function describeState(state: GameState): string[] {
    if (state.locationId === SUNSHINE_MENUS_ID) return ['In the menus'];
    const place = PLACES.find(p => p.id === state.locationId);
    guard(place !== undefined, () => `super-mario-sunshine: no place ${state.locationId}`);
    const c = state.counters;
    if (!c) return [`Loading ${place.name}`];
    const scene = c[EPISODE_COUNTER];
    const episodes = scene === undefined ? undefined : episodesOf(place, scene);
    return [
        `In ${place.name}${episodes ? `, ${episodeWords(episodes).toLowerCase()}` : ''}`,
        `${c['health']} of ${c['healthMax']} health`,
        `${c['shines']} Shine Sprites, ${c['blueCoins']} blue coins and ${c['lives']} lives`,
    ];
}

export const sunshinePack: GamePack = {
    id: SUNSHINE_GAME_ID,
    title: 'Super Mario Sunshine',
    /* Mario is about 160 of the game's units tall, taken as a metre and a half */
    world: { unitsPerMeter: 107 },
    theme: { ...themeFromSeeds({ base: '#062a30', accent: '#ffb020', page: ['#c9f4ee', '#36b5b0'] }), logo: LOGO, tabTitles: { reference: 'Manual' } },
    catalogue,
    describeState,
};
