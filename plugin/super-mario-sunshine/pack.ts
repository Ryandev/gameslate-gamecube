import { guard, themeFromSeeds, type Catalogue, type Condition, type GamePack, type GameState, type StatusStripView } from '@mabelguide/sdk';
import { FOUND, foundCounters, shinesIn, blueCoinsIn, TO_TRADE } from './found.js';
import { checklists } from './guide/checklists.js';
import { nozzleMet, sinceIn, sinceYoshi } from './guide/conditions.js';
import { CREATURE_LIST, CREATURE_NOTES } from './guide/creature-notes.js';
import { itemGuide } from './guide/item-guide.js';
import { manual, reference } from './guide/manual.js';
import { askedCounters, missions, missionSections } from './guide/missions.js';
import { THINGS } from './guide/things.js';
import { walkthrough } from './guide/walkthrough.js';
import { ICON, LOGO, plateOf, YOSHI_ITEM } from './icons.js';
import { EPISODE_COUNTER, FLAG_SET } from './flags.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { bestResults } from './results.js';
import { SUNSHINE_GAME_ID } from './source.js';
import { AREA, episodesOf, PLACES, SUNSHINE_MENUS_ID, type Place } from './stages.js';
import { episodeWords } from './words.js';

const SHINES_IN_ALL = 120;
const BLUE_COINS_IN_ALL = 240;

const PLAYING: Condition = { not: { at: SUNSHINE_MENUS_ID } };
/**
 * Questions of the game's own for the chat; none in the menus. The app shows four at most, its own "Next step here" last:
 * the one with a time of its own comes first, and only three always hold.
 */
const CHIPS: Catalogue['chips'] = [
    { id: 'trade', label: 'Are my blue coins worth a trip?', prompt: 'In Super Mario Sunshine I have {counter:blueCoinsToTrade} blue coins to trade. What do I get for them, where, and what else can I do on the way?', when: { counter: TO_TRADE, gte: 10 } },
    { id: 'blue-coins-here', label: 'Where do I look for blue coins here?', prompt: 'In Super Mario Sunshine I am in {location}. What kinds of place hide blue coins here, and which of those haven’t I found? Please name one at a time.', when: PLAYING },
    { id: 'beat-it', label: 'How do I beat what is near me?', prompt: 'In Super Mario Sunshine I am in {location}. How do I beat the enemies near me with the nozzle I have?', when: PLAYING },
    { id: 'hundred', label: 'Where do 100 coins come easiest?', prompt: 'In Super Mario Sunshine I am in {location} and have {counter:coins} coins. Where do I find enough here for the Shine Sprite for 100 coins?', when: PLAYING },
];

export const catalogue: Catalogue = {
    items: [
        /* had from the start: faded while another is on, never a question mark */
        { id: ICON.squirt, label: 'Squirt Nozzle', icon: ICON.squirt, revealWhen: sinceIn(AREA.plaza) },
        { id: ICON.hover, label: 'Hover Nozzle', icon: ICON.hover, revealWhen: sinceIn(AREA.plaza) },
        { id: ICON.rocket, label: 'Rocket Nozzle', icon: ICON.rocket, revealWhen: nozzleMet('rocket') },
        { id: ICON.turbo, label: 'Turbo Nozzle', icon: ICON.turbo, revealWhen: nozzleMet('turbo') },
        { id: YOSHI_ITEM, label: 'Yoshi', icon: YOSHI_ITEM, revealWhen: sinceYoshi },
    ],
    counters: [
        { id: 'health', label: 'Health', role: 'health', max: 'healthMax' },
        { id: 'healthMax', label: 'Full health', amount: true },
        { id: 'water', label: 'Water', max: 'waterMax', format: 'percent', amount: true },
        { id: 'waterMax', label: 'Full tank', amount: true },
        { id: 'juice', label: 'Yoshi’s juice', max: 'juiceMax', format: 'percent', amount: true, revealWhen: sinceYoshi },
        { id: 'juiceMax', label: 'Full of juice', amount: true, revealWhen: sinceYoshi },
        { id: 'lives', label: 'Lives', icon: ICON.mario, amount: true },
        { id: 'coins', label: 'Coins', icon: ICON.coin, amount: true },
        { id: 'redCoins', label: 'Red Coins', icon: ICON.redCoin, amount: true },
        { id: 'shines', label: 'Shine Sprites', icon: ICON.shine, max: SHINES_IN_ALL, amount: true },
        { id: 'blueCoins', label: 'Blue Coins', icon: ICON.blueCoin, max: BLUE_COINS_IN_ALL, amount: true },
        { id: EPISODE_COUNTER, label: 'Episode' },
        ...foundCounters,
        ...askedCounters,
    ],
    flagSets: [FLAG_SET],
    inventoryLayouts: [
        { kind: 'slotGrid', id: 'worn', title: 'With Mario now', columns: 5, slots: [ICON.squirt, ICON.hover, ICON.rocket, ICON.turbo, YOSHI_ITEM], count: false },
        { kind: 'counters', id: 'tank', title: 'In the tank', counters: ['water', 'juice'], hideMissing: true },
        { kind: 'counters', id: 'found', title: 'Found', counters: ['shines', 'blueCoins', TO_TRADE], hideMissing: true },
        { kind: 'counters', id: 'this-visit', title: 'Coins of this visit', counters: askedCounters.map(c => c.id), hideMissing: true },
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
    collectibles: [...checklists],
    itemGuide: [...itemGuide],
    reference,
    manual,
    walkthrough,
    actorNotes: { file: `notes/${CREATURE_NOTES}.json`, reference: CREATURE_LIST },
    chips: CHIPS,
    roomThings: [...THINGS],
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
        { id: PIN_CATEGORIES.floors, label: 'Manholes and stairs', shownByDefault: true, icon: 'exit' },
        { id: PIN_CATEGORIES.nozzles, label: 'Nozzle boxes', shownByDefault: true, icon: 'weapon', doneWord: 'Unlocked', stillAPlace: true },
        { id: PIN_CATEGORIES.eggs, label: 'Yoshi eggs', shownByDefault: true, icon: 'start' },
        { id: PIN_CATEGORIES.people, label: 'People', shownByDefault: true, icon: 'npc' },
    ],
};

/** The creatures the Map shows, each kind once. */
function creaturesNear({ enemies = [] }: GameState): string[] {
    const many = new Map<string, number>();
    for (const { label } of enemies) many.set(label, (many.get(label) ?? 0) + 1);
    return many.size === 0 ? [] : [`Enemies in this place: ${[...many].map(([name, n]) => (n === 1 ? name : `${name} (${n})`)).join(', ')}`];
}

/** What he has on, and what is in the tank, or in Yoshi. */
function wornLine({ inventory = [], counters: c = {} }: GameState): string {
    const gauge = (words: string, now: number | undefined, most: number | undefined) => (now === undefined || !most ? '' : `; ${words} ${Math.round((100 * now) / most)}% full`);
    const names = inventory.flatMap(id => catalogue.items.filter(i => i.id === id).map(i => i.label));
    return names.length === 0 ? 'Without FLUDD' : `With him: ${names.join(' and ')}${gauge('the tank is', c['water'], c['waterMax'])}${gauge('his juice is', c['juice'], c['juiceMax'])}`;
}

/** What is found of the area he is in. */
function foundHere(area: number, c: Readonly<Record<string, number>>): string[] {
    const here = FOUND.find(f => f.area === (area === AREA.airstrip ? AREA.plaza : area));
    const [shines, blue] = here ? [c[shinesIn(here.id)], c[blueCoinsIn(here.id)]] : [];
    return here && shines !== undefined && blue !== undefined ? [`Found in ${here.name}: ${shines} of ${here.shines.length} Shine Sprites, ${blue} of ${here.blueCoins} blue coins`] : [];
}

const placeOf = ({ locationId }: GameState): Place => {
    const place = PLACES.find(p => p.id === locationId);
    guard(place !== undefined, () => `super-mario-sunshine: no place ${locationId}`);
    return place;
};
/** The episode, or those that share the scene he is in, where a place has them. */
function episodeOf(state: GameState): string | undefined {
    const scene = state.counters?.[EPISODE_COUNTER];
    const episodes = scene === undefined ? undefined : episodesOf(placeOf(state), scene);
    return episodes && episodeWords(episodes);
}

/** The line at the top of Inventory, in a course. */
function statusStrip(state: GameState): StatusStripView | null {
    const episode = state.locationId === SUNSHINE_MENUS_ID ? undefined : episodeOf(state);
    return episode === undefined ? null : { label: episode };
}

function describeState(state: GameState): string[] {
    if (state.locationId === SUNSHINE_MENUS_ID) return ['In the menus'];
    const place = placeOf(state);
    const c = state.counters;
    if (!c) return [`Loading ${place.name}`];
    const episode = episodeOf(state);
    return [
        `In ${place.name}${episode === undefined ? '' : `, ${episode.toLowerCase()}`}`,
        `${c['health']} of ${c['healthMax']} health`,
        `${c['shines']} Shine Sprites, ${c['blueCoins']} blue coins and ${c['lives']} lives; ${c['coins']} coins and ${c['redCoins']} red coins here`,
        wornLine(state),
        ...foundHere(place.area, c),
        ...creaturesNear(state),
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
    ui: { statusStrip, timelines: bestResults },
};
