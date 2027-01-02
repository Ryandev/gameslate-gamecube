import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { effectiveLandmarkKind, LocalManifestSchema, type ActorFacts, type Condition, type GamePack, type GameState, type HintGraph, type LocationMeta, type MapLayer, type RecordedCount, type ReferenceEntry } from '@mabelguide/sdk';

/*
 * How many of how many, for the support record of a GameCube game: what is the same in every one of
 * them. Tests only: nothing a player runs reads it. Each game's counted.fixtures.ts adds what is its own.
 *
 * - `ofPack`: map.nextMarked, items.details and whereToFind, missions.walkthrough and showOnMap,
 *   ref.controllerPicture, moveButtons, storySoFar, fillsInAsYouPlay and enemyWeaknesses, chat.hints
 * - `ofMaps`, from the maps a player's Mabel built: map.render, outline, hybrid, tilt3d, routes, rotate,
 *   heightShading and closeUp, and with a second floor map.floors and floorNames; items.gamePictures
 * - `ofMoments`, from memory recorded in running games: map.playerPosition, playerHeading, enemies and
 *   enemyHealthBars
 */

/* with more missing than this the first ten are named */
const ALL_NAMED = 120;
const FIRST_NAMED = 10;

export type Counts = Record<string, RecordedCount>;

/* "Steel Crate (2)" for the second of a name */
function numbered(names: readonly string[]): string[] {
    const met = new Map<string, number>();
    return names.map(name => {
        const nth = (met.get(name) ?? 0) + 1;
        met.set(name, nth);
        return nth === 1 ? name : `${name} (${nth})`;
    });
}

/** So many of so many, and the names of those it lacks. `from` is where the game's own total comes from. */
export function share<T>(all: readonly T[], { has, name, from }: { readonly has: (one: T) => boolean; readonly name: (one: T) => string; readonly from?: string }): RecordedCount {
    const names = numbered(all.map(name));
    const missing = all.flatMap((one, i) => (has(one) ? [] : [names[i] ?? '']));
    const told = missing.length > ALL_NAMED ? missing.slice(0, FIRST_NAMED) : missing;
    return { have: all.length - missing.length, of: all.length, ...(from === undefined ? {} : { from }), ...(told.length > 0 ? { missing: told } : {}) };
}

/** A list written out: what of it the app has, and what not. */
export const written = (has: readonly string[], hasNot: readonly string[], from?: string): RecordedCount =>
    share([...has, ...hasNot], { has: one => has.includes(one), name: one => one, ...(from === undefined ? {} : { from }) });

const titled = ({ title }: { readonly title: string }): string => title;
const pagesOf = ({ catalogue }: GamePack, wanted: 'controls' | 'moves' | 'people' | 'story'): ReferenceEntry[] =>
    (catalogue.manual?.sections ?? []).flatMap(section => {
        if (section.kind !== wanted) return [];
        const entriesOf = (id: string | undefined): ReferenceEntry[] => catalogue.reference.find(r => r.id === id)?.entries ?? [];
        return section.kind === 'story' ? entriesOf(section.soFar) : entriesOf('ref' in section ? section.ref : undefined);
    });

export interface Step {
    readonly id: string;
    readonly title: string;
    readonly done?: Condition | undefined;
    readonly when?: Condition | undefined;
    readonly pinId?: string | undefined;
}
export const stepsOf = ({ catalogue }: GamePack): Step[] => (catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps);

export interface PackFacts {
    readonly actors: Readonly<Record<string, ActorFacts>>;
    readonly hints: HintGraph;
    /** whether one of the hints is the step's */
    readonly isHintFor: (hint: HintGraph['hints'][number], step: Step) => boolean;
}

export function ofPack(pack: GamePack, { actors, hints, isHintFor }: PackFacts): Counts {
    const steps = stepsOf(pack);
    const { items, itemGuide = [], missions } = pack.catalogue;
    const guide = new Map(itemGuide.map(e => [e.item, e]));
    const pages = Object.values(actors).filter(a => a.name !== undefined);
    const waiting = [
        ...[...pagesOf(pack, 'story'), ...pagesOf(pack, 'people')].map(e => ({ name: e.title, waits: e.revealWhen !== undefined })),
        ...pages.map(a => ({ name: a.name ?? '', waits: a.seenWhen !== undefined })),
    ];
    const ofItems: Counts = items.length === 0 ? {} : {
        'items.details': share(items, { has: i => guide.get(i.id)?.summary !== undefined, name: i => i.label }),
        'items.whereToFind': share(items, { has: i => guide.get(i.id)?.where !== undefined || i.source !== undefined, name: i => i.label }),
    };
    const moves = pagesOf(pack, 'moves');
    return {
        ...ofItems,
        ...(moves.length === 0 ? {} : { 'ref.moveButtons': share(moves, { has: m => (m.sequence ?? []).length > 0, name: titled }) }),
        'map.nextMarked': share(steps, { has: s => s.pinId !== undefined, name: titled }),
        'missions.walkthrough': share(steps, { has: s => s.done !== undefined, name: titled }),
        'missions.showOnMap': share([...steps.map(s => ({ title: s.title, opens: s.pinId !== undefined })), ...missions.map(m => ({ title: m.title, opens: m.pins !== undefined }))], { has: r => r.opens, name: titled }),
        'ref.controllerPicture': share(pagesOf(pack, 'controls').flatMap(e => e.rows ?? []), { has: r => (r.buttons ?? []).length > 0, name: r => r.label ?? r.detail }),
        'ref.storySoFar': share(pagesOf(pack, 'story'), { has: e => e.revealWhen !== undefined, name: titled }),
        'ref.fillsInAsYouPlay': share(waiting, { has: w => w.waits, name: w => w.name }),
        'ref.enemyWeaknesses': share(pages, { has: a => a.tip !== undefined, name: a => a.name ?? '' }),
        'chat.hints': share(steps, { has: s => hints.hints.some(h => isHintFor(h, s)), name: titled }),
    };
}

/** What a player's Mabel built of one game. */
export interface Built {
    readonly folder: string;
    readonly places: readonly (LocationMeta & { readonly id: string })[];
}
export function readBuilt(maps: string, gameId: string): Built {
    const folder = path.join(maps, gameId);
    const { locations } = LocalManifestSchema.parse(JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8')));
    return { folder, places: Object.entries(locations).map(([id, place]) => ({ ...place, id })) };
}

/* "Level 3", "1F" and "Part 2" say which one, not what it is */
const isNumberedFloor = (name: string): boolean => /\b(\d+F?|[1-9]\w*)$/.test(name);
const sameFloor = (one: MapLayer, other: MapLayer): boolean => JSON.stringify([one.rooms, one.yRange]) === JSON.stringify([other.rooms, other.yRange]);

type Place = Built['places'][number];
/* A way out to a place with a map opens that map at a tap and offers no route; calibration points are never drawn. */
const hasRoutable = ({ map }: Place, places: readonly Place[]): boolean =>
    (map?.layers ?? []).some(layer => layer.landmarks.some(pin => {
        const kind = effectiveLandmarkKind(pin);
        const to = pin.opensPlace ?? pin.area;
        return kind !== 'calibration' && !(kind === 'exit' && places.some(p => p.id === to && p.map));
    }));

export function ofMaps(pack: GamePack, { folder, places }: Built): Counts {
    const drawings = places.flatMap(place => (place.map?.layers ?? []).map(layer => ({ place, layer, file: path.basename(layer.svg, '.svg') })));
    const name = ({ place, layer }: (typeof drawings)[number]): string => (layer.name.startsWith(place.name) ? layer.name : `${place.name}: ${layer.name}`);
    const holds = (...file: string[]) => fs.existsSync(path.join(folder, ...file));
    const hasPicture = ({ file }: (typeof drawings)[number]) => holds('maps', `${file}.webp`);
    const floored = places.filter(p => (p.map?.layers ?? []).length > 1);
    const floors = drawings.filter(d => floored.includes(d.place));
    const ofFloors: Counts = floored.length === 0 ? {} : {
        'map.floors': share(floored, { has: ({ map }) => (map?.layers ?? []).every((one, i, all) => !all.slice(i + 1).some(other => sameFloor(one, other))), name: p => p.name }),
        'map.floorNames': share(floors, { has: d => !isNumberedFloor(d.layer.name), name }),
    };
    const { items, itemGuide = [] } = pack.catalogue;
    const iconOf = new Map(itemGuide.map(e => [e.item, e.icon]));
    const ofItems: Counts = items.length === 0 ? {} : {
        'items.gamePictures': share(items, { has: i => holds('icons', `${i.icon ?? iconOf.get(i.id) ?? i.id}.webp`), name: i => i.label }),
    };
    return {
        ...ofFloors,
        ...ofItems,
        'map.render': share(drawings, { has: hasPicture, name }),
        'map.outline': share(drawings, { has: d => holds('maps', `${d.file}.svg`), name }),
        'map.hybrid': share(drawings, { has: hasPicture, name }),
        'map.tilt3d': share(drawings, { has: d => holds('meshes', `${d.file}.bin`), name }),
        /* drawings of a place with a pin: the line there is straight, from him to the pin, and no way he can walk */
        'map.routes': share(drawings, { has: ({ place }) => hasRoutable(place, places), name }),
        'map.rotate': share(drawings, { has: d => !('camera' in d.layer), name }),
        'map.heightShading': share(drawings, { has: d => holds('maps', `${d.file}.heights.bin`), name }),
        'map.closeUp': share(drawings.filter(hasPicture), { has: d => d.layer.closeUp !== undefined, name }),
    };
}

/** The memory of running games, a file a moment (`.bin`, or packed `.gz`), in the folder's one of that game. */
export function momentsIn<T>(folder: string, gameId: string, read: (memory: Uint8Array) => T | null): T[] {
    const own = path.join(folder, gameId);
    return fs.readdirSync(own).sort().flatMap(file => {
        const bytes = fs.readFileSync(path.join(own, file));
        const moment = read(new Uint8Array(file.endsWith('.gz') ? zlib.gunzipSync(bytes) : bytes));
        return moment === null ? [] : [moment];
    });
}

export interface Kinds {
    /** every ordinary kind the game has, by the name its mark says */
    readonly all: readonly string[];
    readonly from: string;
}

export function ofMoments(states: readonly GameState[], { places }: Pick<Built, 'places'>, { all, from }: Kinds): Counts {
    const stood = states.filter(s => s.position !== undefined);
    const at = new Set(stood.map(s => s.locationId));
    const turned = new Set(stood.filter(s => s.position?.headingDeg !== undefined).map(s => s.locationId));
    const mapped = places.filter(p => p.map !== undefined);
    const met = states.flatMap(s => s.enemies ?? []);
    const live = all.filter(kind => met.some(e => e.label === kind));
    const named = { name: (p: LocationMeta): string => p.name };
    return {
        'map.playerPosition': share(mapped, { has: p => at.has(p.id), ...named }),
        'map.playerHeading': share(mapped.filter(p => at.has(p.id)), { has: p => turned.has(p.id), ...named }),
        'map.enemies': share(all, { has: kind => live.includes(kind), name: kind => kind, from }),
        'map.enemyHealthBars': share(live, { has: kind => met.some(e => e.label === kind && e.health !== undefined), name: kind => kind }),
    };
}

/** The record's own numbers for the same marks. */
export const recorded = (features: Readonly<Record<string, { readonly count?: RecordedCount | undefined } | undefined>>, counts: Counts) =>
    Object.fromEntries(Object.keys(counts).map(id => [id, features[id]?.count]));
