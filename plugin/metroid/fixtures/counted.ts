import { LocationMetaSchema, type AssetOutput, type Catalogue, type CatalogueMission, type MapLayer, type NavGraph, type RecordedCount, type WalkthroughStep } from '@mabelguide/sdk';
import type { CreatureWords } from '../log/creature-pages.js';

/*
 * How many of each thing the two games have and how many of them the pack does: the numbers support.json
 * gives where the sdk's own count can't. What the disc says is asked of the disc.
 */

/* with more missing than this the first ten are named */
const ALL_NAMED = 120;
const FIRST_NAMED = 10;

/* "Blue door (2)" for the second of a name */
function numbered(names: readonly string[]): string[] {
    return names.map((name, i) => {
        const nth = names.slice(0, i + 1).filter(other => other === name).length;
        return nth === 1 ? name : `${name} (${nth})`;
    });
}

interface Share<T> {
    readonly has: (one: T) => boolean;
    readonly name: (one: T) => string;
    /** where the game's own total comes from */
    readonly from?: string;
}

/** So many of so many, and the names of those it lacks. */
export function share<T>(all: readonly T[], { has, name, from }: Share<T>): RecordedCount {
    const names = numbered(all.map(name));
    const missing = all.flatMap((one, i) => (has(one) ? [] : [names[i] ?? '']));
    const told = missing.length > ALL_NAMED ? missing.slice(0, FIRST_NAMED) : missing;
    return { have: all.length - missing.length, of: all.length, ...(from === undefined ? {} : { from }), ...(told.length > 0 ? { missing: told } : {}) };
}

export const every = (count: number, from?: string): RecordedCount => ({ have: count, of: count, ...(from === undefined ? {} : { from }) });

/** A list written out: what of it the app has, and what not. */
export const written = (has: readonly string[], hasNot: readonly string[], from?: string): RecordedCount =>
    share([...has, ...hasNot], { has: one => has.includes(one), name: one => one, ...(from === undefined ? {} : { from }) });

/** One drawing: a floor of a world. */
export interface Drawing {
    readonly world: string;
    readonly floor: string;
}

/** What is written down of a game beside its pack. */
export interface CountedGame {
    readonly catalogue: Catalogue;
    readonly creatures: readonly CreatureWords[];
    readonly drawings: readonly Drawing[];
    /** the worlds drawn a level at a time, with the rest of them left out */
    readonly inLevels: readonly string[];
    readonly lists: readonly string[];
    readonly cast: readonly string[];
    readonly obstacles: readonly string[];
    readonly numbers: readonly string[];
    readonly onScreen: readonly string[];
    readonly moves: readonly string[];
    readonly spots: { readonly marked: readonly string[]; readonly not: readonly string[] };
    /** the items Samus starts with, or is given with nothing to pick up */
    readonly given: readonly string[];
}

const LOG_BOOK = 'The scans of the log book on the disc, and the creatures they are of';
const WORLDS = 'The worlds on the disc, without the ones of the credits and of several players';
const OWN_SCREENS = 'The pause screen of the game and what it draws on the visor';
const PAD = 'The buttons of the controller and what they do in the game';
/** The controller both games are played with. */
export const BUTTONS = ['Control Stick', 'C-Stick', 'D-pad', 'A', 'B', 'X', 'Y', 'Z', 'L', 'R', 'Start'];
const title = ({ title: text }: { readonly title: string }): string => text;

const stepsOf = (catalogue: Catalogue): readonly WalkthroughStep[] => (catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps);
/* a quest's found row is the same quest again */
const questsOf = (catalogue: Catalogue): readonly CatalogueMission[] => catalogue.missions.filter(m => m.section !== 'Found');

const creatureName = (c: CreatureWords): string => c.title ?? c.of.join(', ');
const none = <T>(all: readonly T[], name: (one: T) => string, from?: string): RecordedCount => share(all, { has: () => false, name, ...(from === undefined ? {} : { from }) });

function mapCounts({ drawings, inLevels, creatures, spots, catalogue }: CountedGame): Record<string, RecordedCount> {
    const worlds = [...new Set(drawings.map(d => d.world))];
    const ordinary = creatures.filter(c => c.isBoss === undefined);
    const bosses = creatures.filter(c => c.isBoss === true);
    const drawing = (d: Drawing): string => `${d.world}: ${d.floor}`;
    const steps = stepsOf(catalogue);
    return {
        'map.render': every(drawings.length),
        'map.outline': every(drawings.length),
        'map.hybrid': none(drawings, drawing),
        'map.tilt3d': every(drawings.length),
        'map.rotate': every(drawings.length),
        'map.heightShading': none(drawings, drawing),
        'map.floors': every(worlds.length),
        'map.floorNames': share(drawings, { has: d => !/\d$/.test(d.floor), name: drawing }),
        'map.wholeMap': share(worlds, { has: w => !inLevels.includes(w), name: w => w, from: WORLDS }),
        'map.overworld': none(worlds, w => w, WORLDS),
        'map.everyArea': every(worlds.length, WORLDS),
        'map.areaNames': none(drawings, drawing),
        'map.closeUp': none(drawings, drawing),
        'map.fogOfWar': every(drawings.length),
        'map.enemies': none(ordinary, creatureName, LOG_BOOK),
        'map.enemyTips': none(ordinary, creatureName),
        'map.bosses': none(bosses, creatureName, LOG_BOOK),
        'map.bossPictures': none(bosses, creatureName, LOG_BOOK),
        'map.bossTips': none(bosses, creatureName, LOG_BOOK),
        'map.pointsOfInterest': written(spots.marked, spots.not, 'What the script of the rooms on the disc puts there to use'),
        'map.nextMarked': share(steps, { has: s => s.pinId !== undefined, name: title }),
        'map.routes': every(drawings.length),
    };
}

function itemCounts({ catalogue, given, numbers }: CountedGame): Record<string, RecordedCount> {
    const { items } = catalogue;
    const guide = new Map((catalogue.itemGuide ?? []).map(e => [e.item, e]));
    const label = (i: { readonly label: string }): string => i.label;
    return {
        'items.carried': every(items.length, 'The list of items the game keeps for Samus'),
        'items.equipment': written([], ['The beam in hand', 'The visor in use', 'The suit worn'], OWN_SCREENS),
        'items.counts': every(numbers.length, 'What the game itself counts on its screens'),
        'items.vitals': written(['Energy', 'Ammo of the beam, missiles and bombs'], ['How near danger is'], OWN_SCREENS),
        'items.gamePictures': share(items, { has: i => i.icon !== undefined, name: label }),
        'items.details': share(items, { has: i => guide.get(i.id)?.summary !== undefined, name: label }),
        'items.whereToFind': share(items, { has: i => guide.get(i.id)?.where !== undefined, name: label }),
        'items.showOnMap': share(
            items.filter(i => !given.includes(i.id)),
            { has: i => guide.get(i.id)?.pinId !== undefined, name: label },
        ),
    };
}

function missionCounts({ catalogue, lists }: CountedGame): Record<string, RecordedCount> {
    const steps = stepsOf(catalogue);
    const quests = questsOf(catalogue);
    /* a quest left behind has its place's needs in words of its own text */
    const asking = [...steps.filter(s => s.needs !== undefined), ...quests.filter(q => q.needsText !== undefined)];
    return {
        'missions.main': { have: catalogue.walkthrough?.chapters.length ?? 0 },
        'missions.walkthrough': share(steps, { has: s => s.done !== undefined, name: title }),
        'missions.requirements': every(asking.length, 'The doors on the disc: what each on the way asks for'),
        'missions.collectibles': every(lists.length, 'What the game itself counts as found'),
        'missions.showOnMap': share<WalkthroughStep | CatalogueMission>([...steps, ...quests], {
            has: one => ('pinId' in one && one.pinId !== undefined) || ('pins' in one && one.pins !== undefined),
            name: title,
        }),
        'missions.results': written([], ['The time played', 'The percent found'], 'The screens of a finished game'),
    };
}

function referenceCounts({ creatures, cast, obstacles, onScreen, moves, catalogue }: CountedGame): Record<string, RecordedCount> {
    return {
        'ref.controls': written([], BUTTONS, PAD),
        'ref.onScreen': written([], onScreen, OWN_SCREENS),
        'ref.howToPlay': { have: 0 },
        'ref.moves': written([], moves, 'What the item pages and the running game have her do'),
        'ref.enemyWeaknesses': every(creatures.length),
        'ref.people': written([], cast, 'Who the log book and the story on the disc tell of by name'),
        'ref.fillsInAsYouPlay': every(creatures.length),
        'chat.knowsYourGame': every(4),
        'chat.suggestions': { have: 0 },
        'chat.hints': none(stepsOf(catalogue), title),
        'ref.waysOn': written([], obstacles, 'What the script and the ground of the rooms on the disc put in the way'),
    };
}

/** What the pack alone settles, by the feature of the support list. */
export const ofPack = (game: CountedGame): Record<string, RecordedCount> => ({ ...mapCounts(game), ...itemCounts(game), ...missionCounts(game), ...referenceCounts(game) });

/** One world as Build makes it. */
export interface BuiltWorld {
    readonly name: string;
    readonly layers: readonly MapLayer[];
    readonly graphs: readonly NavGraph[];
}

export const builtWorld = (name: string, out: readonly AssetOutput[]): BuiltWorld => ({
    name,
    layers: out.flatMap(o => (o.kind === 'location' ? (LocationMetaSchema.parse(o.location).map?.layers ?? []) : [])),
    graphs: out.flatMap(o => (o.kind === 'nav' ? [o.graph] : [])),
});

/* a door and what it is once she can open it are two pins of one thing, as a portal is before and after she knows */
const thing = (id: string): string => id.replace(/_(open|known)$/, '');

/** What only the built maps settle. */
export function ofMaps(worlds: readonly BuiltWorld[], given: { readonly rooms: number; readonly listed: number; readonly unlisted: string; readonly hidden: number }): Record<string, RecordedCount> {
    const pins = worlds.flatMap(w => w.layers.flatMap(l => l.landmarks.map(p => ({ ...p, key: `${w.name} ${thing(p.id)}` }))));
    const count = (...categories: readonly string[]): number => new Set(pins.filter(p => categories.includes(p.category ?? '')).map(p => p.key)).size;
    const picked = new Set(pins.filter(p => p.collectedBy !== undefined).map(p => p.key)).size;
    const offFloor = worlds.flatMap(w => w.graphs.flatMap(g => g.links.filter(l => l.toLayer !== undefined)));
    const left = given.rooms - given.listed;
    return {
        'map.items': every(picked, 'The pickups in the script of the rooms on the disc'),
        'map.clearsFound': every(picked),
        'map.exits': every(count('elevators', 'portals'), 'The elevators and portals on the disc'),
        'map.stairLinks': every(offFloor.length),
        'map.lockedDoors': every(count('locked-doors'), 'The doors on the maps of the disc that ask for more than a beam'),
        'map.secretAreasHidden': every(given.hidden, 'The rooms the Map Stations of the game leave out'),
        'map.roomsLeft': {
            have: given.listed,
            of: given.rooms,
            ...(left > 0 ? { missing: Array.from({ length: Math.min(left, FIRST_NAMED) }, (_, i) => `${given.unlisted}: room ${i + 1}`) } : {}),
        },
    };
}

/** Where a recorded state has Samus stand, and the way she faces. */
export const ofStates = (drawnWorlds: readonly string[], seen: ReadonlySet<string>): Record<string, RecordedCount> => ({
    'map.playerPosition': share(drawnWorlds, { has: w => seen.has(w), name: w => w }),
    'map.playerHeading': every(seen.size),
});
