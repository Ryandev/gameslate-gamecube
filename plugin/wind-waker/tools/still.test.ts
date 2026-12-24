import { describe, expect, it } from 'vitest';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { ModelVertex } from '../../gamecube/j3d.js';
import { renderStill, STILL_HEIGHT, STILL_WIDTH, type StillView } from './still.js';
import type { ActorModel } from './token.js';

const PAD = 4;
const FRONT: StillView = { turn: 0, above: 0 };

/* a panel facing the viewer, its foot at y 0, of one colour */
type Rgb = readonly [number, number, number];
const corner = (x: number, y: number, [r, g, b]: Rgb): ModelVertex => ({ x, y, z: 0, u: 0, v: 0, r, g, b, a: 255 });
function panel(x0: number, x1: number, y0: number, y1: number, c: Rgb): ActorModel['triangles'] {
    const [a, b, d, e] = [corner(x0, y0, c), corner(x1, y0, c), corner(x0, y1, c), corner(x1, y1, c)];
    return ([[a, b, d], [d, b, e]] as const).map(v => ({ v, texture: undefined, transparency: 'opaque', cull: 0 }));
}
const none = (): TimgTexture => {
    throw new Error('no texture');
};
const model = (...triangles: ActorModel['triangles'][]): ActorModel => ({ triangles: triangles.flat(), texture: none });
const RED: Rgb = [200, 0, 0];
const BLUE: Rgb = [0, 0, 200];

function drawn(m: ActorModel, view: StillView) {
    const img = renderStill(m, view);
    if (!img) throw new Error('nothing drawn');
    const at = (x: number, y: number) => [...img.pixels.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];
    return { ...img, at };
}

describe('Ref’s pictures of a model', () => {
    it.each([
        ['a wide one across', 400, 100, STILL_WIDTH, (STILL_WIDTH - 2 * PAD) / 4 + 2 * PAD],
        ['a tall one down', 100, 400, (STILL_HEIGHT - 2 * PAD) / 4 + 2 * PAD, STILL_HEIGHT],
    ])('TWW-62: fills %s, the picture cut to it with a clear edge', (_, w, h, width, height) => {
        const img = drawn(model(panel(0, w, 0, h, RED)), FRONT);
        expect([img.width, img.height]).toEqual([width, height]);
        expect(img.at(0, Math.floor(img.height / 2))[3]).toBe(0);
        expect(img.at(Math.floor(img.width / 2), 0)[3]).toBe(0);
        expect(img.at(PAD + 1, PAD + 1)[3]).toBe(255);
    });

    it('TWW-62: shows only the part of the model the view cuts it to', () => {
        /* blue in the top left quarter, red elsewhere */
        const m = model(panel(0, 50, 50, 100, BLUE), panel(50, 100, 50, 100, RED), panel(0, 100, 0, 50, RED));
        const whole = drawn(m, FRONT);
        const middle = (img: ReturnType<typeof drawn>) => img.at(Math.floor(img.width / 2), Math.floor(img.height / 2));
        expect(whole.at(whole.width - PAD - 2, PAD + 2)[0]).toBeGreaterThan(0);
        const quarter = drawn(m, { ...FRONT, cut: { right: 0.5, bottom: 0.5 } });
        expect([quarter.width, quarter.height]).toEqual([STILL_HEIGHT, STILL_HEIGHT]);
        expect(middle(quarter)[0]).toBe(0);
        expect(middle(quarter)[2]).toBeGreaterThan(100);
        const other = drawn(m, { ...FRONT, cut: { left: 0.5, top: 0.5 } });
        expect(middle(other)[0]).toBeGreaterThan(100);
        expect(middle(other)[2]).toBe(0);
    });

    it('TWW-62: smooths an edge that crosses a pixel, in the model’s own colour', () => {
        /* a leaning edge: somewhere it covers part of a pixel */
        const lean = model([{ v: [corner(0, 0, RED), corner(100, 0, RED), corner(30, 100, RED)], texture: undefined, transparency: 'opaque', cull: 0 }]);
        const img = drawn(lean, FRONT);
        const full = img.at(Math.floor(img.width / 2), img.height - PAD - 10);
        const edges = Array.from({ length: img.width * img.height }, (_, i) => img.at(i % img.width, Math.floor(i / img.width))).filter(p => (p[3] ?? 0) > 0 && (p[3] ?? 0) < 255);
        expect(edges.length).toBeGreaterThan(50);
        for (const p of edges) expect(p.slice(0, 3)).toEqual(full.slice(0, 3));
    });

    it('draws nothing of no triangles, and refuses a cut with nothing in it', () => {
        expect(renderStill(model(), FRONT)).toBeUndefined();
        expect(() => renderStill(model(panel(0, 10, 0, 10, RED)), { ...FRONT, cut: { left: 0.6, right: 0.4 } })).toThrow(/cut to nothing/);
    });
});
