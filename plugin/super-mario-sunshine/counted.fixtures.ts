import { HintGraphSchema, type HintGraph } from '@mabelguide/sdk';
import { ofMaps, ofMoments, ofPack, share, stepsOf, written, type Built, type Counts, type Step } from '../gamecube/fixtures/counted.js';
import hintFile from '../registry/games/super-mario-sunshine/hints.json';
import { creatureFacts, NO_MARK, PAGES } from './guide/creature-notes.js';
import { sideMissions } from './guide/missions.js';
import { nextFlag } from './guide/next.js';
import { catalogue, sunshinePack } from './pack.js';
import { sunshineState, type SunshineRaw } from './source.js';
import { ON_SCREEN, SOMETIMES } from './guide/screen.js';
import { PLACES } from './stages.js';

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

export const ofThePack = (): Counts => ({
    ...ofPack(sunshinePack, { actors, hints: HintGraphSchema.parse(hintFile), isHintFor }),
    'map.wholeMap': written(PLACES.map(p => p.name), [], DISC_PLACES),
    'map.everyArea': written(PLACES.map(p => p.name), [], DISC_PLACES),
    /* each waits under "?" until the save says he was there, though its ground can be looked at */
    'map.secretAreasHidden': written(PLACES.filter(p => /-secret-\d$/.test(p.id)).map(p => p.name), [], 'The secret courses of the disc'),
    'map.enemyTips': share(KINDS, { has: name => isMarked(name) && isTold(name), name: name => name }),
    'map.bossTips': share(BOSSES, { has: name => isMarked(name) && isTold(name), name: name => name, from: BOSSES_FROM }),
    'map.items': written(['Shine Sprites that lie in a place', 'Blue Coins', 'Red Coins'], ['Shine Sprites a fight, a race or 100 coins brings out', 'Gold coins', 'Extra lives', 'Fruit'], 'The kinds of thing to take up that the disc’s scenes place or bring out'),
    'map.pointsOfInterest': written(['Nozzle boxes', 'Yoshi eggs', 'The blue coin trader', 'Manholes', 'Cannons that fire him'], ['Springs'], 'The kinds of thing that stand still in the disc’s scenes and that he uses'),
    'items.carried': written(catalogue.items.map(i => i.label), [], 'The nozzles in the game’s program that a player gets, and Yoshi'),
    'items.equipment': written(['The nozzle in use', 'The one X changes to', 'Yoshi'], [], 'What the game’s own box at the bottom right shows of it'),
    'items.counts': written(['Shine Sprites', 'Blue Coins', 'Lives', 'Coins', 'Red Coins', 'The episode'], ['The clock of a race or a secret course'], 'The numbers on the game’s own screen and its pause'),
    'items.vitals': written(['Health, which is air under water', 'Water', 'Yoshi’s juice'], [], 'The gauges of his own on the game’s screen'),
    'items.showOnMap': share(catalogue.items.filter(i => i.label !== 'Squirt Nozzle'), { has: i => (catalogue.itemGuide ?? []).some(e => e.item === i.id && (e.pins ?? []).length > 0), name: i => i.label }),
    'missions.main': written(catalogue.missions.filter(m => m.group === 'main').map(m => m.title), ['The plaza’s own steps'], 'The steps the save keeps of the story: seven courses, the mountain and the plaza between them'),
    'missions.requirements': share(asking, { has: a => a.says, name: a => a.name, from: 'What the disc puts behind a red or grey box, or orange slime' }),
    'missions.collectibles': written(['Shine Sprites', 'Blue Coins'], [], 'What the save keeps of things to find'),
    'missions.progress': share(counting, { has: m => m.progress !== undefined, name: m => m.title, from: 'The quests with a count: blue coins to trade, 100 coins in a place, eight red coins' }),
    'missions.results': written(['The three races', 'The crates', 'The most coins in each place'], [], 'The results the save keeps'),
    'ref.waysOn': written(titles('ways_on'), ['Bricks that break', 'Stones that push out of a cliff', 'Panels in the hotel’s walls that turn or break'], 'What the disc’s scenes put in his way'),
    'ref.onScreen': written([...(ON_SCREEN.kind === 'onScreen' ? ON_SCREEN.callouts.map(c => c.label) : []), ...SOMETIMES.entries.map(e => e.title)], ['Balloons still to burst', 'A bubble with somebody’s words'], 'What the game’s own code draws over a place'),
    'ref.controls': written(['Control Stick', 'C-Stick', 'A Button', 'B Button', 'X Button', 'Y Button', 'Z Button', 'L Button', 'R Button', 'START'], ['Control Pad'], 'Every button and stick of the pad'),
    'ref.howToPlay': { have: pageOf('how_to_play').flatMap(e => e.notes ?? []).length },
    'ref.moves': { have: titles('moves').length },
    'ref.people': written(titles('people'), [], 'Who speaks or is spoken of in the game’s own films, and its two peoples'),
    'chat.knowsYourGame': written(['The place', 'His health', 'What he carries', 'The next step'], []),
    'chat.suggestions': { have: catalogue.chips.length },
});

/* a fight's stage, the depths, and two courses of blocks and pins: nothing there is worked by hand */
const NOTHING_TO_USE: readonly string[] = ['bianco-arena', 'corona-arena', 'noki-arena', 'noki-depths', 'noki-secret-2', 'plaza-secret-1', 'plaza-secret-2'];

export const ofTheMaps = (built: Built): Counts => {
    const pins = built.places.flatMap(p => (p.map?.layers ?? []).flatMap(l => l.landmarks));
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
        'map.clearsFound': share(lying, { has: p => p.collectedBy !== undefined, name: p => p.label }),
        'map.stairLinks': share(between, { has: b => b.isTagged, name: b => b.name }),
        'chat.roomThings': share(built.places.filter(p => !NOTHING_TO_USE.includes(p.id)).flatMap(p => p.map?.layers ?? []), { has: l => (l.things ?? []).length > 0, name: l => l.name, from: 'The floors of the places where the disc’s scenes put something to use' }),
        'map.lockedDoors': written(['Double doors', 'Orange slime', 'Great fruit in a pipe'].filter(label => pins.some(p => p.label === label && p.context !== undefined)), [], 'What the disc’s scenes shut a way with'),
        'map.exits': share(PLACES.slice(1), { has: place => pins.some(p => p.opensPlace === place.id), name: p => p.name, from: 'The ways in the disc’s scenes; every place but the first has one' }),
    };
};
export const ofTheMoments = (moments: readonly SunshineRaw[], built: Pick<Built, 'places'>): Counts => ofMoments(moments.map(raw => sunshineState(raw, 1)), built, { all: KINDS, from: KINDS_FROM });
