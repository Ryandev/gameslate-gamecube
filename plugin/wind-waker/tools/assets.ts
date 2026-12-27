import { isCoreInput, type AssetList, type AssetOutput, type InputFile, type MapLayer } from '@gameslate/sdk';
import type { AssetExtractor } from '@gameslate/sdk/plugin';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { readArchive, type RarcFiles } from '../../gamecube/rarc.js';
import { getPlace, mapRoomId, placeId, TWW_SEA_LOADING, TWW_SEA_STAGE } from '../places.js';
import { TWW_SEA_ROOMS, TWW_STAGES } from '../stages.js';
import { parseDzb } from './dzb.js';
import { parseActors, stageChestRoom, type ActorEntry } from './actors.js';
import { middayPaletteSlot, parseActorLight, parseExits, parseFloors, parseRoomLight, parseRoomPlacements, parseStageSaveTable, parseStageType, roomLightInFile, type BgLight, type ExitDestination, type FloorEntry, type RoomPlacement } from './dzx.js';
import { buildIcons } from './icons.js';
import { greatSeaMaps, inSector, islandMap, layerSurfaces, partsMap, pinsInArea, stageFloors, stageMap, withoutSea, type BuiltMap, type BuiltSea, type RoomData, type SeaSector } from './maps.js';
import { seaGoalPins, withStepPins } from './step-pins.js';
import { greatFairyPins, tingleStatuePins } from './sea-pins.js';
import { SHIP_ARCHIVE, submarineTypes } from './ships.js';
import { actorPins } from './pins.js';
import { hasScenery, joinScenery, roomScenery } from './scenery.js';
import { texturedOutputs, type LayerScenery } from './textured.js';
import { readJ3d, type J3dModel } from '../../gamecube/j3d.js';
import { actorModel, renderToken, type TokenFraming } from './token.js';
import { tokenSpecs, type TokenModel } from './token-models.js';
import type { RgbaImage } from '../../gamecube/bti.js';
import { figurineId, TWW_FIGURINES, TWW_GALLERY_HALLS, TWW_HALL_NAMES, type TwwGalleryHall } from '../figurines.js';
import { figurineFraming, figurineModel, TWW_FIGURINES_NOT_DRAWN } from '../figurine-models.js';
import { buildFoeNotes, FOE_NOTES } from './foe-notes.js';
import { enemyPictureId, refPictureId, TWW_ENEMIES_PICTURES, TWW_PEOPLE_PICTURES, type RefPicture } from '../ref-pictures.js';
import { renderStill } from './still.js';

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
/* the gallery's figurines' pictures, an asset a hall: all 134 in one ran past the sandbox's
 * time for an asset (three minutes in QuickJS on the PC, 2026-12-15) */
const FIGURINES = 'figurines.';
/** The asset that draws a hall's figurines. */
export const figurinesAssetId = (hall: TwwGalleryHall): string => `${FIGURINES}${placeId(TWW_HALL_NAMES[hall])}`;
/* Ref's pictures, an asset a section, each named for its entries' kind and no one in it */
export const REF_PICTURE_ASSETS: ReadonlyArray<{
    id: string;
    label: string;
    /** the folder the app looks in: an enemy's card draws an actor's picture */
    purpose: 'actor' | 'icon';
    pictureId: (key: string) => string;
    pictures: Readonly<Record<string, RefPicture>>;
}> = [
    {
        id: 'pictures.characters',
        label: 'Pictures: Manual, characters',
        purpose: 'icon',
        pictureId: key => refPictureId(`person_${key}`),
        pictures: TWW_PEOPLE_PICTURES,
    },
    { id: 'pictures.enemies', label: 'Pictures: Manual, enemies', purpose: 'actor', pictureId: enemyPictureId, pictures: TWW_ENEMIES_PICTURES },
];
const RENDER = 'render.';
const ACTOR = 'actor.';
const OBJECT_DIR = 'res/object/';
/* the light a token is drawn in: the Great Sea's at noon in clear weather, for an actor in no
 * sector's room (EnvR's first entry), as no one place's light suits every creature */
const TOKEN_LIGHT_ROOM = 0;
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

/** A disc and its archives, each unpacked once while one asset builds. */
interface Archives {
    readonly disc: GcDisc;
    get(path: string): RarcFiles;
    /** the ship kinds that are submarines (tools/ships.ts), read once */
    submarineTypes(): ReadonlySet<number>;
}

/** A file of an archive by its name, whatever folder and case the disc gives it. */
function getArchiveFile(files: RarcFiles, arc: string, name: string): Uint8Array {
    const found = [...files.keys()].filter(k => k.toLowerCase().endsWith(`/${name}`));
    if (found.length !== 1) throw new Error(`${arc}.arc has ${found.length} files named ${name}`);
    const data = found[0] === undefined ? undefined : files.get(found[0]);
    if (!data) throw new Error(`${arc}.arc has no ${name}`);
    return data;
}

function archivesOf(disc: GcDisc): Archives {
    const unpacked = new Map<string, RarcFiles>();
    let submarines: ReadonlySet<number> | undefined;
    const get = (path: string): RarcFiles => {
        const known = unpacked.get(path);
        if (known) return known;
        const files = readArchive(disc.read(path));
        unpacked.set(path, files);
        return files;
    };
    return {
        disc,
        get,
        submarineTypes() {
            if (submarines) return submarines;
            const path = objectArchive(disc, SHIP_ARCHIVE);
            if (path === undefined) throw new Error(`the disc has no ${OBJECT_DIR}${SHIP_ARCHIVE}.arc`);
            const files = get(path);
            submarines = submarineTypes(file => parseDzb(getArchiveFile(files, SHIP_ARCHIVE, file)));
            return submarines;
        },
    };
}

/** A stage's floors (stage.dzs's FLOR; none for a stage of one floor), its type and save table
 * (STAG), the actors its own file places (its chests are in TRES, each naming its room), and where
 * its rooms' models stand (MULT). */
interface StageInfo {
    floors: FloorEntry[];
    type: number;
    saveTable: number;
    actors: ActorEntry[];
    placements: Map<number, RoomPlacement>;
    /** a room's light palette at midday */
    lightOf: (room: number) => BgLight[];
    /** whether stage.dzs holds that light (roomLightInFile) */
    litInFile: (room: number) => boolean;
    /** the light an actor in the room takes at midday */
    actorLight: (room: number) => BgLight;
}

function stageDzs(arcs: Archives, stage: string): Uint8Array {
    const dir = `${STAGE_DIR}${stage}/`;
    const path = [...arcs.disc.files.keys()].find(p => p.startsWith(dir) && STAGE_ARC.test(p.slice(dir.length)));
    if (path === undefined) throw new Error(`${stage} has no stage archive`);
    const dzs = arcs.get(path).get('dzs/stage.dzs');
    if (!dzs) throw new Error(`${stage}'s stage archive has no stage.dzs`);
    return dzs;
}

/** Those of these rooms whose light at midday stage.dzs holds, as a textured map lights them: the
 * others the game lights from past the file's end (roomLightInFile). */
function roomsLitInFile(arcs: Archives, { stage, rooms }: RenderRooms): number[] {
    const dzs = stageDzs(arcs, stage);
    const slot = middayPaletteSlot(parseStageType(dzs));
    return rooms.filter(room => roomLightInFile(dzs, room, slot));
}

function stageInfo(arcs: Archives, stage: string): StageInfo {
    const dzs = stageDzs(arcs, stage);
    const type = parseStageType(dzs);
    return {
        floors: parseFloors(dzs),
        type,
        saveTable: parseStageSaveTable(dzs),
        actors: parseActors(dzs),
        placements: parseRoomPlacements(dzs),
        lightOf: room => parseRoomLight(dzs, room, middayPaletteSlot(type)),
        litInFile: room => roomLightInFile(dzs, room, middayPaletteSlot(type)),
        actorLight: room => parseActorLight(dzs, room, middayPaletteSlot(type)),
    };
}

/** A room's collision, exits and pins (its own actors, and the chests its stage's file places in
 * it); `ofFloors`: its stage's FLOR gives the floors; `pinRoom`: the room as the map numbers it,
 * for its pins' ids (a part of the Savage Labyrinth's). */
function readRoom(arcs: Archives, { room, path }: { room: number; path: string }, stage: StageInfo, ofFloors = false, pinRoom = room): RoomData & { actors: ActorEntry[] } {
    const files = arcs.get(path);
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
        actors,
        tris: dzb ? parseDzb(dzb) : [],
        exits: dzr ? parseExits(dzr) : [],
        pins: actorPins(actors, { saveTable: stage.saveTable, room: pinRoom, submarineTypes: () => arcs.submarineTypes() }),
    };
}

/** A chest the stage's file places in a room the stage hasn't would go on no map. */
function refuseChestsOutside(stage: string, info: StageInfo, rooms: ReadonlyArray<{ room: number }>): void {
    const lost = info.actors.filter(a => a.chunk === 'TRES' && !rooms.some(r => r.room === stageChestRoom(a)));
    if (lost.length) throw new Error(`${stage}: its file places chests in rooms ${lost.map(stageChestRoom).join(', ')}, which it has none of`);
}

function buildMap(arcs: Archives, spec: MapSpec): BuiltMap | undefined {
    const disc = arcs.disc;
    switch (spec.kind) {
        case 'stage': {
            const info = stageInfo(arcs, spec.stage);
            const rooms = stageRooms(disc, spec.stage).map(r => readRoom(arcs, r, info, true));
            refuseChestsOutside(spec.stage, info, rooms);
            return stageMap(spec.locationId, spec.name, withStepPins(spec.locationId, rooms), info, placeOfExit);
        }
        case 'parts': {
            /* the parts are numbered by the table's order, the state's too: a missing one is a wrong table or disc */
            const empty = spec.stages.find(stage => !stageRooms(disc, stage).length);
            if (empty) throw new Error(`${spec.name}: ${empty} has no rooms on the disc`);
            const parts = spec.stages.map(stage => {
                const info = stageInfo(arcs, stage);
                const rooms = stageRooms(disc, stage).map(r => readRoom(arcs, r, info, true, mapRoomId(stage, r.room)));
                refuseChestsOutside(stage, info, stageRooms(disc, stage));
                return { stage, rooms };
            });
            /* a layer per room: a part's own floors would be drawn by no layer */
            const floored = parts.find(p => {
                const info = stageInfo(arcs, p.stage);
                return stageFloors(info.floors, p.rooms.map(r => r.room), info.type).length > 1;
            });
            if (floored) throw new Error(`${floored.stage} has floors, which a shared place's map doesn't draw`);
            return partsMap(spec.locationId, spec.name, parts, mapRoomId, placeOfExit);
        }
        case 'sector': {
            const room = stageRooms(disc, TWW_SEA_STAGE).find(r => r.room === spec.room);
            if (!room) throw new Error(`the disc has no sea room ${spec.room}`);
            return islandMap(spec.locationId, spec.name, readRoom(arcs, room, stageInfo(arcs, TWW_SEA_STAGE)), placeOfExit);
        }
        case 'sea':
            throw new Error('the Great Sea is built with its sectors (buildSea)');
    }
}

/** The Great Sea's every sector, read once: its room, its name and its place. */
function seaSectors(arcs: Archives): { sectors: SeaSector[]; openSea: RoomData | undefined } {
    const sea = stageInfo(arcs, TWW_SEA_STAGE);
    let openSea: RoomData | undefined;
    const sectors = stageRooms(arcs.disc, TWW_SEA_STAGE).flatMap(r => {
        if (r.room === SEA_OPEN_ROOM) {
            openSea = readRoom(arcs, r, sea);
            return [];
        }
        const name = TWW_SEA_ROOMS[r.room - 1];
        if (name === undefined) throw new Error(`the sea's room ${r.room} is no sector`);
        const room = readRoom(arcs, r, sea);
        /* the sea's own file puts Medli and Makar up on their islands, not their rooms' files */
        return [{ room, name, locationId: placeId(name), actors: [...room.actors, ...sea.actors.filter(a => a.chunk === 'ACTR' && inSector(r.room, a))] }];
    });
    return { sectors, openSea };
}

/** The whole sea's maps: the sea's own place and every sector's, the sea drawn once for all. */
function buildSea(arcs: Archives): BuiltSea {
    const { sectors: bare, openSea } = seaSectors(arcs);
    const sectors = bare.map(s => {
        const [room] = withStepPins(s.locationId, [{ ...s.room, actors: s.actors }]);
        return room ? { ...s, room } : s;
    });
    const extra = [...(openSea?.pins ?? []), ...greatFairyPins(sectors).pins, ...tingleStatuePins(sectors).pins];
    return greatSeaMaps({ locationId: TWW_SEA_LOADING.id, name: TWW_SEA_LOADING.name }, sectors, extra, placeOfExit, seaGoalPins(sectors));
}

/** What each layer of a map is drawn from: a stage's rooms, a Labyrinth room's own, a sector's
 * island (without its seabed, as its map draws it); none for the sea chart. */
function sceneryOf(arcs: Archives, spec: MapSpec): (layer: MapLayer) => LayerScenery | undefined {
    const ofStage = (stage: string, only?: number, collision = (r: RoomData): RoomData => r) => {
        const info = stageInfo(arcs, stage);
        const rooms = stageRooms(arcs.disc, stage).filter(r => only === undefined || r.room === only);
        if (!rooms.length) throw new Error(`${stage} has no room ${only ?? ''} on the disc`);
        /* a room lit from past its stage file's end draws no model: its ground takes the vector
         * map's floor colour (render.ts), as what it's lit with isn't on the disc */
        const lit = rooms.filter(r => info.litInFile(r.room));
        return {
            scenery: joinScenery(lit.map(r => roomScenery(`${stage}.${r.room}`, arcs.get(r.path), info.placements.get(r.room), info.lightOf(r.room)))),
            rooms: rooms.map(r => collision(readRoom(arcs, r, info))),
        };
    };
    switch (spec.kind) {
        case 'stage': {
            const all = ofStage(spec.stage);
            return layer => ({ scenery: all.scenery, ground: layerSurfaces(all.rooms, layer.yRange) });
        }
        case 'parts':
            return layer => {
                const [roomId] = layer.rooms;
                for (const stage of spec.stages) {
                    const room = stageRooms(arcs.disc, stage).find(r => mapRoomId(stage, r.room) === roomId);
                    if (!room) continue;
                    const one = ofStage(stage, room.room);
                    return { scenery: one.scenery, ground: layerSurfaces(one.rooms) };
                }
                throw new Error(`${spec.name}: no stage has the room of layer ${layer.id}`);
            };
        case 'sector':
            return layer => {
                if (layer.id !== spec.locationId) return undefined;
                const island = ofStage(TWW_SEA_STAGE, spec.room, withoutSea);
                return { scenery: island.scenery, ground: layerSurfaces(island.rooms) };
            };
        case 'sea':
            return () => undefined;
    }
}

/** The rooms a textured map lights from their stage's palettes (sceneryOf's). */
interface RenderRooms {
    readonly stage: string;
    readonly rooms: readonly number[];
}

interface RenderAsset {
    id: string;
    /** the place, or a Labyrinth room ("Savage Labyrinth room 101") */
    name: string;
    /** the map's room, for a place built a room an asset */
    room?: number;
    lit: RenderRooms;
}

/**
 * A map's textured assets: one for the place, or for a place of several stages (the Savage
 * Labyrinth) one a room, as its many layers' images together pass what one asset may write
 * (the sandbox's output quota, found on the PC, 2026-12-15). None for the sea chart.
 */
function renderAssets(disc: GcDisc, spec: MapSpec): RenderAsset[] {
    const one = (stage: string, rooms: number[]): RenderAsset[] => [{ id: `${RENDER}${spec.locationId}`, name: spec.name, lit: { stage, rooms } }];
    switch (spec.kind) {
        case 'sea':
            return [];
        case 'stage':
            return one(spec.stage, stageRooms(disc, spec.stage).map(r => r.room));
        case 'sector':
            return one(TWW_SEA_STAGE, [spec.room]);
        case 'parts':
            return spec.stages.flatMap(stage =>
                stageRooms(disc, stage).map(r => {
                    const room = mapRoomId(stage, r.room);
                    return { id: `${RENDER}${spec.locationId}.${room}`, name: `${spec.name} room ${room}`, room, lit: { stage, rooms: [r.room] } };
                }),
            );
    }
}

/* a sector's island drawn by an actor alone (the Tower of the Gods, raised) has no model to texture */
function sectorHasScenery(disc: GcDisc, room: number): boolean {
    const found = stageRooms(disc, TWW_SEA_STAGE).find(r => r.room === room);
    if (!found) throw new Error(`the disc has no sea room ${room}`);
    return hasScenery(readArchive(disc.read(found.path)));
}

const seaOutputs = (built: BuiltSea): AssetOutput[] => [
    ...built.floorplans.map((f): AssetOutput => ({ kind: 'floorplan', id: f.id, drawing: f.draw() })),
    ...built.locations.map((l): AssetOutput => ({ kind: 'location', id: l.id, location: l.location })),
];

const outputsOf = (built: BuiltMap, locationId: string): AssetOutput[] => [
    ...built.floorplans.map((f): AssetOutput => ({ kind: 'floorplan', id: f.id, drawing: f.draw() })),
    { kind: 'location', id: locationId, location: built.location },
];

/* the disc's own case for an archive's name differs from the code's (Bk.arc, BPW.arc) */
const objectArchive = (disc: GcDisc, arc: string): string | undefined => {
    const wanted = `${OBJECT_DIR}${arc.toLowerCase()}.arc`;
    return [...disc.files.keys()].find(p => p.toLowerCase() === wanted);
};

/** The light a picture is drawn in: an actor's on the open sea at noon. */
const pictureLight = (arcs: Archives): BgLight => stageInfo(arcs, TWW_SEA_STAGE).actorLight(TOKEN_LIGHT_ROOM);

/** A model in an object archive, drawn by `draw`. */
function drawObjectModel(arcs: Archives, { arc, model }: TokenModel, draw: (model: J3dModel) => RgbaImage | undefined): RgbaImage {
    const path = objectArchive(arcs.disc, arc);
    if (path === undefined) throw new Error(`the disc has no ${OBJECT_DIR}${arc}.arc`);
    const files = arcs.get(path);
    const found = [...files.keys()].filter(k => k.endsWith(`/${model}`));
    if (found.length > 1) throw new Error(`${arc}.arc has ${model} in ${found.length} folders`);
    const data = found[0] === undefined ? undefined : files.get(found[0]);
    if (!data) throw new Error(`${arc}.arc has no ${model}`);
    const image = draw(readJ3d(data));
    /* a listed picture with nothing drawn is a broken read, not an empty model */
    if (!image) throw new Error(`${arc}.arc's ${model} draws nothing`);
    return image;
}

/** A model as a map token shows it (token.ts). */
const asToken = (light: BgLight, framing: TokenFraming) => (model: J3dModel) => renderToken(actorModel(model, light), framing);

/** The model without the materials a picture leaves out. */
function withoutMaterials(model: J3dModel, leave: readonly string[]): J3dModel {
    const names = model.materials.map(m => m.name);
    /* a name the model hasn't would leave the part it meant drawn */
    const missing = leave.filter(n => !names.includes(n));
    if (missing.length) throw new Error(`the model has no material ${missing.join(', ')}`);
    return { ...model, triangles: model.triangles.filter(t => !leave.includes(names[t.material] ?? '')) };
}

/** The pictures of one of the Manual's lists. */
function buildRefPictures(disc: GcDisc, { purpose, pictureId, pictures }: (typeof REF_PICTURE_ASSETS)[number]): AssetOutput[] {
    const arcs = archivesOf(disc);
    const light = pictureLight(arcs);
    return Object.entries(pictures).map(([id, picture]) =>
        webpImage(
            pictureId(id),
            purpose,
            drawObjectModel(arcs, picture, model => renderStill(actorModel(withoutMaterials(model, picture.leave ?? []), light), picture.view)),
        ),
    );
}

const webpImage = (id: string, purpose: 'actor' | 'icon', image: RgbaImage): AssetOutput => ({
    kind: 'image',
    id,
    purpose,
    encoding: { format: 'webp', lossless: true },
    ...image,
});

/** Each figurine of a hall, but those whose model doesn't read alone, as icons/figurine-<n>. */
function buildFigurines(disc: GcDisc, hall: TwwGalleryHall): AssetOutput[] {
    const arcs = archivesOf(disc);
    const light = pictureLight(arcs);
    return TWW_FIGURINES.filter(f => f.hall === hall && !TWW_FIGURINES_NOT_DRAWN.has(f.no)).map(f => webpImage(figurineId(f.no), 'icon', drawObjectModel(arcs, figurineModel(f.no), asToken(light, figurineFraming(f.no)))));
}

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
            /* the sea's map builds every sector's too: they share its drawing, which one asset must write */
            const maps = specs
                .filter(s => s.kind !== 'sector')
                .map(s => ({
                    id: `${MAP}${s.locationId}`,
                    locations: s.kind === 'sea' ? specs.filter(o => o.kind === 'sea' || o.kind === 'sector').map(o => o.locationId) : [s.locationId],
                    label: s.kind === 'sea' ? `Map: ${s.name} and its ${TWW_SEA_ROOMS.length} sectors` : `Map: ${s.name}`,
                }));
            const textured = specs.filter(s => s.kind !== 'sector' || sectorHasScenery(disc, s.room));
            for (const s of specs) if (!textured.includes(s)) notes.push(`${s.name}: no model in its room (an actor draws its island), so no textured map`);
            /* a stage with no stage.dzs or no palettes refuses the whole list, as a disc that isn't the
             * game's: only a chain the game itself reads past its file's end is left off */
            const arcs = archivesOf(disc);
            const renders = textured.flatMap(s =>
                renderAssets(disc, s).flatMap(({ id, name, lit }) => {
                    const inFile = roomsLitInFile(arcs, lit);
                    if (!inFile.length) {
                        notes.push(`${name}: its lighting is read from past the end of its stage file, so no textured map`);
                        return [];
                    }
                    const dark = lit.rooms.filter(room => !inFile.includes(room));
                    if (dark.length) notes.push(`${name}: room${dark.length > 1 ? 's' : ''} ${dark.join(', ')} lit from past the end of its stage file, so drawn in the map's floor colour`);
                    return [{ id, label: `Textured map: ${name}`, locations: [s.locationId] }];
                }),
            );
            const tokens = tokenSpecs().flatMap(t => {
                if (objectArchive(disc, t.model.arc) !== undefined) return [{ id: `${ACTOR}${t.slug}`, label: `Token: ${t.label}` }];
                notes.push(`${t.label}: no ${t.model.arc}.arc on the disc, so no picture`);
                return [];
            });
            /* every release of the game has the icons' archive: building them from a disc without it throws */
            /* as the icons: every release has the gallery's archives, and a disc without one throws */
            const figurines = TWW_GALLERY_HALLS.map(h => ({ id: figurinesAssetId(h.stage), label: `Pictures: Nintendo Gallery figurines, ${h.name}` }));
            const refPictures = REF_PICTURE_ASSETS.map(({ id, label }) => ({ id, label }));
            /* TWW-61: the order a build goes in, but for Link's own place, which each map part names
             * (the core's MAP-51); a map does without the pictures until they're built */
            return { assets: [...maps, ...renders, { id: ICONS_ASSET, label: 'Icons: Items and Quest Status' }, { id: FOE_NOTES, label: 'Each enemy: where it is, and how to beat it' }, ...refPictures, ...figurines, ...tokens], notes };
        },
        buildAsset(id: string, inputs: readonly InputFile[]): AssetOutput[] {
            const disc = discOf(inputs);
            if (!disc) throw new Error(noDisc(inputs));
            if (id === ICONS_ASSET) return buildIcons(disc);
            if (id === FOE_NOTES) return [buildFoeNotes()];
            const refPictures = REF_PICTURE_ASSETS.find(a => a.id === id);
            if (refPictures) return buildRefPictures(disc, refPictures);
            if (id.startsWith(FIGURINES)) {
                const hall = TWW_GALLERY_HALLS.find(h => figurinesAssetId(h.stage) === id);
                if (!hall) throw new Error(`no asset ${id}`);
                return buildFigurines(disc, hall.stage);
            }
            if (id.startsWith(ACTOR)) {
                const token = tokenSpecs().find(t => `${ACTOR}${t.slug}` === id);
                if (!token) throw new Error(`no asset ${id}`);
                const arcs = archivesOf(disc);
                return [webpImage(token.slug, 'actor', drawObjectModel(arcs, token.model, asToken(pictureLight(arcs), token.framing)))];
            }
            const { specs } = mapSpecs(disc);
            const map = id.startsWith(MAP) ? specs.find(s => s.kind !== 'sector' && `${MAP}${s.locationId}` === id) : undefined;
            if (map?.kind === 'sea') return seaOutputs(buildSea(archivesOf(disc)));
            const render = map ? undefined : specs.flatMap(s => renderAssets(disc, s).map(a => ({ ...a, spec: s }))).find(a => a.id === id);
            const spec = map ?? render?.spec;
            if (!spec) throw new Error(`no asset ${id}`);
            const arcs = archivesOf(disc);
            const built = buildMap(arcs, spec);
            if (!built) throw new Error(`${spec.name}: its rooms have nothing to draw`);
            const location = pinsInArea(built.location, spec.locationId);
            if (map) return outputsOf({ ...built, location }, spec.locationId);
            const of = sceneryOf(arcs, spec);
            const outputs = texturedOutputs(built, layer => (render?.room === undefined || layer.rooms[0] === render.room ? of(layer) : undefined));
            /* a listed textured map with nothing drawn is a broken read, not a bare place */
            if (!outputs.length) throw new Error(`${spec.name}: no layer has scenery to draw`);
            /* the place's entry again, the same as its plain map's: the core tells screens to look again
             * only when a part writes a place (its MAP-52). A sector's comes from the whole sea's
             * part, which is too much to build again here */
            return spec.kind === 'sector' ? outputs : [...outputs, { kind: 'location', id: spec.locationId, location }];
        },
    };
}
