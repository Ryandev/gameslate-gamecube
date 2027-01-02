import type { AssetOutput, MapLandmark, MapLayer } from '@mabelguide/sdk';
import { drawModel, type Drawn } from '../../wind-waker/tools/model-scenery.js';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import { canvasOf, fromAbove, mapOf, pageOf, type Ground } from '../../pikmin/tools/maps.js';
import type { Triangle } from '../../wind-waker/tools/raster.js';
import type { SceneTriangle } from '../../wind-waker/tools/scenery.js';
import { caveFlag, hasBeen } from '../flags.js';
import type { Area } from '../stages.js';
import type { CollisionTriangle, Water } from './collision.js';
import type { Vec } from './places.js';
import { reachedGround } from './reached.js';

/*
 * An area's map: its own level from straight above, the ground of its collision with what lies
 * under water apart, and its pins, all in the game's own coordinates.
 */

/* steeper than this nobody stands on */
const MIN_UP = 0.5;
/* the ground runs a little way up each shore: this far under its surface it counts as wet */
const PADDLE = 5;

const middle = ({ a, b, c }: CollisionTriangle) => ({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, z: (a.z + b.z + c.z) / 3 });

export function groundOf({ collision, waters, spots }: { readonly collision: readonly CollisionTriangle[]; readonly waters: readonly Water[]; /** where Pikmin carry along, and what they go for */ readonly spots: readonly Vec[] }): Ground {
    const stood = reachedGround(collision.filter(t => t.up >= MIN_UP && !t.slips), spots);
    const [dry, wet]: [Triangle[], Triangle[]] = [[], []];
    let lowest = Infinity;
    for (const t of stood) {
        const { x, y, z } = middle(t);
        lowest = Math.min(lowest, t.a.y, t.b.y, t.c.y);
        const under = waters.some(({ min, max }) => x > min.x && x < max.x && z > min.z && z < max.z && y < max.y - PADDLE);
        (under ? wet : dry).push([t.a, t.b, t.c]);
    }
    /* what lies flat at the very lowest is ground too */
    return { dry, wet, floor: lowest - 1 };
}

export interface AreaFiles {
    readonly area: Area;
    readonly model: Drawn;
    readonly collision: readonly CollisionTriangle[];
    readonly waters: readonly Water[];
    /** the ways Pikmin carry along */
    readonly ways: readonly Vec[];
    readonly pins: readonly MapLandmark[];
    readonly things: NonNullable<MapLayer['things']>;
}

export function buildArea({ area: { id, name, caves }, model, collision, waters, ways, pins, things }: AreaFiles): AssetOutput[] {
    const spots = [...ways, ...pins.map((p): Vec => [p.world[0], p.world[1], p.world[2]])];
    const canvas = canvasOf(pageOf(spots.map(([x, , z]) => [x, z])));
    const ground = groundOf({ collision, waters, spots });
    const triangles: SceneTriangle[] = [];
    const textures = new Map<string, () => TimgTexture>();
    drawModel({ triangles, textures }, id, model);
    /* a cave is a place with no map: once he has been down it, its name is no secret */
    const mouths = caves.map((c): AssetOutput => ({ kind: 'location', id: c.id, location: { name: c.name, reachedWhen: { flag: caveFlag(c.id) } } }));
    return [...mapOf({ id, name, reachedWhen: hasBeen(id), canvas, ground, scenery: fromAbove({ triangles, textures }, ground), pins, things }), ...mouths];
}
