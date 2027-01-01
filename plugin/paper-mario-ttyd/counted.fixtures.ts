import { ActorNotesFileSchema, LocalManifestSchema, evaluate, type ActorFacts, type GameState, type MapLayer } from '@mabelguide/sdk';
import fs from 'node:fs';
import path from 'node:path';
import { ofMaps, ofMoments, ofPack, share, stepsOf, written, type Built, type Counts } from '../gamecube/fixtures/counted.js';
import { BOSSES, bossOf, FOES, ORDINARY_KIND } from './guide/foes.js';
import { PEOPLE, personId } from './guide/people.js';
import { catalogue, ttydPack } from './pack.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { BADGES, BOOTS, HAMMERS, PARTNERS, wornId } from './items.js';
import { findRoom, getRoom, ROOMS } from './rooms.js';
import { ON_SCREEN } from './guide/screen.js';
import { WAYS_ON } from './guide/ways-on.js';
import { ttydHintGraph } from './hint-graph.js';
import { ttydState, type TtydRaw } from './source.js';

/* How many of how many, for support.json: what is The Thousand-Year Door's own. Tests only. */

const TATTLE_LOG = 'The game’s own Tattle Log';
/* neither the disc's numbers nor the log say anything of use against these: read one by one */
const NOTHING_TO_SAY = [
    'Goomba', 'Gloomba', 'Fuzzy', 'Flower Fuzzy', 'X-Naut', 'Elite X-Naut', 'Spinia', 'Boo', 'Hammer Bro', 'Boomerang Bro', 'Fire Bro', 'Dark Wizzerd', 'G. Magikoopa',
    'Vivian', 'Beldam 2', 'Creepy Steeple: ?????', 'Doopliss',
];
/* the named people, whose marks are live: the sdk's own tool counts only marks that are built, and finds none */
const MARKED = PEOPLE.filter(p => p.rows.length > 0).map(p => p.name);
/* the pit's chests are on one floor of many, and Bowser's blocks are of a kind of their own */
const NOT_SAID = ['jon_', 'kpa_'];
const BOWSER_ONLY = Array.from({ length: 4 }, () => 'A place Bowser is only seen in');

const pageOf = (id: string) => catalogue.reference.find(r => r.id === id)?.entries ?? [];
const areaOf = (room: string): string => room.slice(0, room.indexOf(':'));
const areas = [...new Set(ROOMS.map(r => areaOf(r.name)))];

/** What the pack alone shows. Who is in the log is on the player's disc: `ofTheMaps` counts them. */
export function ofThePack(): Counts {
    const { 'ref.fillsInAsYouPlay': _pages, 'ref.enemyWeaknesses': _cards, ...counts } = ofPack(ttydPack, { actors: {}, hints: ttydHintGraph(), isHintFor: (hint, step) => hint.id === `hint_${step.id}` });
    return {
        ...counts,
        'map.everyArea': share([...ROOMS.map(r => r.name), ...BOWSER_ONLY], { has: name => !BOWSER_ONLY.includes(name), name: name => name, from: 'The disc’s own folders of rooms, the makers’ tests left out' }),
        'map.wholeMap': share(areas, { has: area => ROOMS.filter(r => areaOf(r.name) === area).length === 1, name: area => area, from: 'The areas the disc’s rooms are in' }),
        'map.items': written(['Items in blocks and chests', 'Items that lie about', 'Badges', 'Star Pieces', 'Shine Sprites'], ['Coins in blocks and bushes', 'What is there only while a job is on'], 'The kinds of thing to pick up that the rooms’ scripts place'),
        'map.pointsOfInterest': written(['Save blocks', 'Heart blocks', 'Shops', 'The Trouble Center', 'Inns', 'Cooking', 'Making a partner stronger', 'Star Piece trading', 'Hints and charms', 'The pedlar'], ['The badge shop', 'The Pianta Parlor'], 'What stands still in a room and serves him'),
        'items.counts': written(['Coins', 'Star Points', 'Star Pieces', 'Shine Sprites', 'Badge Points', 'How many of each thing'], ['Time played'], 'The numbers on the game’s own menu'),
        'items.showOnMap': share(catalogue.items, { has: i => (catalogue.itemGuide ?? []).some(e => e.item === i.id && (e.pins ?? []).length > 0), name: i => i.label }),
        'missions.main': { have: catalogue.walkthrough?.chapters.length ?? 0 },
        'missions.optionalBosses': share(SKIPPABLE, { has: unit => catalogue.missions.some(m => m.id === `skipped-${unit}`), name: unit => `The fight in ${getRoom(bossOf(unit)?.room ?? '').name}`, from: 'The bosses whose end the story’s own counter doesn’t wait for' }),
        'missions.progress': written(catalogue.missions.filter(m => (m.steps?.length ?? 0) > 1).map(m => m.title), ['Toodles wants her magazine back'], 'The troubles whose scripts keep what is behind, and one with two parts that keeps none'),
        'missions.collectibles': written(['Star Pieces', 'Shine Sprites', 'Dishes', 'Badges'], ['The Tattle Log'], 'What the game’s own journal and menus keep count of'),
        'ref.controls': written(['Control Stick', 'A Button', 'B Button', 'X Button', 'Y Button', 'R Button', 'Z Button', 'Control Pad', 'START'], [], 'Every button the game uses'),
        'ref.howToPlay': { have: pageOf('how_to_play').length - 1 },
        'ref.moves': written(['Jumps', 'Hammer blows', 'Moves a badge gives', 'Partners’ moves', 'Moves of the Crystal Stars', 'Tricks outside a fight'], ['Tactics'], 'The kinds of move in the game’s own menus'),
        'ref.waysOn': written(WAYS_ON.entries.map(e => e.title), ['Somebody who wants something first', 'A door only the story opens'], 'What the rooms’ scripts and shapes stop him with'),
        'ref.onScreen': written('callouts' in ON_SCREEN ? ON_SCREEN.callouts.map(c => c.label) : [], ['The price over a heart block'], 'What the game’s own code draws over a room or a fight'),
        'chat.suggestions': { have: catalogue.chips.length },
    };
}

const readActors = ({ folder }: Built): Readonly<Record<string, ActorFacts>> => ActorNotesFileSchema.parse(JSON.parse(fs.readFileSync(path.join(folder, `notes/${FOES.id}.json`), 'utf8'))).actors;
export const readCards = (built: Built): ActorFacts[] => Object.values(readActors(built));

/** The pages more than one room shares. */
const sharedOf = ({ folder }: Built): MapLayer[] => LocalManifestSchema.parse(JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8'))).sharedLayers ?? [];

/* after a win at the fifth rank he comes by himself, and nobody climbs past it without the fight (the decomp's tou_03.c) */
const ON_THE_WAY = [63];
const SKIPPABLE = BOSSES.filter(b => !('counter' in b.beaten) && !ON_THE_WAY.includes(b.unit)).map(b => b.unit);

export const isUseful = (c: ActorFacts): boolean => !NOTHING_TO_SAY.includes(c.name ?? '');
const isOrdinary = ({ filters }: ActorFacts): boolean => (filters?.['kind'] ?? []).includes(ORDINARY_KIND);

export function ofTheMaps(built: Built): Counts {
    const pins = built.places.flatMap(p => (p.map?.layers ?? []).flatMap(l => l.landmarks));
    const cards = readCards(built);
    const named = { name: (card: ActorFacts): string => card.name ?? '' };
    const world = sharedOf(built);
    const onWorld = world.flatMap(l => l.landmarks).filter(p => p.category === PIN_CATEGORIES.places);
    const withThings = built.places.filter(p => NOT_SAID.some(area => p.id.startsWith(area)) || p.map?.layers.some(l => (l.things ?? []).length > 0));
    const pictures = new Set(fs.readdirSync(path.join(built.folder, 'actors')).map(file => path.parse(file).name));
    return {
        ...ofMaps(ttydPack, built),
        'ref.fillsInAsYouPlay': ofPack(ttydPack, { actors: readActors(built), hints: ttydHintGraph(), isHintFor: () => false })['ref.fillsInAsYouPlay'] ?? { have: 0 },
        'map.clearsFound': share(pins.filter(p => ['stars', 'shines', 'badges', 'items'].includes(p.category ?? '')), { has: p => p.collectedBy !== undefined, name: p => p.label }),
        'map.peoplePictures': share(MARKED, { has: name => pictures.has(personId(name)), name: name => name }),
        'map.overworld': written(onWorld.filter(p => p.opensPlace !== undefined).map(p => p.label), ['The Excess Express'], 'The places on the map of the game’s own journal'),
        'map.areaNames': share(world, { has: l => (l.placeNames ?? []).length > 0, name: l => l.name }),
        'chat.roomThings': share(withThings, { has: p => p.map?.layers.some(l => (l.things ?? []).length > 0) ?? false, name: p => p.name, from: 'The rooms whose scripts or shapes have something to use' }),
        'map.exits': share(pins.filter(p => p.category === 'ways'), { has: p => p.opensPlace !== undefined, name: p => p.label, from: 'The ways out in the rooms’ scripts' }),
        'ref.enemyWeaknesses': share(cards, { has: isUseful, ...named }),
        'ref.enemyStats': share(cards, { has: c => c.hp !== undefined, ...named, from: TATTLE_LOG }),
        'map.enemyTips': share(cards.filter(isOrdinary), { has: isUseful, ...named }),
    };
}

/* what shows each on the page, for the state the decoder makes of a running game */
const IN_USE: readonly { readonly name: string; readonly isShown: (seen: { shown: (id: string) => boolean; states: readonly GameState[] }) => boolean }[] = [
    { name: 'Badges', isShown: ({ shown }) => BADGES.some(b => shown(wornId(b))) },
    { name: 'Boots', isShown: ({ shown }) => BOOTS.some(b => shown(b.id)) },
    { name: 'Hammer', isShown: ({ shown }) => HAMMERS.some(h => shown(h.id)) },
    /* the app marks nobody in the grid of partners, so it is the first line that says it */
    { name: 'The partner who is out', isShown: ({ states }) => states.some(s => PARTNERS.some(p => ttydPack.ui?.statusStrip?.(s)?.right === `Out now: ${p.name}`)) },
];
/* the places and the gauges Inventory draws */
const DRAWN = new Set((catalogue.inventoryLayouts ?? []).flatMap(l => (l.kind === 'counters' ? l.counters : l.kind === 'slotGrid' ? l.slots.flatMap(s => (typeof s === 'string' ? [s] : 'chain' in s ? s.chain : [s.id])) : [])));
const isGauge = ({ id, role }: { id: string; role?: string | undefined }): boolean => DRAWN.has(id) || role === 'health';
const GAUGES = [
    { name: 'Heart Points', id: 'hp', of: 'hpMax' },
    { name: 'Flower Points', id: 'fp', of: 'fpMax' },
    { name: 'Star Power', id: 'starPower', of: 'starPowerMax' },
    { name: 'The partner’s Heart Points', id: 'partnerHp', of: 'partnerHpMax' },
];
const isNext = (s: GameState): boolean => stepsOf(ttydPack).some(step => step.done !== undefined && evaluate(step.done, s) === 'unmet');
const KNOWN: readonly { readonly name: string; readonly isSent: (s: GameState) => boolean }[] = [
    { name: 'The place', isSent: s => findRoom(s.locationId) !== undefined },
    { name: 'His health', isSent: s => s.counters?.['hp'] !== undefined },
    { name: 'What he carries', isSent: s => (s.inventory ?? []).length > 0 },
    { name: 'The next step', isSent: isNext },
];

export function ofTheMoments(moments: readonly TtydRaw[], built: Built): Counts {
    const ordinary = readCards(built).filter(isOrdinary).flatMap(c => c.name ?? []);
    const states = moments.map(raw => ttydState(raw, 1));
    const { 'map.enemyHealthBars': health, ...ofGame } = ofMoments(states, built, { all: ordinary, from: TATTLE_LOG });
    const shown = (id: string): boolean => DRAWN.has(id) && states.some(s => s.inventory?.includes(id));
    const counts = {
        ...ofGame,
        'items.equipment': share(IN_USE, { has: ({ isShown }) => isShown({ shown, states }), name: ({ name }) => name, from: 'What the game’s own menu marks as in use' }),
        'items.vitals': share(GAUGES, { has: ({ id, of }) => states.some(s => s.counters?.[id] !== undefined && s.counters[of] !== undefined) && catalogue.counters.some(c => c.id === id && c.max === of && isGauge(c)), name: ({ name }) => name, from: 'The gauges at the top of the game’s screen' }),
        'chat.knowsYourGame': share(KNOWN, { has: ({ isSent }) => states.some(isSent), name: ({ name }) => name }),
    };
    /* with no ordinary foe in what was recorded there is none to have a health */
    return health?.of ? { ...counts, 'map.enemyHealthBars': health } : counts;
}
