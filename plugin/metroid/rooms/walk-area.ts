import type { NavArea } from '@mabelguide/sdk';
import type { Frame } from '../draw.js';
import { heightOf, straightened, tracedLoops, windowOf, type MapRoom, type RealRoom } from './real-rooms.js';
import { groundHeights, NOWHERE } from './top-view.js';
import { put, scratch } from './wasm.js';

/* The ground of each room as an area of the Map's walk graph, which says what room a place is in. */

const DECIMETRES = 10;
/* map units: a route asks which room a place is in, not where its wall runs */
const STRAIGHT = 0.7;
const MINE = 1;

function walkArea({ ground }: RealRoom<MapRoom>, frame: Frame): NavArea {
    const w = windowOf(ground, frame, 1);
    const on = Uint8Array.from(groundHeights(w, ground), h => (h === NOWHERE ? 0 : MINE));
    const loops = scratch(() => tracedLoops(put(on), { width: w.width, height: w.height, step: 1, rank: MINE }));
    const inWorldUnits = (n: number) => Math.round(n * DECIMETRES) / DECIMETRES;
    return {
        floor: inWorldUnits(heightOf(ground)),
        loops: loops
            .map(loop => straightened([...loop, ...loop.slice(0, 1)], STRAIGHT).slice(0, -1))
            .filter(loop => loop.length > 2)
            .map(loop => loop.flatMap(([u, v]) => [inWorldUnits((u + w.left - frame.tx) / frame.scale), inWorldUnits((v + w.top - frame.ty) / frame.scale)])),
    };
}

export const walkAreas = (rooms: readonly RealRoom<MapRoom>[], frame: Frame): Map<number, NavArea> => new Map(rooms.map(r => [r.room.index, walkArea(r, frame)]));
