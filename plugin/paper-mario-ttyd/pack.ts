import { guard, themeFromSeeds, type Catalogue, type CatalogueItem, type CollectibleSet, type GamePack, type GameState, type StatusStripView } from '@mabelguide/sdk';
import { COOKED, FLAG_SET, flagSet, JOB_WORK, SHINE_SPRITE_FLAGS, STAR_PIECE_FLAGS } from './flags.js';
import { FOES } from './guide/foes.js';
import { ITEM_GUIDE } from './guide/item-guide.js';
import { PIN_RULES } from './guide/map-pictures.js';
import { chips } from './guide/chips.js';
import { MANUAL, REFERENCE } from './guide/reference.js';
import { ROOM_THINGS } from './guide/room-things.js';
import { LOGO } from './guide/screen.js';
import { past, STORY } from './guide/story.js';
import { STORY_PARTS } from './guide/story-steps.js';
import { skippedFights } from './guide/skipped.js';
import { COUNTED_JOBS, JOB, jobCountId, TROUBLES_SECTION, troubleMissions } from './guide/troubles.js';
import { walkthrough } from './guide/walkthrough.js';
import { BADGES, BOOTS, costOf, countId, CRYSTAL_STARS, HAMMERS, ITEMS, KEY_ITEMS, PARTNERS, rankId, RANKS, TRICKS, wornId, type Named } from './items.js';
import { findRoom } from './rooms.js';
import { TTYD_GAME_ID, TTYD_MENUS_ID } from './source.js';

const LISTS_FILE = 'notes/lists.json';
/* the lists name what the player's disc holds, so Build makes them (tools/lists.ts) */
const fromDisc = (key: string) => ({ localSource: { file: LISTS_FILE, key } });

const withPicture = ({ id, name }: Named): CatalogueItem => ({ id, label: name, icon: id });
const ranked = (p: Named): CatalogueItem[] => RANKS.map((rank, i) => ({ id: rankId(p, i), label: rank === '' ? p.name : `${p.name}, ${rank} rank`, icon: p.id }));
/* a door's key is one thing, however many doors there are */
const keyItems = KEY_ITEMS.filter((k, i) => KEY_ITEMS.findIndex(o => o.id === k.id) === i);
/** One place in a grid for a thing and the better ones that take over from it. */
function chain(row: readonly { readonly id: string }[]): { chain: [string, ...string[]] } {
    const [first, ...better] = row.map(i => i.id);
    guard(first !== undefined, 'a place in the grid holds something');
    return { chain: [first, ...better] };
}
/** Only what he has now: a place for each thing there is would be a list of what is to come. */
const heldNow = (id: string) => ({ id, when: { has: id } });

const collectibles: CollectibleSet[] = [
    { id: 'star-pieces', title: 'Star Pieces', noun: 'Star Piece', counter: 'starPiecesFound', rows: 'left', ...fromDisc('star-pieces') },
    { id: 'shine-sprites', title: 'Shine Sprites', noun: 'Shine Sprite', counter: 'shinesFound', rows: 'left', ...fromDisc('shine-sprites') },
    { id: 'recipes', title: 'Dishes', noun: 'dish', counter: 'dishesCooked', namesSafe: true, revealWhen: { any: [flagSet(1188), past(122)] }, ...fromDisc('recipes') },
];

export const catalogue: Catalogue = {
    items: [
        ...PARTNERS.flatMap(ranked),
        ...[...TRICKS, ...BOOTS, ...HAMMERS, ...CRYSTAL_STARS, ...keyItems].map(withPicture),
        ...ITEMS.map(i => ({ ...withPicture(i), count: countId(i) })),
        ...BADGES.map(b => ({ ...withPicture(b), short: `${costOf(b)} BP` })),
        ...BADGES.map(b => ({ id: wornId(b), label: b.name, icon: b.id, short: `${costOf(b)} BP` })),
    ],
    counters: [
        { id: 'hp', label: 'Heart Points', role: 'health', max: 'hpMax' },
        { id: 'hpMax', label: 'Full Heart Points', amount: true },
        { id: 'fp', label: 'Flower Points', max: 'fpMax', amount: true },
        { id: 'fpMax', label: 'Full Flower Points', amount: true },
        { id: 'bp', label: 'Badge Points left', max: 'bpMax', amount: true },
        { id: 'bpMax', label: 'All Badge Points', amount: true },
        { id: 'coins', label: 'Coins', amount: true },
        { id: 'starPower', label: 'Star Power', max: 'starPowerMax', amount: true },
        { id: 'starPowerMax', label: 'Full Star Power', amount: true },
        { id: 'partnerHp', label: 'Partner’s Heart Points', max: 'partnerHpMax', amount: true },
        { id: 'partnerHpMax', label: 'Partner’s full Heart Points', amount: true },
        { id: 'level', label: 'Level' },
        { id: 'toNextLevel', label: 'Star Points to the next level', amount: true },
        { id: 'starPoints', label: 'Star Points', max: 100, amount: true },
        { id: 'starPieces', label: 'Star Pieces to spend', amount: true },
        { id: 'shineSprites', label: 'Shine Sprites to use', amount: true },
        { id: 'starPiecesFound', label: 'Star Pieces found', max: STAR_PIECE_FLAGS.count, opens: { checklist: 'star-pieces' } },
        { id: 'shinesFound', label: 'Shine Sprites found', max: SHINE_SPRITE_FLAGS.count, opens: { checklist: 'shine-sprites' } },
        { id: 'dishesCooked', label: 'Dishes cooked', max: COOKED.count, opens: { checklist: 'recipes' } },
        { id: STORY, label: 'How far the story is' },
        { id: JOB, label: 'The trouble in hand' },
        ...[...COUNTED_JOBS].map(([no, max]) => ({ id: jobCountId(no), label: `How far trouble ${no} is`, max })),
        ...ITEMS.map(i => ({ id: countId(i), label: i.name, amount: true as const })),
    ],
    flagSets: [FLAG_SET, JOB_WORK],
    inventoryLayouts: [
        { kind: 'counters', id: 'points', title: 'Mario', hideMissing: true, counters: ['fp', 'partnerHp', 'starPower', 'bp', 'coins', 'level', 'starPoints', 'starPiecesFound', 'starPieces', 'shinesFound', 'shineSprites', 'dishesCooked'] },
        { kind: 'slotGrid', id: 'partners', title: 'Partners', columns: 4, slots: PARTNERS.map(p => chain(ranked(p))) },
        { kind: 'slotGrid', id: 'items', title: 'Things to use', columns: 5, count: false, slots: ITEMS.map(i => heldNow(i.id)) },
        { kind: 'slotGrid', id: 'worn', title: 'Badges worn', columns: 5, count: false, slots: BADGES.map(b => heldNow(wornId(b))) },
        { kind: 'slotGrid', id: 'badges', title: 'Badges', columns: 6, slots: BADGES.map(b => b.id) },
        { kind: 'slotGrid', id: 'tricks', title: 'What Mario can do', columns: 4, slots: [chain(BOOTS), chain(HAMMERS), ...TRICKS.map(t => t.id)] },
        { kind: 'slotGrid', id: 'stars', title: 'Crystal Stars', columns: 7, slots: CRYSTAL_STARS.map(s => s.id) },
        { kind: 'slotGrid', id: 'key-items', title: 'Important things', columns: 5, count: false, slots: keyItems.map(k => heldNow(k.id)) },
    ],
    levelProgress: { toNext: 'toNextLevel', level: 'level' },
    walkthrough,
    roomThings: [...ROOM_THINGS],
    missions: [...troubleMissions, ...skippedFights],
    missionSections: [{ section: TROUBLES_SECTION, note: 'Take one at a time from the board in the Trouble Center, on Rogueport’s east side. Giving one up costs 30 coins.', revealWhen: past(23) }],
    collectibles,
    reference: [...REFERENCE],
    manual: MANUAL,
    itemGuide: [...ITEM_GUIDE],
    actorNotes: { file: 'notes/foes.json', reference: FOES },
    chips,
    pinRules: PIN_RULES,
    pinCategories: [
        { id: 'bosses', label: 'Bosses', shownByDefault: true, icon: 'enemy', doneWord: 'Beaten' },
        { id: 'places', label: 'Places', shownByDefault: true, icon: 'start' },
        { id: 'ways', label: 'Ways out', shownByDefault: true, icon: 'exit' },
        { id: 'saves', label: 'Save blocks', shownByDefault: true, icon: 'start' },
        { id: 'locks', label: 'Locked doors', shownByDefault: true, icon: 'key', doneWord: 'Unlocked' },
        { id: 'hearts', label: 'Heart blocks', shownByDefault: true, icon: 'health' },
        { id: 'jobs', label: 'Troubles', shownByDefault: true, icon: 'npc' },
        { id: 'shops', label: 'Shops and traders', shownByDefault: true, icon: 'npc' },
        { id: 'inns', label: 'Inns', shownByDefault: true, icon: 'health' },
        { id: 'stars', label: 'Star Pieces', shownByDefault: true, icon: 'bonus', doneWord: 'Found' },
        { id: 'shines', label: 'Shine Sprites', shownByDefault: true, icon: 'powerup', doneWord: 'Found' },
        { id: 'badges', label: 'Badges', shownByDefault: true, icon: 'armor', doneWord: 'Found' },
        { id: 'items', label: 'Items and chests', shownByDefault: true, icon: 'item', doneWord: 'Collected' },
    ],
};

/** Who is out with him, in words: the grid of partners has no mark for it. Only somebody he has is named. */
function outNow({ equipped, inventory }: GameState): Pick<StatusStripView, 'right'> {
    const who = PARTNERS.find(p => RANKS.some((_, i) => rankId(p, i) === equipped && inventory?.includes(rankId(p, i))));
    return who ? { right: `Out now: ${who.name}` } : {};
}

/** The line at the top of Inventory: the chapter he is in, by its number and name, and who is out. */
function statusStrip(state: GameState): StatusStripView | null {
    const story = state.counters?.[STORY];
    if (story === undefined) return null;
    const chapter = STORY_PARTS.find(part => part.steps.some(s => s.done > story));
    if (!chapter) return { label: 'After the story', ...outNow(state) };
    const [label = chapter.title, detail] = chapter.title.split(': ');
    const out = outNow(state);
    /* on a phone both places and a partner leave no room for the chapter's number */
    const detailShort = out.right === undefined ? undefined : detail?.split(' and ')[0];
    return { label, ...(detail === undefined ? {} : { detail }), ...(detailShort === undefined ? {} : { detailShort }), ...out };
}

function describeState(state: GameState): string[] {
    if (state.locationId === TTYD_MENUS_ID) return ['In the menus'];
    const room = findRoom(state.locationId);
    guard(room !== undefined, () => `paper-mario-ttyd: no room ${state.locationId}`);
    const c = state.counters;
    return c ? [`In ${room.name}`, `${c['hp']} of ${c['hpMax']} HP`, `${c['fp']} of ${c['fpMax']} FP`, `${c['coins']} coins`] : [`Loading ${room.name}`];
}

export const ttydPack: GamePack = {
    id: TTYD_GAME_ID,
    title: 'Paper Mario: The Thousand-Year Door',
    /* Mario is drawn about 37 of the game's units tall, taken as a metre and a half */
    world: { unitsPerMeter: 25 },
    theme: {
        ...themeFromSeeds({ base: '#241426', accent: '#f2b632', page: ['#f3e3bf', '#c98d4e'] }),
        logo: LOGO,
        tabIcons: { map: 'magical-map', inventory: 'strange-sack', missions: 'map-star-piece', reference: 'cookbook', chat: 'goombella' },
    },
    ui: { statusStrip },
    catalogue,
    describeState,
};
