import { HintGraphSchema, type HintGraph } from '@mabelguide/sdk';
import { ofMaps, ofMoments, ofPack, share, stepsOf, written, type Built, type Counts, type Step } from '../gamecube/fixtures/counted.js';
import type { GcDisc } from '../gamecube/disc.js';
import { getArchiveFile, readArchive } from '../gamecube/rarc.js';
import hintFile from '../registry/games/super-mario-sunshine/hints.json';
import { stateWith } from './fixtures/story.js';
import { creatureFacts, NO_MARK, PAGES } from './guide/creature-notes.js';
import { sideMissions } from './guide/missions.js';
import { nextFlag } from './guide/next.js';
import { catalogue, sunshinePack } from './pack.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { bestResults, recordAt, SAVED_NUMBERS } from './results.js';
import { SHINES } from './flags.js';
import { sunshineState, type SunshineRaw } from './source.js';
import { ON_SCREEN, SOMETIMES } from './guide/screen.js';
import { episodesIn, PLACES } from './stages.js';
import { parseCol } from './tools/col.js';
import { stageScenes } from './tools/scene.js';
import { placedThings, type PlacedThing } from './tools/scenery.js';

/* How many of how many, for support.json: what is Sunshine's own. Tests only. */

const DISC_PLACES = 'The disc’s own list of stages, each place a player walks in';
const KINDS = PAGES.filter(p => !p.boss).map(p => p.name);
const BOSSES = PAGES.filter(p => p.boss).map(p => p.name);
const BOSSES_FROM = 'The 13 the story has him fight, each a class of its own in the game’s program';
const KINDS_FROM = 'The ordinary kinds the disc’s scenes place';
const actors = creatureFacts();
const pageOf = (id: string) => catalogue.reference.find(r => r.id === id)?.entries ?? [];
const titles = (id: string): string[] => pageOf(id).map(e => e.title);
const isMarked = (name: string): boolean => !NO_MARK.includes(name);
const isTold = (name: string): boolean => Object.values(actors).some(a => a.name === name && a.tip !== undefined);
const isHintFor = ({ requires }: HintGraph['hints'][number], step: Step): boolean => (requires?.flags ?? []).includes(nextFlag(step.id));

/* a quest that counts: its own words say of what */
const COUNTED = /red coins|coins in|trade blue|pinball|river/i;
const counting = sideMissions.filter(m => m.progress || COUNTED.test(m.title));

/* what the Hover Nozzle alone can't do: checklists.test.ts holds that each says what it takes */
const asking = [
    ...stepsOf(sunshinePack).map(s => ({ name: s.title, says: 'needs' in s || 'needsText' in s })),
    ...catalogue.missions.map(m => ({ name: m.title, says: m.needsText !== undefined })),
].filter(a => a.says);

/* a number of the game's, and the label it has in the app */
const shownAs = (labels: Readonly<Record<string, string>>, from: string) => share(Object.entries(labels), { has: ([, label]) => catalogue.counters.some(c => c.label === label), name: ([name]) => name, from });

/* what the list of results has once the save has every one of them */
const everyResult = (bestResults({ ...stateWith(Array.from({ length: SHINES }, (_, no) => no)), counters: Object.fromEntries(Array.from({ length: SAVED_NUMBERS }, (_, no) => [recordAt(no), 100])) }) ?? []).flatMap(t => t.entries.map(e => e.title));
const RESULTS = [
    { name: 'The three races', as: 'The race in', many: 3 },
    { name: 'The crates', as: 'Break the crates', many: 1 },
    { name: 'The most coins in each place', as: 'Most coins in', many: 10 },
];

export const ofThePack = (): Counts => ({
    ...ofPack(sunshinePack, { actors, hints: HintGraphSchema.parse(hintFile), isHintFor }),
    /* each waits under "?" until the save says he was there, though its ground can be looked at */
    'map.secretAreasHidden': written(PLACES.filter(p => /-secret-\d$/.test(p.id)).map(p => p.name), [], 'The secret courses of the disc'),
    'map.enemyTips': share(KINDS, { has: name => isMarked(name) && isTold(name), name: name => name }),
    'map.bossTips': share(BOSSES, { has: name => isMarked(name) && isTold(name), name: name => name, from: BOSSES_FROM }),
    'items.carried': written(catalogue.items.map(i => i.label), [], 'The nozzles in the game’s program that a player gets, and Yoshi'),
    'items.equipment': written(['The nozzle in use', 'The one X changes to', 'Yoshi'], [], 'What the game’s own box at the bottom right shows of it'),
    'items.counts': shownAs({ 'Shine Sprites': 'Shine Sprites', 'Blue Coins': 'Blue Coins', Lives: 'Lives', Coins: 'Coins', 'Red Coins': 'Red Coins', 'The episode': 'Episode', 'The clock of a race or a secret course': 'Time left' }, 'The numbers on the game’s own screen and its pause'),
    'items.vitals': shownAs({ 'Health, which is air under water': 'Health', Water: 'Water', 'Yoshi’s juice': 'Yoshi’s juice' }, 'The gauges of his own on the game’s screen'),
    'items.showOnMap': share(catalogue.items.filter(i => i.label !== 'Squirt Nozzle'), { has: i => (catalogue.itemGuide ?? []).some(e => e.item === i.id && (e.pins ?? []).length > 0), name: i => i.label }),
    'missions.main': written(catalogue.missions.filter(m => m.group === 'main').map(m => m.title), ['The plaza’s own steps'], 'The steps the save keeps of the story: seven courses, the mountain and the plaza between them'),
    'missions.requirements': share(asking, { has: a => a.says, name: a => a.name, from: 'What the disc puts behind a red or grey box, or orange slime' }),
    'missions.collectibles': shownAs({ 'Shine Sprites': 'Shine Sprites', 'Blue Coins': 'Blue Coins' }, 'What the save keeps of things to find'),
    'missions.progress': share(counting, { has: m => m.progress !== undefined, name: m => m.title, from: 'The quests with a count: blue coins to trade, 100 coins in a place, eight red coins' }),
    'missions.results': share(RESULTS, { has: r => everyResult.filter(title => title.startsWith(r.as)).length === r.many, name: r => r.name, from: 'The results the save keeps' }),
    'ref.waysOn': written(titles('ways_on'), ['Bricks that break', 'Stones that push out of a cliff', 'Panels in the hotel’s walls that turn or break'], 'What the disc’s scenes put in his way'),
    'ref.onScreen': written([...(ON_SCREEN.kind === 'onScreen' ? ON_SCREEN.callouts.map(c => c.label) : []), ...SOMETIMES.entries.map(e => e.title)], ['Balloons still to burst', 'A bubble with somebody’s words'], 'What the game’s own code draws over a place'),
    'ref.controls': share(['Control Stick', 'C-Stick', 'A Button', 'B Button', 'X Button', 'Y Button', 'Z Button', 'L Button', 'R Button', 'START', 'Control Pad'], { has: button => pageOf('how_to_play').some(e => (e.rows ?? []).some(r => r.label === button)), name: button => button, from: 'Every button and stick of the pad' }),
    'ref.howToPlay': { have: pageOf('how_to_play').flatMap(e => e.notes ?? []).length },
    'ref.moves': { have: titles('moves').length },
    'ref.people': written(titles('people'), [], 'Who speaks or is spoken of in the game’s own films, and its two peoples'),
    'chat.knowsYourGame': written(['The place', 'His health', 'What he carries', 'The next step'], []),
    'chat.suggestions': { have: catalogue.chips.length },
});

/* places with coins, creatures and scenery alone (`nothingToUse` reads them from the disc) */
export const NOTHING_TO_USE: readonly string[] = ['bianco-arena', 'noki-arena', 'noki-depths', 'noki-secret-2', 'plaza-secret-1'];

/* what a scene holds that nobody works: light and sky, areas, Mario himself, coins, creatures, the people of the depths, a board */
const NOT_WORKED = /^(GroupObj|IdxGroup|MirrorCamera|Sky|SunModel|Shimmer|MarineSnow|MapStaticObj|MapObjGrassManager|MapObjGrassGroup|Pollution|AreaCylinder|StagePositionInfo|Mario|Shine|Coin(Red|Blue|Fish)?|AnimalMew|Fishoid[A-D]|TabePuku|StayPakkun|BossPakkun|BossEel|NPCMare(MA|WA))$/;
const isWorked = ({ node, name }: PlacedThing): boolean => !NOT_WORKED.test(node.type) && name !== 'ArrowBoardUp';
/* ground that throws Mario up */
const KIND_BITS = 0x3fff;
const THROWS = 7;

/** The places whose scenes, in every episode, put nothing there to work with. */
export function nothingToUse(disc: GcDisc): string[] {
    const scenes = stageScenes(disc.read('data/stageArc.bin'));
    return PLACES.filter(place => {
        const own = scenes[place.stage] ?? [];
        const files = episodesIn(place, own.length).flatMap(e => own[e] ?? []).map(scene => readArchive(disc.read(`data/scene/${scene}.szs`)));
        return !files.some(f => placedThings(f).some(isWorked) || parseCol(getArchiveFile(f, 'map/map.col')).some(t => (t.kind & KIND_BITS) === THROWS));
    }).map(p => p.id);
}

/* each kind of thing, and the pins it has: its group, or its own name */
const TAKEN = { 'Shine Sprites that lie in a place': PIN_CATEGORIES.shines, 'Blue Coins': PIN_CATEGORIES.blue, 'Red Coins': PIN_CATEGORIES.red, 'Shine Sprites a fight, a race or 100 coins brings out': '', 'Gold coins': 'Coin', 'Extra lives': '1-Up Mushroom', Fruit: 'Fruit' };
const SPOTS = { 'Nozzle boxes': PIN_CATEGORIES.nozzles, 'Yoshi eggs': PIN_CATEGORIES.eggs, 'The blue coin trader': 'Raccoon', Manholes: 'Manhole', 'Cannons that fire him': 'Cannon', Springs: 'Spring' };

export const ofTheMaps = (built: Built): Counts => {
    const pins = built.places.flatMap(p => (p.map?.layers ?? []).flatMap(l => l.landmarks));
    const marked = (kinds: Readonly<Record<string, string>>, from: string) => share(Object.entries(kinds), { has: ([, is]) => pins.some(p => p.category === is || p.label === is), name: ([name]) => name, from });
    const mapped = share(PLACES, { has: place => built.places.some(p => p.id === place.id && (p.map?.layers ?? []).length > 0), name: p => p.name, from: DISC_PLACES });
    const lying = pins.filter(p => ['shines', 'blue-coins', 'red-coins'].includes(p.category ?? ''));
    const between = built.places.flatMap(({ map }) => {
        const layers = map?.layers ?? [];
        return layers.slice(1).flatMap((lower, i) => {
            const upper = layers[i];
            return upper ? [{ name: `${upper.name} and ${lower.name}`, isTagged: upper.landmarks.some(l => l.opensFloor === lower.id) && lower.landmarks.some(l => l.opensFloor === upper.id) }] : [];
        });
    });
    return {
        ...ofMaps(sunshinePack, built),
        'map.wholeMap': mapped,
        'map.everyArea': mapped,
        'map.items': marked(TAKEN, 'The kinds of thing to take up that the disc’s scenes place or bring out'),
        'map.pointsOfInterest': marked(SPOTS, 'The kinds of thing that stand still in the disc’s scenes and that he uses'),
        'map.clearsFound': share(lying, { has: p => p.collectedBy !== undefined, name: p => p.label }),
        'map.stairLinks': share(between, { has: b => b.isTagged, name: b => b.name }),
        'chat.roomThings': share(built.places.filter(p => !NOTHING_TO_USE.includes(p.id)).flatMap(p => p.map?.layers ?? []), { has: l => (l.things ?? []).length > 0, name: l => l.name, from: 'The floors of the places where the disc’s scenes put something to use' }),
        'map.lockedDoors': written(['Double doors', 'Orange slime', 'Great fruit in a pipe'].filter(label => pins.some(p => p.label === label && p.context !== undefined)), [], 'What the disc’s scenes shut a way with'),
        'map.exits': share(PLACES.slice(1), { has: place => pins.some(p => p.opensPlace === place.id), name: p => p.name, from: 'The ways in the disc’s scenes; every place but the first has one' }),
    };
};
export const ofTheMoments = (moments: readonly SunshineRaw[], built: Pick<Built, 'places'>): Counts => ofMoments(moments.map(raw => sunshineState(raw, 1)), built, { all: KINDS, from: KINDS_FROM });
