import type { RoomModel } from './room-model.js';
import type { Ground } from './ground.js';
import { call, put, read, scratch } from './wasm.js';

/*
 * Ground and shapes laid over each other in the module, at a pixel a metre: whether a thing stands
 * on a floor or gives one, and whether anything shows on a floor. Each opens the module's window,
 * so each is to be run in a scratch().
 */
const THOUSAND = 1000;
/* metres over the room's own floor that a thing still stands on it */
const STANDS_ON = 10;
/* a floor's picture is this near it: worn stone lies under what stops her, a crate's top over it */
const NEAR = 3;

/* a triangle of an unseen floor is larger than this, in square metres; of a ledge or a tube, never */
const CATCHES = 40;

type Box = readonly [left: number, bottom: number, right: number, top: number];

/** The box round some places, x and y at each, from above. */
function boxOf(values: Float32Array, places: Iterable<number>): Box {
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const at of places) {
        const [x, y] = [values[at] ?? 0, values[at + 1] ?? 0];
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], y);
    }
    return box;
}

const groundBox = ({ points, corners }: Ground): Box => boxOf(points, Array.from(corners, i => i * 3));

const openAt = ([left, bottom, right, top]: Box): number => call('room', Math.ceil(right - left) + 1, Math.ceil(top - bottom) + 1, 1, 0.5 - left, top + 0.5);
const putGround = ({ points, corners }: Ground): number[] => [put(points), put(corners), corners.length];

/** How much of a thing's top has none of the room's own floor under it. */
export function shareOfNew(thing: Ground, floor: Ground): number {
    if (thing.corners.length === 0) return 0;
    openAt(groundBox(thing));
    /* spread-ok: three numbers */
    call('ground', ...putGround(thing), 0);
    /* spread-ok: three numbers */
    return call('standsAlone', ...putGround(floor), STANDS_ON) / THOUSAND;
}

/** What there is to see on a room's ground. */
export interface Sight {
    show(shapes: RoomModel): void;
    /** How much of a thing lies on ground nothing shows on yet. */
    shareOnBare(shapes: RoomModel): number;
    /** The ground without the large triangles nothing shows on. */
    seenOnly(): Ground;
}

export function sightOn(ground: Ground): Sight {
    openAt(groundBox(ground));
    const placed = putGround(ground);
    /* spread-ok: three numbers */
    call('ground', ...placed, 0);
    return {
        show({ corners, of, materials }) {
            /* each material as the module has it, whole or not at all: ten words, the first says which */
            const looks = new Int32Array(materials.length * 10);
            materials.forEach((m, i) => (looks[i * 10] = m ? 1 : 0));
            scratch(() => call('shapes', put(corners), put(of), of.length, put(looks), NEAR));
        },
        shareOnBare: ({ corners, of }) => scratch(() => call('onBare', put(corners), of.length, NEAR)) / THOUSAND,
        seenOnly() {
            /* spread-ok: three numbers */
            const shows = read(call('showing', ...placed, NEAR, CATCHES), ground.corners.length / 3);
            return { points: ground.points, corners: ground.corners.filter((_, i) => shows[Math.floor(i / 3)] === 1) };
        },
    };
}
