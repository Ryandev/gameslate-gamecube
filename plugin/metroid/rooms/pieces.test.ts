import { describe, expect, it } from 'vitest';
import { withMetroidModule } from '../../testing/wasm.js';
import { shapes, slabs, type Slab } from '../fixtures/slabs.js';
import { lampsReaching, lightOn, type Lamp } from './lamps.js';
import { groundWithPieces, placeBy, withPieces, type Thing } from './pieces.js';

withMetroidModule();

const UP = [0, 0, 1] as const;
const lamp = (of: Partial<Lamp> = {}): Lamp => ({ kind: 2, colour: [1, 0.5, 0], at: [0, 0, 10], towards: [1, 0, 0], strength: 1250, angle: 45, fade: 1, ...of });

describe('what a room’s lamps throw on a floor', () => {
    it.each([
        ['one over it fades by its distance', lamp(), [0.5, 0.25, 0]],
        ['one far off is weaker', lamp({ at: [0, 0, 50] }), [0.1, 0.05, 0]],
        ['one under it gives none', lamp({ at: [0, 0, -10] }), [0, 0, 0]],
        ['a spot gives none past its cone', lamp({ kind: 3 }), [0, 0, 0]],
        ['a spot gives its light inside it', lamp({ kind: 3, towards: [0, 0, -1] }), [0.5, 0.25, 0]],
        ['the room’s own light is the same on every side', lamp({ kind: 0, at: [0, 0, -10], strength: 0.5 }), [0.5, 0.25, 0]],
    ])('%s', (_, l, light) => {
        lightOn([l], [0, 0, 0], UP).forEach((c, i) => expect(c).toBeCloseTo(light[i] ?? 0, 5));
    });

    it('comes from no lamp behind a floor, but always from the brightest', () => {
        const [bright, below, beside] = [lamp({ at: [0, 0, -20], strength: 9000 }), lamp({ at: [0, 0, -10], strength: 10 }), lamp({ at: [5, 0, 5], strength: 10 })];
        const floor = slabs({ x: -10, y: -10, size: 20, z: -5 });
        expect(lampsReaching([below, beside, bright], floor, [0, 0, 1])).toEqual([beside, bright]);
    });
});

describe('ECHOES-20: the pieces a room’s script puts in it', () => {
    /* two ledges with a pit between them, too wide to jump */
    const ledges: readonly Slab[] = [
        { x: 0, y: 0, size: 20, z: 0 },
        { x: 50, y: 0, size: 20, z: 0 },
    ];
    const bridge: Slab = { x: 20, y: 0, size: 30, z: 0 };
    const door = [[5, 5, 1]] as const;
    const thing = (slab: Slab, of: { solid?: boolean; isSeen?: boolean } = {}): Thing => ({
        piece: { shapes: () => shapes(slab), light: () => ({ pixels: new Uint8Array(16).fill(100), width: 2, height: 2 }) },
        collision: of.solid === false ? undefined : slabs(slab),
        isSeen: () => of.isSeen ?? true,
    });
    const built = (things: readonly Thing[], own: readonly Slab[] = ledges, seen: readonly Slab[] = own) => {
        const { ground, pieces } = groundWithPieces(slabs(...own), door, things, shapes(...seen));
        return [ground.corners.length / 6, pieces.length];
    };

    it('join the ground where it has none, and what lies past them is hers too', () => {
        expect(built([])).toEqual([1, 0]);
        expect(built([thing(bridge)])).toEqual([3, 1]);
    });

    it('are left out when they stand on its floor, nothing of them shows, or she can’t get to them', () => {
        expect(built([thing({ x: 5, y: 5, size: 5, z: 2 })])).toEqual([1, 0]);
        expect(built([thing(bridge, { isSeen: false })])).toEqual([1, 0]);
        expect(built([thing({ x: 200, y: 200, size: 30, z: 0 })])).toEqual([1, 0]);
    });

    it('show where the ground is bare without stopping her, and nowhere else', () => {
        const [first, second] = [{ x: 0, y: 0, size: 20, z: 0 }, { x: 20, y: 0, size: 20, z: 0 }];
        expect(built([thing(second, { solid: false }), thing(first, { solid: false })], [first, second], [first])).toEqual([2, 1]);
    });

    it('keep no wide floor that nothing shows on, and a narrow one all the same', () => {
        const [seen, wide, narrow] = [{ x: 0, y: 0, size: 20, z: 0 }, { x: 20, y: 0, size: 30, z: -10 }, { x: -4, y: 0, size: 4, z: 0 }];
        expect(built([], [seen, wide], [seen])).toEqual([1, 0]);
        expect(built([], [seen, narrow], [seen])).toEqual([2, 0]);
    });

    it('are drawn beside the room’s own shapes, each by its own light', () => {
        const { model, lights } = withPieces(shapes({ x: 0, y: 0, size: 20, z: 0 }), [thing(bridge).piece, thing(bridge).piece]);
        expect(lights).toHaveLength(2);
        expect([...model.of]).toEqual([0, 0, 1, 1, 2, 2]);
        expect(model.materials.map(m => m?.light?.texture)).toEqual([undefined, -1, -2]);
    });
});

describe('a piece’s place', () => {
    it('is its size, then its turns about x, y and z in that order, then its move', () => {
        const points = Float32Array.from([0, 1, 0, 1, 0, 0]);
        placeBy({ at: [10, 20, 30], turn: [90, 0, 90], size: [2, 3, 1] })(points);
        /* up from y by the turn about x, where the one about z leaves it; x goes to y */
        [10, 20, 33, 10, 22, 30].forEach((n, i) => expect(points[i]).toBeCloseTo(n, 4));
    });
});
