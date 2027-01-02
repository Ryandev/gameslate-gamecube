import fs from 'node:fs';
import path from 'node:path';
import { ActorNotesFileSchema, HintGraphSchema, type ActorFacts, type HintGraph } from '@mabelguide/sdk';
import { ofMaps, ofMoments, ofPack, share, stepsOf, written, type Built, type Counts, type Step } from '../gamecube/fixtures/counted.js';
import hintFile from '../registry/games/pikmin-2/hints.json';
import { BEST } from './addresses.js';
import { BEST_SET, bestResults } from './best.js';
import { BIG_ONES, FOE_NAMES } from './creatures.js';
import { DEBT_COUNTER, metFlag } from './flags.js';
import { BIG_WAITS } from './guide/big-waits.js';
import { CAVE_NOTES } from './guide/cave-notes.js';
import { CREATURE_NOTES, creatureFacts, FOES, SURPRISE_NOTES } from './guide/creature-notes.js';
import { TREASURE_NOTES } from './guide/treasure-notes.js';
import { ON_SCREEN } from './guide/screen.js';
import { KIT, kitGuide } from './kit.js';
import { pikmin2Pack } from './pack.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import type { Pikmin2Raw } from './read.js';
import { pikmin2State } from './source.js';
import { AREAS } from './stages.js';
import { GROUND_TREASURES } from './treasures.js';

/* How many of how many, for support.json: what is Pikmin 2's own. Tests only. */

const CAVES = AREAS.flatMap(a => a.caves.map(c => c.name));
const DISC_PLACES = 'The four areas and the 14 caves of the disc';
const BIG_FROM = 'The 13 kinds the game itself runs as bosses';
const KINDS_FROM = 'The kinds the disc places above ground and down the caves, bosses and flowers counted apart';
/** Every ordinary kind, by the game's own name of it. */
const KINDS = [...new Set(FOES.flatMap(f => f.kinds.flatMap(kind => FOE_NAMES.get(kind) ?? [])))];
const actors = creatureFacts();
const isTold = (name: string): boolean => Object.values(actors).some(a => a.name === name && a.tip !== undefined);
const FOLDERS = new Set(AREAS.map(a => a.folder));
const titles = (id: string): string[] => pageOf(id).map(e => e.title);
const pageOf = (id: string) => pikmin2Pack.catalogue.reference.find(r => r.id === id)?.entries ?? [];

/* no body to carry, in the disc's own list */
const NO_BODY = ['Honeywisp', 'Flint and Glint Beetles, Doodlebug', 'Candypop Buds', 'Bulborb Larva', 'Puffy and Withering Blowhogs', 'Jellyfloats', 'Beady Long Legs', 'Man-at-Legs', 'Raging Long Legs', 'Titan Dweevil', 'Waterwraith'];
/** The pages of creatures as Build made them, with the disc's numbers. */
const readCards = (folder: string): (ActorFacts & { readonly name: string })[] =>
    Object.values(ActorNotesFileSchema.parse(JSON.parse(fs.readFileSync(path.join(folder, 'notes', `${CREATURE_NOTES}.json`), 'utf8'))).actors).flatMap(a => (a.name === undefined ? [] : [{ ...a, name: a.name }]));

const RESULTS = ['Days spent', 'Pikmin lost', 'Lost in battle', 'Left behind', 'Lost to fire', 'Lost to water', 'Lost to electricity', 'Lost to explosions', 'Lost to poison', 'Pikmin born', 'Red Pikmin born', 'Yellow Pikmin born', 'Blue Pikmin born', 'White Pikmin born', 'Purple Pikmin born', 'Time played'];

/* what Next says of a treasure is said of it in its area's chapter too: one hint is for both */
const isHintFor = ({ requires }: HintGraph['hints'][number], step: Step): boolean => {
    const wanted = requires?.flags ?? [];
    return stepsOf(pikmin2Pack).some(next => wanted.every(flag => JSON.stringify(next.when ?? null).includes(`"${flag}"`)) && (next.id === step.id || JSON.stringify(next.done) === JSON.stringify(step.done)));
};

const { catalogue } = pikmin2Pack;
/* a number of the game's, and the label it has in the app */
const shownAs = (labels: Readonly<Record<string, RegExp>>, from: string) => share(Object.entries(labels), { has: ([, is]) => catalogue.counters.some(c => is.test(c.label)), name: ([name]) => name, from });
const NUMBERS = {
    'The day': /^Day$/, 'What is left of the day': /^Left of today$/, 'The sublevel': /^Sublevel$/, Treasures: /^Treasures$/, 'Treasures from this trip': /^Treasures from this trip$/,
    Pokos: /^Pokos$/, 'The debt': /^Debt still to pay$/, 'Pikmin outside': /^Red outside$/, 'Pikmin at home': /^Red in the Onion$/, 'Leaves, buds and flowers at home': /^Red leaves$/,
    Sprays: /^Ultra-spicy spray$/, Berries: /^Berries for spicy spray$/, 'Pikmin with him': /Pikmin with (him|you)$/, 'Pikmin lost': /^Pikmin lost$/,
};

/* what the list of results has once the card has every one of them, and he has met every colour */
const everyResult = (bestResults({ phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: 'valley-of-repose', position: null, objectives: {}, flags: { [metFlag('purple')]: true, [metFlag('white')]: true }, flagSets: { [BEST_SET]: Array.from({ length: BEST.kinds * 2 * BEST.ranks }, () => [0, 0, 0, 1]).flat() } }) ?? []).flatMap(t => t.entries.map(e => e.title));

export const ofThePack = (): Counts => ({
    ...ofPack(pikmin2Pack, { actors, hints: HintGraphSchema.parse(hintFile), isHintFor }),
    'map.enemyTips': share([...FOES.map(f => f.title), SURPRISE_NOTES.mamuta.title], { has: isTold, name: title => title }),
    /* only one that comes above ground has a mark, and with it a card */
    'map.bossTips': share(BIG_ONES, { has: b => Object.keys(BIG_WAITS[b.id]).some(place => FOLDERS.has(place)), name: b => SURPRISE_NOTES[b.id].title, from: BIG_FROM }),
    'items.carried': share(['Ultra-spicy spray', 'Ultra-bitter spray', ...KIT.map(p => p.name)], { has: name => [...catalogue.items, ...catalogue.counters].some(i => i.label === name), name: name => name, from: 'The game’s own Items screen: the two sprays and the explorer’s kit' }),
    'items.equipment': share(KIT, { has: p => catalogue.inventoryLayouts.some(l => l.kind === 'slotGrid' && l.slots.some(s => s === p.id)), name: p => p.name, from: 'The pieces of the kit on the game’s own Items screen' }),
    'items.showOnMap': share(KIT, { has: p => kitGuide.some(e => e.item === p.id && (e.pins ?? []).length > 0), name: p => p.name }),
    'items.counts': shownAs(NUMBERS, 'The numbers on the game’s own screen, its screen of the area and its page at the end of a day'),
    'items.vitals': shownAs({ 'The captain’s health': /^Health$/, 'The other captain’s health': /^The other captain’s health$/ }, 'The two circles beside the faces on the game’s screen'),
    'missions.main': share(['The debt', ...CAVES, ...GROUND_TREASURES.map(t => t.name), 'What is asked once the debt is paid'], { has: name => catalogue.missions.some(m => m.group === 'main' && (m.title === name || (name === 'The debt' && m.id === DEBT_COUNTER))), name: name => name, from: 'The story’s own two goals, and the treasures and caves of the disc' }),
    'missions.optionalBosses': share(BIG_ONES, { has: b => catalogue.missions.some(m => m.group === 'side' && m.title === SURPRISE_NOTES[b.id].title), name: b => SURPRISE_NOTES[b.id].title, from: BIG_FROM }),
    'missions.requirements': share([...GROUND_TREASURES, ...AREAS.flatMap(a => a.caves)], { has: ({ id }) => [...TREASURE_NOTES, ...CAVE_NOTES].some(n => n.id === id), name: n => n.name, from: 'The weight of each treasure above ground, and what keeps him out of each cave, on the disc' }),
    'missions.collectibles': shownAs({ Treasures: /^Treasures$/, 'Pink flowers of Challenge Mode': /^Pink flowers$/ }, 'What the game counts of things to find'),
    'missions.results': share(RESULTS, { has: title => everyResult.includes(title), name: title => title, from: 'The game’s own High Scores screen' }),
    'ref.controls': written(pageOf('how_to_play').flatMap(e => e.rows ?? []).map(r => r.label ?? r.detail), [], 'The buttons the game’s program reads, and its page of the controls'),
    'ref.howToPlay': { have: pageOf('how_to_play').flatMap(e => e.notes ?? []).length + pageOf('colours').length },
    'ref.moves': written(titles('moves'), [], 'What the game’s own pages of the controls let one do'),
    'ref.people': share(['Captain Olimar', 'Louie', 'The ship', 'The president'], { has: name => titles('people').includes(name), name: name => name, from: 'Who is in the opening film and writes in the game’s own mail' }),
    'ref.onScreen': { have: ON_SCREEN.kind === 'onScreen' ? ON_SCREEN.callouts.length : 0, of: 9, from: 'What the game’s own code draws above ground before the story gives more' },
    'ref.waysOn': written(titles('way_on'), [], 'The kinds of gate, bridge, bag, block and clog the disc places, and what kills on the way'),
    'chat.knowsYourGame': written(['The place', 'His health', 'What he carries', 'The next step'], []),
    'chat.suggestions': { have: pikmin2Pack.catalogue.chips.length },
});

/* each kind of thing, and the pins it has: its group, or its own name */
const CARRIED_HOME = { 'Treasures above ground': /^treasures$/, Berries: /^berries$/, 'Treasures down the caves': /^cave treasures$/, 'Pellets on their flowers': /^pellets$/ };
const SPOTS = { 'The ship': /^The ship$/, Onions: /^Red Onion$/, Caves: new RegExp(`^${PIN_CATEGORIES.caves}$`), Gates: /^White gate$/, 'Bridges and ramps': /^(Ramp|Long bridge)$/, 'Paper bags': /^Paper bag$/, 'Seesaw blocks': /^Seesaw block$/, Clogs: /^Clog$/ };

export const ofTheMaps = (built: Built): Counts => {
    const pins = built.places.flatMap(p => p.map?.layers ?? []).flatMap(l => l.landmarks);
    const marked = (kinds: Readonly<Record<string, RegExp>>, from: string) => share(Object.entries(kinds), { has: ([, is]) => pins.some(p => is.test(p.category ?? '') || is.test(p.label)), name: ([name]) => name, from });
    const mapped = share([...AREAS.map(a => a.name), ...CAVES], { has: name => built.places.some(p => p.name === name && p.map !== undefined), name: name => name, from: DISC_PLACES });
    /* a treasure and a cave have a mark for each state of them, and the first is there till he has found it */
    const lying = pins.filter(p => p.category === 'treasures' && p.label === 'A treasure');
    const isMade = (folder: string, id: string): boolean => fs.existsSync(path.join(built.folder, folder, `${id}.webp`));
    const cards = readCards(built.folder);
    const mouths = pins.filter(p => p.category === 'caves' && p.label !== 'A cave');
    return {
        ...ofMaps(pikmin2Pack, built),
        'map.wholeMap': mapped,
        'map.everyArea': mapped,
        'map.items': marked(CARRIED_HOME, 'The kinds of thing to carry home that the disc places'),
        'map.pointsOfInterest': marked(SPOTS, 'The kinds of thing that stand still in an area on the disc and that he uses'),
        'map.clearsFound': share(lying, { has: p => p.collectedBy !== undefined, name: p => p.label }),
        'ref.peoplePictures': share(pageOf('people'), { has: e => e.icon !== undefined && isMade('icons', e.icon), name: e => e.title }),
        'ref.enemyStats': share(cards, { has: c => c.hp !== undefined, name: c => c.name, from: 'Every page of a creature' }),
        'ref.enemyDrops': share(cards.filter(c => !NO_BODY.includes(c.name)), { has: c => c.drops !== undefined, name: c => c.name, from: 'The pages of creatures whose body the disc has in its list of things to carry' }),
        'chat.roomThings': share(built.places.filter(p => p.map), { has: p => (p.map?.layers ?? []).some(l => (l.things ?? []).length > 0), name: p => p.name, from: 'The four areas of the disc' }),
        'map.exits': share(CAVES, { has: cave => mouths.some(m => m.label === cave), name: cave => cave, from: 'The mouths of the caves on the disc' }),
    };
};
export const ofTheMoments = (moments: readonly Pikmin2Raw[], built: Pick<Built, 'places'>): Counts => ofMoments(moments.map(raw => pikmin2State(raw, 1)), built, { all: KINDS, from: KINDS_FROM });
