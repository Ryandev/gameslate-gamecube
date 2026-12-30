import { guard, type AssetOutput, type LocationMeta, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { affineMatrix, calibration, computeAffine, drawing, filledShapes, VIEW_H, VIEW_W, type Affine } from '../../wind-waker/tools/drawing.js';
import { shadeGround } from '../../wind-waker/tools/heights.js';
import { cellLoops, gridSize, trianglesToCells, type Triangle } from '../../wind-waker/tools/raster.js';
import type { Scenery } from '../../wind-waker/tools/scenery.js';
import { enteredFlag, roomId, SEVERAL_MAPS, type Room } from '../rooms.js';
import type { WalkedGround } from './ground.js';
import { layersOf, type GroundLayer } from './layers.js';
import { openPainter, type LayerLook, type RoomPainter } from './painter.js';

/*
 * One room's map: its real ground and walls from above, as the game draws them, the same turned
 * into a mesh the app can tilt, and an outline of the ground alone. A room is one place, and most are one
 * layer (layers.ts).
 */

/* a small room is framed as if it were this wide (10 m), so a cupboard doesn't fill the page */
const LEAST_SPAN = 1000;
const CELLS_ACROSS = 260;
const HYSTERESIS_MS = 400;
/* the game's angles run as the Wind Waker's do: three shared saves face the desk they were made at (saves.test.ts) */
const HEADING_OFFSET_DEG = 180;
const HEADING_SIGN = -1;
/* the walls and the country right beside the ground are drawn too: 2 m of them */
const BESIDE = 200;
const ENCODING = { format: 'webp', quality: 88 } as const;
const FLOOR = '#2b2f38';
const FLOOR_EDGE = '#a9a08a';

export interface RoomView {
    readonly room: Room;
    readonly scenery: Scenery;
    readonly walked: WalkedGround;
    readonly pins: readonly MapLandmark[];
}

function frameOf(ground: readonly Triangle[]): { affine: Affine; cell: number } {
    const [xMin, xMax, zMin, zMax] = ground
        .flat()
        .reduce(([x0, x1, z0, z1], p) => [Math.min(x0, p.x), Math.max(x1, p.x), Math.min(z0, p.z), Math.max(z1, p.z)] as const, [Infinity, -Infinity, Infinity, -Infinity] as const);
    return { affine: computeAffine({ xMin, xMax, zMin, zMax }, LEAST_SPAN), cell: gridSize(xMax - xMin, zMax - zMin, CELLS_ACROSS) };
}

const onPage =
    (a: Affine) =>
    ({ world: [x, , z] }: MapLandmark): boolean => {
        const [u, v] = [a.scale * x + a.tx, a.scale * z + a.ty];
        return u >= 0 && u <= VIEW_W && v >= 0 && v <= VIEW_H;
    };

/* everywhere, up and down: the core takes the layer whose heights hold him when none has his spot */
const ANY_HEIGHT: [number, number] = [-1_000_000, 1_000_000];

const at = ({ world: [x, y, z] }: MapLandmark) => ({ x, y, z });

function layerOf({ room, pins }: RoomView, { name, frame, spots, isElsewhere, hasPlace }: GroundLayer, nth: number): MapLayer {
    const area = roomId(room.no);
    const id = nth === 0 ? area : `${area}-${nth + 1}`;
    const { affine } = frameOf(frame);
    return {
        id,
        name: name === '' ? room.name : name,
        priority: nth + 1,
        ...(isElsewhere ? { yRange: ANY_HEIGHT } : {}),
        rooms: [...spots],
        svg: `maps/${id}.svg`,
        affine: affineMatrix(affine),
        headingOffsetDeg: HEADING_OFFSET_DEG,
        headingSign: HEADING_SIGN,
        landmarks: [...calibration(affine, frame[0]?.[0].y ?? 0), ...pins.filter(p => onPage(affine)(p) && hasPlace(at(p))).map(p => ({ ...p, area }))],
    };
}

function picturesOf(id: string, painter: RoomPainter, look: LayerLook): AssetOutput[] {
    const picture = painter.picture(look);
    const made = painter.mesh(look, picture?.gain ?? 1);
    /* the atlas comes first: the core takes a mesh's atlas as the first image with its id */
    return [
        ...(made ? [{ kind: 'image', id, purpose: 'atlas', encoding: ENCODING, ...made.atlas } as const, { kind: 'mesh', id, data: made.mesh, atlas: id } as const] : []),
        ...(picture ? [{ kind: 'image', id, purpose: 'map', encoding: ENCODING, ...picture.image } as const] : []),
    ];
}

function outlineOf(id: string, { ground, frame }: GroundLayer): AssetOutput {
    const { affine, cell } = frameOf(frame);
    const flat = filledShapes(affine, [cellLoops(trianglesToCells(ground, cell), cell)], FLOOR, FLOOR_EDGE);
    return { kind: 'floorplan', id, drawing: { ...drawing([]), ...shadeGround(affine, ground, { under: [], flat }) } };
}

function groundLayers({ room, walked }: RoomView): GroundLayer[] {
    if (SEVERAL_MAPS.has(room.no)) return layersOf(walked);
    const ground = walked.ground();
    return [{ name: room.name, ground, frame: ground, spots: [room.no], isUnder: false, isElsewhere: false, hasPlace: () => true }];
}

/** A room's place, and each of its maps' outline, picture and mesh. */
export function buildRoomMap(view: RoomView): AssetOutput[] {
    const { room, scenery, walked } = view;
    guard(walked.columns.length > 0, () => `${roomId(room.no)} has no ground a player gets to`);
    const painter = openPainter(scenery);
    const made = groundLayers(view).map((on, nth) => {
        const layer = layerOf(view, on, nth);
        const look = { affine: layer.affine, viewBox: [VIEW_W, VIEW_H], ground: on.ground, beside: { reach: BESIDE * layer.affine[0], floor: FLOOR }, isUnder: on.isUnder } satisfies LayerLook;
        return { layer, outputs: [...picturesOf(layer.id, painter, look), outlineOf(layer.id, on)] };
    });
    const location: LocationMeta = {
        name: room.name,
        reachedWhen: { flag: enteredFlag(room.no) },
        map: { viewBox: [VIEW_W, VIEW_H], hysteresisMs: HYSTERESIS_MS, layers: made.map(m => m.layer) },
    };
    return [...made.flatMap(m => m.outputs), { kind: 'location', id: roomId(room.no), location }];
}
