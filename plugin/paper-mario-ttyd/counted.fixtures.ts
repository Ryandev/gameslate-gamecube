import { ActorNotesFileSchema, LocalManifestSchema, type ActorFacts, type MapLayer } from '@mabelguide/sdk';
import fs from 'node:fs';
import path from 'node:path';
import { ofMaps, ofMoments, ofPack, share, stepsOf, written, type Built, type Counts } from '../gamecube/fixtures/counted.js';
import { FOES, ORDINARY_KIND } from './guide/foes.js';
import { CAST, PEOPLE, personId } from './guide/people.js';
import { SKIPPED_SECTION } from './guide/skipped.js';
import { catalogue, ttydPack } from './pack.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { ROOMS } from './rooms.js';
import { ON_SCREEN } from './guide/screen.js';
import { WAYS_ON } from './guide/ways-on.js';
import { ttydHintGraph } from './hint-graph.js';
import { ttydState, type TtydRaw } from './source.js';

/* How many of how many, for support.json: what is The Thousand-Year Door's own. Tests only. */

const TATTLE_LOG = 'The game’s own Tattle Log';
/* who the story, or a way off it, has him fight alone: the log lists them among the rest */
const BOSSES = [
    'Gus', 'Blooper', 'Gold Fuzzy', 'Hooktail', 'Beldam', 'Marilyn', 'Vivian', 'Magnus', 'Macho Grubba', 'Rawk Hawk', 'Doopliss', 'Atomic Boo', 'Cortez', 'Lord Crump', 'Smorg',
    'Magnus 2.0', 'Gloomtail', 'Bowser', 'Kammy Koopa', 'Grodus', 'Shadow Queen', 'Bonetail',
];
/* neither the disc's numbers nor the log say anything of use against these: read one by one */
const NOTHING_TO_SAY = [
    'Goomba', 'Gloomba', 'Fuzzy', 'Flower Fuzzy', 'X-Naut', 'Elite X-Naut', 'Spinia', 'Boo', 'Hammer Bro', 'Boomerang Bro', 'Fire Bro', 'Dark Wizzerd', 'G. Magikoopa',
    'Vivian', 'Beldam', 'Beldam 2', 'Creepy Steeple: ?????', 'Doopliss', 'Bowser', 'Shadow Queen',
];
/* the named people, whose marks are live: the sdk's own tool counts only marks that are built, and finds none */
const MARKED = PEOPLE.filter(p => p.rows.length > 0).map(p => p.name);
/* named in the rooms' scripts, and nothing there tells them from others of their kind */
const NOT_TOLD_APART = ['Thriff T.', 'Plenn T.', 'Freddy', 'Ronnie', 'The Iron Adonis Twins'];
/* of the story's own people, those the game never has as somebody in a room */
const NO_PAGE = ['The Shadow Queen', 'The Traveling Sisters 3'];
/* what a key item opens and has no mark: read one by one in guide/key-uses.ts */
const OPENED_UNMARKED = ['The ruin in Petal Meadows: its two gates', 'Keelhaul Key: the rock with the skull’s face', 'Pirate’s Grotto: the floodgate'];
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
        'map.people': written(MARKED, NOT_TOLD_APART, 'Who has a name in the rooms’ scripts'),
        'ref.people': written(CAST.map(p => p.name), NO_PAGE, 'The story’s own people'),
        'map.items': written(['Items in blocks and chests', 'Items that lie about', 'Badges', 'Star Pieces', 'Shine Sprites'], ['Coins in blocks and bushes', 'What is there only while a job is on'], 'The kinds of thing to pick up that the rooms’ scripts place'),
        'map.pointsOfInterest': written(['Save blocks', 'Heart blocks', 'Shops', 'The Trouble Center', 'Inns', 'Cooking', 'Making a partner stronger', 'Star Piece trading', 'Hints and charms', 'The pedlar'], ['The badge shop', 'The Pianta Parlor'], 'What stands still in a room and serves him'),
        'items.carried': written(catalogue.items.map(i => i.label), [], 'The game’s own table of things, and the ranks of a partner'),
        'items.equipment': written(['Badges', 'Boots', 'Hammer', 'The partner who is out'], [], 'What the game’s own menu marks as in use'),
        'items.counts': written(['Coins', 'Star Points', 'Star Pieces', 'Shine Sprites', 'Badge Points', 'How many of each thing'], ['Time played'], 'The numbers on the game’s own menu'),
        'items.vitals': written(['Heart Points', 'Flower Points', 'Star Power', 'The partner’s Heart Points'], [], 'The gauges at the top of the game’s screen'),
        'items.showOnMap': share(catalogue.items, { has: i => (catalogue.itemGuide ?? []).some(e => e.item === i.id && (e.pins ?? []).length > 0), name: i => i.label }),
        'missions.main': { have: catalogue.walkthrough?.chapters.length ?? 0 },
        'missions.optionalBosses': written(catalogue.missions.filter(m => m.section === SKIPPED_SECTION).map(m => m.title), [], 'Who the story’s own counter goes past without'),
        'missions.requirements': written([...stepsOf(ttydPack).filter(s => 'needs' in s), ...catalogue.missions.filter(m => m.needsText !== undefined)].map(m => m.title), [], 'What the locks, blocks and people of the rooms’ scripts take, read step by step'),
        'missions.progress': written(catalogue.missions.filter(m => (m.steps?.length ?? 0) > 1).map(m => m.title), ['Toodles wants her magazine back'], 'The troubles whose scripts keep what is behind, and one with two parts that keeps none'),
        'missions.collectibles': written(['Star Pieces', 'Shine Sprites', 'Dishes', 'Badges'], ['The Tattle Log'], 'What the game’s own journal and menus keep count of'),
        'ref.fillsInAsYouPlay': written(['Enemies', 'People', 'The story so far'], []),
        'ref.controls': written(['Control Stick', 'A Button', 'B Button', 'X Button', 'Y Button', 'R Button', 'Z Button', 'Control Pad', 'START'], [], 'Every button the game uses'),
        'ref.howToPlay': { have: pageOf('how_to_play').length - 1 },
        'ref.moves': written(['Jumps', 'Hammer blows', 'Moves a badge gives', 'Partners’ moves', 'Moves of the Crystal Stars', 'Tricks outside a fight'], ['Tactics'], 'The kinds of move in the game’s own menus'),
        'ref.waysOn': written(WAYS_ON.entries.map(e => e.title), ['Somebody who wants something first', 'A door only the story opens'], 'What the rooms’ scripts and shapes stop him with'),
        'ref.onScreen': written('callouts' in ON_SCREEN ? ON_SCREEN.callouts.map(c => c.label) : [], ['The price over a heart block'], 'What the game’s own code draws over a room or a fight'),
        'chat.knowsYourGame': written(['The place', 'His health', 'What he carries', 'The next step'], []),
        'chat.suggestions': { have: catalogue.chips.length },
    };
}

export const readCards = ({ folder }: Built): ActorFacts[] => Object.values(ActorNotesFileSchema.parse(JSON.parse(fs.readFileSync(path.join(folder, `notes/${FOES.id}.json`), 'utf8'))).actors);

/** The pages more than one room shares. */
const sharedOf = ({ folder }: Built): MapLayer[] => LocalManifestSchema.parse(JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8'))).sharedLayers ?? [];

const isOrdinary = ({ filters }: ActorFacts): boolean => (filters?.['kind'] ?? []).includes(ORDINARY_KIND);

export function ofTheMaps(built: Built): Counts {
    const pins = built.places.flatMap(p => (p.map?.layers ?? []).flatMap(l => l.landmarks));
    const cards = readCards(built);
    const useful = (c: ActorFacts): boolean => !NOTHING_TO_SAY.includes(c.name ?? '');
    /* one fought twice has a card for each time */
    const cardsOf = (boss: string): ActorFacts[] => cards.filter(c => c.name?.replace(/ 2$/, '').endsWith(boss));
    const named = { name: (card: ActorFacts): string => card.name ?? '' };
    const world = sharedOf(built);
    const onWorld = world.flatMap(l => l.landmarks).filter(p => p.category === PIN_CATEGORIES.places);
    const withThings = built.places.filter(p => NOT_SAID.some(area => p.id.startsWith(area)) || p.map?.layers.some(l => (l.things ?? []).length > 0));
    const pictures = new Set(fs.readdirSync(path.join(built.folder, 'actors')).map(file => path.parse(file).name));
    return {
        ...ofMaps(ttydPack, built),
        'map.clearsFound': share(pins.filter(p => ['stars', 'shines', 'badges', 'items'].includes(p.category ?? '')), { has: p => p.collectedBy !== undefined, name: p => p.label }),
        'map.peoplePictures': share(MARKED, { has: name => pictures.has(personId(name)), name: name => name }),
        'map.overworld': written(onWorld.filter(p => p.opensPlace !== undefined).map(p => p.label), ['The Excess Express'], 'The places on the map of the game’s own journal'),
        'map.areaNames': share(world, { has: l => (l.placeNames ?? []).length > 0, name: l => l.name }),
        'map.lockedDoors': written(pins.filter(p => p.category === PIN_CATEGORIES.locks).map(p => `${p.area ?? ''}: ${p.context ?? ''}`), OPENED_UNMARKED, 'The padlocks the rooms’ scripts hang, and what else takes a key item'),
        'chat.roomThings': share(withThings, { has: p => p.map?.layers.some(l => (l.things ?? []).length > 0) ?? false, name: p => p.name, from: 'The rooms whose scripts or shapes have something to use' }),
        'map.exits': share(pins.filter(p => p.category === 'ways'), { has: p => p.opensPlace !== undefined, name: p => p.label, from: 'The ways out in the rooms’ scripts' }),
        'ref.enemyWeaknesses': share(cards, { has: useful, ...named }),
        'ref.enemyStats': share(cards, { has: c => c.hp !== undefined, ...named, from: TATTLE_LOG }),
        'map.enemyTips': share(cards.filter(isOrdinary), { has: useful, ...named }),
        'map.bossTips': share(BOSSES, { has: name => cardsOf(name).some(useful), name: name => name, from: 'Who the story, or a way off it, has him fight alone' }),
    };
}

export function ofTheMoments(moments: readonly TtydRaw[], built: Built): Counts {
    const ordinary = readCards(built).filter(isOrdinary).flatMap(c => c.name ?? []);
    const { 'map.enemyHealthBars': health, ...counts } = ofMoments(moments.map(raw => ttydState(raw, 1)), built, { all: ordinary, from: TATTLE_LOG });
    /* with no ordinary foe in what was recorded there is none to have a health */
    return health?.of ? { ...counts, 'map.enemyHealthBars': health } : counts;
}
