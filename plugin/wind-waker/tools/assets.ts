import { isCoreInput, type AssetList, type AssetOutput, type InputFile } from '@gameslate/sdk';
import type { AssetExtractor } from '@gameslate/sdk/plugin';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { readArchive } from '../../gamecube/rarc.js';
import { getPlace, mapRoomId, placeId, TWW_SEA_LOADING, TWW_SEA_STAGE } from '../places.js';
import { TWW_SEA_ROOMS, TWW_STAGES } from '../stages.js';
import { parseDzb } from './dzb.js';
import { parseActors, stageChestRoom, type ActorEntry } from './actors.js';
import { parseExits, parseFloors, parseStageSaveTable, parseStageType, type ExitDestination, type FloorEntry } from './dzx.js';
import { buildIcons } from './icons.js';
import { greatSeaMap, partsMap, sectorMap, stageFloors, stageMap, type BuiltMap, type RoomData } from './maps.js';
import { actorPins } from './pins.js';

/*
 * The Wind Waker's maps, built in the core's sandbox from the player's own disc image (the US
 * disc's first revision, the build the pack reads): each stage's rooms and each Great Sea
 * sector's island from their collision, and the sea chart. Nothing here is committed: the
 * floorplans, their affines and the exits' positions are the disc's (data-licensing.md).
 */

export const TWW_DISC_BUILD = 'GZLE01.00';
const STAGE_DIR = 'res/Stage/';
const ROOM_ARC = /^Room(\d+)\.arc$/i;
const STAGE_ARC = /^Stage\.arc$/i;
const MAP = 'map.';
/* the menus' pictures: one asset, a few dozen small textures from one archive */
export const ICONS_ASSET = 'icons';
const DISC_EXTENSIONS = /\.(iso|gcm)$/i;
/* stages only a cutscene shows, whose rooms have no ground to draw: the ride on the pirate ship
 * (found when the whole disc's build refused it, 2026-12-14) */
const CUTSCENE_STAGES: ReadonlySet<string> = new Set(['A_umikz']);

/** The build id of a file that's a GameCube disc image; undefined for any other file the player's
 * folder holds (a save, another console's image, Dolphin's compressed RVZ). */
function discBuildId(file: InputFile): string | undefined {
    if (isCoreInput(file.name) || !DISC_EXTENSIONS.test(file.name)) return undefined;
    return findBuildId(file);
}

export function findDisc(inputs: readonly InputFile[]): InputFile | undefined {
    return inputs.find(f => discBuildId(f) === TWW_DISC_BUILD);
}

/* the sea's rooms that are no sector: -1 keeps the room Link left from, 0 is the open sea */
const SEA_KEEP_ROOM = -1;
const SEA_OPEN_ROOM = 0;

/* Where an exit leads, by place name: a sea exit with no sector lands on the Great Sea. */
export function placeOfExit(dest: ExitDestination): string {
    if (dest.stage === TWW_SEA_STAGE && (dest.room === SEA_KEEP_ROOM || dest.room === SEA_OPEN_ROOM)) {
        return TWW_SEA_LOADING.name;
    }
    return getPlace(dest.stage, dest.room).name;
}

/** Each map the disc can build, by location id: a stage alone in its place, or a sea sector. */
type MapSpec =
    | { kind: 'stage'; locationId: string; name: string; stage: string }
    | { kind: 'parts'; locationId: string; name: string; stages: string[] }
    | { kind: 'sector'; locationId: string; name: string; room: number }
    | { kind: 'sea'; locationId: string; name: string };

function stageRooms(disc: GcDisc, stage: string): Array<{ room: number; path: string }> {
    const dir = `${STAGE_DIR}${stage}/`;
    const rooms: Array<{ room: number; path: string }> = [];
    for (const path of disc.files.keys()) {
        if (!path.startsWith(dir)) continue;
        const m = ROOM_ARC.exec(path.slice(dir.length));
        if (m?.[1] === undefined) continue;
        const room = Number(m[1]);
        const twin = rooms.find(r => r.room === room);
        if (twin) throw new Error(`${stage} has room ${room} twice (${twin.path}, ${path})`);
        rooms.push({ room, path });
    }
    return rooms.sort((a, b) => a.room - b.room);
}

/** The maps to list: every place the disc has rooms for (a stage, or the stages sharing one: the
 * Savage Labyrinth's three), every sector, and the whole sea. */
export function mapSpecs(disc: GcDisc): { specs: MapSpec[]; notes: string[] } {
    const byPlace = new Map<string, { name: string; stages: string[] }>();
    for (const [stage, name] of Object.entries(TWW_STAGES)) {
        const id = placeId(name);
        const place = byPlace.get(id) ?? { name, stages: [] };
        place.stages.push(stage);
        byPlace.set(id, place);
    }
    const specs: MapSpec[] = [];
    const notes: string[] = [];
    for (const [locationId, { name, stages }] of byPlace) {
        const [stage] = stages;
        if (stage === undefined) continue;
        if (stages.length > 1) {
            if (stages.every(s => !stageRooms(disc, s).length)) notes.push(`${name}: no rooms on the disc, so no map`);
            else specs.push({ kind: 'parts', locationId, name, stages });
            continue;
        }
        if (CUTSCENE_STAGES.has(stage)) notes.push(`${name}: a cutscene's stage, no ground to draw`);
        else if (!stageRooms(disc, stage).length) notes.push(`${name}: no rooms on the disc, so no map`);
        else specs.push({ kind: 'stage', locationId, name, stage });
    }
    const seaRooms = new Set(stageRooms(disc, TWW_SEA_STAGE).map(r => r.room));
    TWW_SEA_ROOMS.forEach((name, i) => {
        if (seaRooms.has(i + 1)) specs.push({ kind: 'sector', locationId: placeId(name), name, room: i + 1 });
    });
    if (seaRooms.size) specs.push({ kind: 'sea', locationId: TWW_SEA_LOADING.id, name: TWW_SEA_LOADING.name });
    return { specs, notes };
}

/** A stage's floors (stage.dzs's FLOR; none for a stage of one floor), its type and save table
 * (STAG), and the actors its own file places (its chests are in TRES, each naming its room). */
interface StageInfo {
    floors: FloorEntry[];
    type: number;
    saveTable: number;
    actors: ActorEntry[];
}

function stageInfo(disc: GcDisc, stage: string): StageInfo {
    const dir = `${STAGE_DIR}${stage}/`;
    const path = [...disc.files.keys()].find(p => p.startsWith(dir) && STAGE_ARC.test(p.slice(dir.length)));
    if (path === undefined) throw new Error(`${stage} has no stage archive`);
    const dzs = readArchive(disc.read(path)).get('dzs/stage.dzs');
    if (!dzs) throw new Error(`${stage}'s stage archive has no stage.dzs`);
    return { floors: parseFloors(dzs), type: parseStageType(dzs), saveTable: parseStageSaveTable(dzs), actors: parseActors(dzs) };
}

/** A room's collision, exits and pins (its own actors, and the chests its stage's file places in
 * it); `ofFloors`: its stage's FLOR gives the floors; `pinRoom`: the room as the map numbers it,
 * for its pins' ids (a part of the Savage Labyrinth's). */
function readRoom(disc: GcDisc, { room, path }: { room: number; path: string }, stage: StageInfo, ofFloors = false, pinRoom = room): RoomData {
    const files = readArchive(disc.read(path));
    const dzb = files.get('dzb/room.dzb');
    const dzr = files.get('dzr/room.dzr');
    /* a room's own FLOR overrides its stage's (getFloorInfo_WithRoom); on the US disc only a sea
     * sector has one (2026-12-15), and the floors a stage map reads are its stage's */
    if (ofFloors && dzr && parseFloors(dzr).length) throw new Error(`${path}: the room has floors of its own, which the map doesn't read`);
    const stageChests = stage.actors.filter(a => a.chunk === 'TRES' && stageChestRoom(a) === room);
    const actors = [...(dzr ? parseActors(dzr) : []), ...stageChests];
    /* a room with no collision (a cutscene's backdrop) has no ground to draw, and no dzr no exits */
    return {
        room,
        tris: dzb ? parseDzb(dzb) : [],
        exits: dzr ? parseExits(dzr) : [],
        pins: actorPins(actors, { saveTable: stage.saveTable, room: pinRoom }),
    };
}

/** A chest the stage's file places in a room the stage hasn't would go on no map. */
function refuseChestsOutside(stage: string, info: StageInfo, rooms: ReadonlyArray<{ room: number }>): void {
    const lost = info.actors.filter(a => a.chunk === 'TRES' && !rooms.some(r => r.room === stageChestRoom(a)));
    if (lost.length) throw new Error(`${stage}: its file places chests in rooms ${lost.map(stageChestRoom).join(', ')}, which it has none of`);
}

function buildMap(disc: GcDisc, spec: MapSpec): BuiltMap | undefined {
    switch (spec.kind) {
        case 'stage': {
            const info = stageInfo(disc, spec.stage);
            const rooms = stageRooms(disc, spec.stage).map(r => readRoom(disc, r, info, true));
            refuseChestsOutside(spec.stage, info, rooms);
            return stageMap(spec.locationId, spec.name, rooms, info, placeOfExit);
        }
        case 'parts': {
            /* the parts are numbered by the table's order, the state's too: a missing one is a wrong table or disc */
            const empty = spec.stages.find(stage => !stageRooms(disc, stage).length);
            if (empty) throw new Error(`${spec.name}: ${empty} has no rooms on the disc`);
            const parts = spec.stages.map(stage => {
                const info = stageInfo(disc, stage);
                const rooms = stageRooms(disc, stage).map(r => readRoom(disc, r, info, true, mapRoomId(stage, r.room)));
                refuseChestsOutside(stage, info, stageRooms(disc, stage));
                return { stage, rooms };
            });
            /* a layer per room: a part's own floors would be drawn by no layer */
            const floored = parts.find(p => {
                const info = stageInfo(disc, p.stage);
                return stageFloors(info.floors, p.rooms.map(r => r.room), info.type).length > 1;
            });
            if (floored) throw new Error(`${floored.stage} has floors, which a shared place's map doesn't draw`);
            return partsMap(spec.locationId, spec.name, parts, mapRoomId, placeOfExit);
        }
        case 'sector': {
            const room = stageRooms(disc, TWW_SEA_STAGE).find(r => r.room === spec.room);
            if (!room) throw new Error(`the disc has no sea room ${spec.room}`);
            return sectorMap(spec.locationId, spec.name, readRoom(disc, room, stageInfo(disc, TWW_SEA_STAGE)), placeOfExit);
        }
        case 'sea': {
            const sea = stageInfo(disc, TWW_SEA_STAGE);
            const sectors = stageRooms(disc, TWW_SEA_STAGE).flatMap(r => {
                if (r.room === SEA_OPEN_ROOM) return [];
                const name = TWW_SEA_ROOMS[r.room - 1];
                if (name === undefined) throw new Error(`the sea's room ${r.room} is no sector`);
                return [{ room: readRoom(disc, r, sea), name }];
            });
            return greatSeaMap(spec.locationId, spec.name, sectors);
        }
    }
}

const outputsOf = (built: BuiltMap, locationId: string): AssetOutput[] => [
    ...built.floorplans.map((f): AssetOutput => ({ kind: 'floorplan', id: f.id, drawing: f.drawing })),
    { kind: 'location', id: locationId, location: built.location },
];

export function twwExtractor(): AssetExtractor {
    /* one run's disc, its file table read once */
    let opened: { file: InputFile; disc: GcDisc } | null = null;
    const discOf = (inputs: readonly InputFile[]): GcDisc | undefined => {
        const file = findDisc(inputs);
        if (!file) return undefined;
        if (opened?.file !== file) opened = { file, disc: openGcDisc(file) };
        return opened.disc;
    };
    const noDisc = (inputs: readonly InputFile[]): string => {
        const others = inputs.map(discBuildId).filter(id => id?.startsWith('GZLE01'));
        return others.length
            ? `The Wind Waker ${others.join(', ')} isn't the disc GameSlate reads: only ${TWW_DISC_BUILD} (the US disc's first revision)`
            : `no ${TWW_DISC_BUILD} disc image (.iso or .gcm) in these files`;
    };
    return {
        listAssets(inputs: readonly InputFile[]): AssetList {
            const disc = discOf(inputs);
            if (!disc) return { assets: [], notes: [noDisc(inputs)] };
            const { specs, notes } = mapSpecs(disc);
            const maps = specs.map(s => ({ id: `${MAP}${s.locationId}`, label: `Map: ${s.name}` }));
            /* every release of the game has the icons' archive: building them from a disc without it throws */
            return { assets: [{ id: ICONS_ASSET, label: 'Icons: Items and Quest Status' }, ...maps], notes };
        },
        buildAsset(id: string, inputs: readonly InputFile[]): AssetOutput[] {
            const disc = discOf(inputs);
            if (!disc) throw new Error(noDisc(inputs));
            if (id === ICONS_ASSET) return buildIcons(disc);
            const spec = id.startsWith(MAP)
                ? mapSpecs(disc).specs.find(s => s.locationId === id.slice(MAP.length))
                : undefined;
            if (!spec) throw new Error(`no asset ${id}`);
            const built = buildMap(disc, spec);
            if (!built) throw new Error(`${spec.name}: its rooms have nothing to draw`);
            return outputsOf(built, spec.locationId);
        },
    };
}
