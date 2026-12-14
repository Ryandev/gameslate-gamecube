import { describe, expect, it } from 'vitest';
import { buildDzb, square, wall } from '../fixtures/fake-stage.js';
import { ATTRIBUTE, isGround, parseDzb } from './dzb.js';

describe('room collision (dzb)', () => {
    it('reads each triangle with its corners, facing, exit and surface', () => {
        const tris = parseDzb(buildDzb([...square(0, 0, 100, 100, 5), wall(0, 0, 2)]));
        expect(tris).toHaveLength(3);
        expect(tris[0]).toMatchObject({ a: { x: 0, y: 5, z: 0 }, c: { x: 100, y: 5, z: 100 }, exitId: 0x3f, attribute: 0 });
        expect(tris[0]?.normalY).toBeCloseTo(1);
        expect(tris[2]).toMatchObject({ normalY: 0, exitId: 2 });
    });

    it("takes as ground what faces up at least half way, isn't a void and doesn't let Link through", () => {
        const [up, , side] = parseDzb(buildDzb([...square(0, 0, 10, 10), wall(0, 0, 1)]));
        const [voidTri] = parseDzb(buildDzb(square(0, 0, 10, 10, 0, { attribute: ATTRIBUTE.VOID })));
        /* a slope of 60 degrees (normal y 0.5) is still ground, as cBgW_CheckBGround's >= */
        const [slope] = parseDzb(
            buildDzb([{ points: [[0, 0, 0], [0, 0, 10], [10, 10 * Math.sqrt(3), 0]] }]),
        );
        expect(up && isGround(up)).toBe(true);
        expect(side && isGround(side)).toBe(false);
        expect(voidTri && isGround(voidTri)).toBe(false);
        const [through] = parseDzb(buildDzb(square(0, 0, 10, 10, 0, { info3: 0x04 })));
        const [cameraOnly] = parseDzb(buildDzb(square(0, 0, 10, 10, 0, { info3: 0x01 })));
        expect(through).toMatchObject({ linkThrough: true });
        expect(through && isGround(through)).toBe(false);
        expect(cameraOnly && isGround(cameraOnly)).toBe(true);
        /* ground code 4 restarts the room on landing (checkFallCode): a pit's floor, not ground */
        const [fall] = parseDzb(buildDzb(square(0, 0, 10, 10, 0, { groundCode: 4 })));
        expect(fall).toMatchObject({ groundCode: 4 });
        expect(fall && isGround(fall)).toBe(false);
        expect(slope?.normalY).toBeCloseTo(0.5, 5);
        /* upside down (a ceiling) is not ground */
        const [ceiling] = parseDzb(buildDzb([{ points: [[0, 0, 0], [10, 0, 10], [0, 0, 10]] }]));
        expect(ceiling && isGround(ceiling)).toBe(false);
    });

    it('refuses a triangle naming a vertex or poly info the file has not got', () => {
        const dzb = buildDzb(square(0, 0, 10, 10));
        const badVertex = dzb.slice();
        new DataView(badVertex.buffer).setUint16(new DataView(dzb.buffer).getUint32(0xc), 99);
        expect(() => parseDzb(badVertex)).toThrow(/vertex 99 of 6/);
        const badInfo = dzb.slice();
        new DataView(badInfo.buffer).setUint16(new DataView(dzb.buffer).getUint32(0xc) + 6, 7);
        expect(() => parseDzb(badInfo)).toThrow(/poly info 7 of 2/);
        expect(() => parseDzb(new Uint8Array(8))).toThrow(/shorter than its header/);
    });
});
