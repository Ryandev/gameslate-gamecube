import { guardNotNull } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import type { Scenery } from '../../wind-waker/tools/scenery.js';
import { roomId, stageOf, WAYS_IN, type Room } from '../rooms.js';
import { findPart, openDas, readParts, type ArchivePart } from './archive.js';
import { readAreas, readFurniture, type DoorArea, type RoomArea } from './areas.js';
import { readCollision } from './collision.js';
import { groundOf } from './ground.js';
import { drawnGround, withoutBackdrop, withoutBlack } from './look.js';
import { bossPlaces, merchantsOf } from './people.js';
import { roomPins, waysOutOfReach } from './pins.js';
import type { RoomView } from './room-map.js';
import { readLooks, readScene } from './scene.js';

/* A room read whole from the discs: what it draws, its ground, and its pins. */

const folderOf = (no: number): string => `St${stageOf(no)}`;
const fileOf = (no: number): string => `${folderOf(no)}/${roomId(no)}.das`;
/* a list with nothing in it is a header, or less */
const EMPTY_LIST = 0x10;

/** The disc that holds a room, of those the player has. */
export const discOf = (discs: readonly GcDisc[], no: number): GcDisc | undefined => discs.find(d => d.files.has(fileOf(no)));

function partOf(parts: readonly ArchivePart[], tag: string, nth = 0): Uint8Array {
    const data = findPart(parts, tag, nth);
    guardNotNull(data, () => `the room has no ${tag} ${nth}`);
    return data;
}

const areasOf = (parts: readonly ArchivePart[]): RoomArea[] =>
    parts.filter(p => (p.tag === 'AEV' || p.tag === 'ITA') && p.data.length > EMPTY_LIST).flatMap(p => readAreas(p.data));

const doorsOf = (areas: readonly RoomArea[]): DoorArea[] => areas.filter(a => a.kind === 'door');

/**
 * Where a player stands on coming into the room. The room itself doesn't say: each room next to it
 * does, of its own doors. Next to it is each room its doors lead to, and those with a way in only.
 */
function arrivalsOf(discs: readonly GcDisc[], no: number, areas: readonly RoomArea[]): DoorArea[] {
    const beside = new Set([...doorsOf(areas).map(d => d.to), ...(WAYS_IN.get(no) ?? [])]);
    return [...beside].flatMap(from => {
        const disc = discOf(discs, from);
        /* the disc that room is on may not be here, and the other ways in still are */
        if (from === no || !disc) return [];
        return doorsOf(areasOf(openDas(disc.read(fileOf(from))))).filter(d => d.to === no);
    });
}

function sceneryOf(disc: GcDisc, no: number, parts: readonly ArchivePart[]): Scenery {
    const block = new RegExp(`^${folderOf(no)}/${roomId(no)}_\\d\\d\\.dat$`);
    const blocks = [...disc.files.keys()].filter(f => block.test(f)).map(f => partOf(readParts(disc.read(f)), 'SMD'));
    const scene = readScene([partOf(parts, 'SMD'), ...blocks], findPart(parts, 'SMD', 1), readLooks(partOf(parts, 'SMX')));
    return withoutBlack({ triangles: scene.pieces.flatMap(p => p.triangles), textures: scene.textures });
}

export function readRoom(discs: readonly GcDisc[], room: Room, itemNames: readonly string[]): RoomView {
    const { no } = room;
    const disc = discOf(discs, no);
    guardNotNull(disc, () => `no disc here has ${roomId(no)}`);
    const parts = openDas(disc.read(fileOf(no)));
    const areas = areasOf(parts);
    const scenery = sceneryOf(disc, no, parts);
    const arrivals = arrivalsOf(discs, no, areas).map(d => d.arrives);
    const stood = [
        ...arrivals,
        ...doorsOf(areas).filter(d => d.to === no).map(d => d.arrives),
        /* a door's own area lies across its sill, often on the wrong side of the wall */
        ...areas.filter(a => a.kind === 'ladder' || a.kind === 'typewriter').map(a => a.at),
    ];
    const items = areas.filter(a => a.kind === 'item').map(a => a.stands);
    const walked = groundOf(readCollision(partOf(parts, 'SAT')), drawnGround(scenery), { stood, items });
    const notWalked = waysOutOfReach(doorsOf(areas), walked.columns.map(c => [c.x, c.z]), arrivals);
    return {
        room,
        scenery: withoutBackdrop(scenery, walked),
        walked,
        pins: roomPins(no, { areas, furniture: parts.filter(p => p.tag === 'ETS').flatMap(p => readFurniture(p.data)), merchants: merchantsOf(disc, no), bosses: bossPlaces(disc, no), itemNames }).filter(p => !notWalked.has(p.id)),
    };
}
