import fs from 'node:fs';
import path from 'node:path';
import { ActorNotesFileSchema, HintGraphSchema, type ActorFacts, type HintGraph } from '@mabelguide/sdk';
import { ofMaps, ofMoments, ofPack, share, stepsOf, written, type Built, type Counts, type Step } from '../gamecube/fixtures/counted.js';
import hintFile from '../registry/games/pikmin-2/hints.json';
import { BIG_ONES, FOE_NAMES } from './creatures.js';
import { BIG_WAITS } from './guide/big-waits.js';
import { CAVE_NOTES } from './guide/cave-notes.js';
import { CREATURE_NOTES, creatureFacts, FOES, SURPRISE_NOTES } from './guide/creature-notes.js';
import { TREASURE_NOTES } from './guide/treasure-notes.js';
import { ON_SCREEN } from './guide/screen.js';
import { KIT, kitGuide } from './kit.js';
import { pikmin2Pack } from './pack.js';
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

/* best.test.ts holds the list to these */
const RESULTS = ['Days spent', 'Pikmin lost', 'Lost in battle', 'Left behind', 'Lost to fire', 'Lost to water', 'Lost to electricity', 'Lost to explosions', 'Lost to poison', 'Pikmin born', 'Red Pikmin born', 'Yellow Pikmin born', 'Blue Pikmin born', 'White Pikmin born', 'Purple Pikmin born', 'Time played'];

/* what Next says of a treasure is said of it in its area's chapter too: one hint is for both */
const isHintFor = ({ requires }: HintGraph['hints'][number], step: Step): boolean => {
    const wanted = requires?.flags ?? [];
    return stepsOf(pikmin2Pack).some(next => wanted.every(flag => JSON.stringify(next.when ?? null).includes(`"${flag}"`)) && (next.id === step.id || JSON.stringify(next.done) === JSON.stringify(step.done)));
};

export const ofThePack = (): Counts => ({
    ...ofPack(pikmin2Pack, { actors, hints: HintGraphSchema.parse(hintFile), isHintFor }),
    'map.wholeMap': written(AREAS.map(a => a.name), CAVES, DISC_PLACES),
    'map.everyArea': written(AREAS.map(a => a.name), CAVES, DISC_PLACES),
    'map.enemyTips': share([...FOES.map(f => f.title), SURPRISE_NOTES.mamuta.title], { has: isTold, name: title => title }),
    /* only one that comes above ground has a mark, and with it a card */
    'map.bossTips': share(BIG_ONES, { has: b => Object.keys(BIG_WAITS[b.id]).some(place => FOLDERS.has(place)), name: b => SURPRISE_NOTES[b.id].title, from: BIG_FROM }),
    'map.items': written(['Treasures above ground', 'Berries'], ['Treasures down the caves', 'Pellets on their flowers'], 'The kinds of thing to carry home that the disc places'),
    'map.pointsOfInterest': written(['The ship', 'Onions', 'Caves', 'Gates', 'Bridges and ramps', 'Paper bags', 'Seesaw blocks', 'Clogs'], [], 'The kinds of thing that stand still in an area on the disc and that he uses'),
    'items.carried': written(['Ultra-spicy spray', 'Ultra-bitter spray', ...KIT.map(p => p.name)], [], 'The game’s own Items screen: the two sprays and the explorer’s kit'),
    'items.equipment': written(KIT.map(p => p.name), [], 'The pieces of the kit on the game’s own Items screen'),
    'items.showOnMap': share(KIT, { has: p => kitGuide.some(e => e.item === p.id && (e.pins ?? []).length > 0), name: p => p.name }),
    'items.counts': written(
        ['The day', 'What is left of the day', 'The sublevel', 'Treasures', 'Treasures from this trip', 'Pokos', 'The debt', 'Pikmin outside', 'Pikmin at home', 'Leaves, buds and flowers at home', 'Sprays', 'Berries'],
        ['Pikmin with him', 'Pikmin lost'],
        'The numbers on the game’s own screen, its screen of the area and its page at the end of a day',
    ),
    'items.vitals': written(['The captain’s health', 'The other captain’s health'], [], 'The two circles beside the faces on the game’s screen'),
    'missions.main': written(['The debt', ...CAVES, ...GROUND_TREASURES.map(t => t.name)], ['What is asked once the debt is paid'], 'The story’s own two goals, and the treasures and caves of the disc'),
    'missions.optionalBosses': written(BIG_ONES.map(b => SURPRISE_NOTES[b.id].title), [], BIG_FROM),
    'missions.requirements': share([...GROUND_TREASURES, ...AREAS.flatMap(a => a.caves)], { has: ({ id }) => [...TREASURE_NOTES, ...CAVE_NOTES].some(n => n.id === id), name: n => n.name, from: 'The weight of each treasure above ground, and what keeps him out of each cave, on the disc' }),
    'missions.collectibles': written(['Treasures', 'Pink flowers of Challenge Mode'], [], 'What the game counts of things to find'),
    'missions.results': written(RESULTS, [], 'The game’s own High Scores screen'),
    'ref.controls': written(pageOf('how_to_play').flatMap(e => e.rows ?? []).map(r => r.label ?? r.detail), [], 'The buttons the game’s program reads, and its page of the controls'),
    'ref.howToPlay': { have: pageOf('how_to_play').flatMap(e => e.notes ?? []).length + pageOf('colours').length },
    'ref.moves': written(titles('moves'), [], 'What the game’s own pages of the controls let one do'),
    'ref.people': written(['Captain Olimar', 'Louie', 'The ship', 'The president'], [], 'Who is in the opening film and writes in the game’s own mail'),
    'ref.onScreen': { have: ON_SCREEN.kind === 'onScreen' ? ON_SCREEN.callouts.length : 0, of: 9, from: 'What the game’s own code draws above ground before the story gives more' },
    'ref.waysOn': written(titles('way_on'), [], 'The kinds of gate, bridge, bag, block and clog the disc places, and what kills on the way'),
    'chat.knowsYourGame': written(['The place', 'His health', 'What he carries', 'The next step'], []),
    'chat.suggestions': { have: pikmin2Pack.catalogue.chips.length },
});

export const ofTheMaps = (built: Built): Counts => {
    const pins = built.places.flatMap(p => p.map?.layers ?? []).flatMap(l => l.landmarks);
    /* a treasure and a cave have a mark for each state of them, and the first is there till he has found it */
    const lying = pins.filter(p => p.category === 'treasures' && p.label === 'A treasure');
    const isMade = (folder: string, id: string): boolean => fs.existsSync(path.join(built.folder, folder, `${id}.webp`));
    const cards = readCards(built.folder);
    const mouths = pins.filter(p => p.category === 'caves' && p.label !== 'A cave');
    return {
        ...ofMaps(pikmin2Pack, built),
        'map.clearsFound': share(lying, { has: p => p.collectedBy !== undefined, name: p => p.label }),
        'ref.peoplePictures': share(pageOf('people'), { has: e => e.icon !== undefined && isMade('icons', e.icon), name: e => e.title }),
        'ref.enemyStats': share(cards, { has: c => c.hp !== undefined, name: c => c.name, from: 'Every page of a creature' }),
        'ref.enemyDrops': share(cards.filter(c => !NO_BODY.includes(c.name)), { has: c => c.drops !== undefined, name: c => c.name, from: 'The pages of creatures whose body the disc has in its list of things to carry' }),
        'chat.roomThings': share(built.places.filter(p => p.map), { has: p => (p.map?.layers ?? []).some(l => (l.things ?? []).length > 0), name: p => p.name, from: 'The four areas of the disc' }),
        'map.exits': share(CAVES, { has: cave => mouths.some(m => m.label === cave), name: cave => cave, from: 'The mouths of the caves on the disc' }),
    };
};
export const ofTheMoments = (moments: readonly Pikmin2Raw[], built: Pick<Built, 'places'>): Counts => ofMoments(moments.map(raw => pikmin2State(raw, 1)), built, { all: KINDS, from: KINDS_FROM });
