import { describe, expect, it } from 'vitest';
import type { Material, Part } from './map-file.js';
import { dropBars, dropBlackRound, dropIslands, isBacking, isPlaceholder } from './not-the-room.js';
import type { Canvas } from './painter.js';

function part({ wide, deep = 0, colours = [[102, 102, 102]], count = 2, picture }: { wide: number; deep?: number; colours?: number[][]; count?: number; picture?: string }): Part {
    const samplers = picture === undefined ? [] : [{ name: picture, wrapS: 0, wrapT: 0, blend: 0, place: [1, 0, 0, 0, 1, 0] as const }];
    const material: Material = { name: 'm', colour: [255, 255, 255, 255], cornerColours: true, blend: 0, samplers, alpha: 255, combine: 0 };
    const corners = count * 3;
    return {
        material,
        count,
        places: new Float32Array(Array.from({ length: corners }, (_, i) => [i % 2 ? wide : 0, 0, i % 3 ? deep : 0]).flat()),
        colours: new Uint8Array(Array.from({ length: corners }, (_, i) => [...(colours[i % colours.length] ?? []), 255]).flat()),
        uvs: [],
    };
}

/* one letter a pixel: a dot is bare, k black, anything else drawn */
function canvas(rows: readonly string[]): Canvas {
    const width = rows[0]?.length ?? 0;
    const letters = rows.join('');
    const colour = (c: string): number[] => (c === '.' ? [0, 0, 0, 0] : c === 'k' ? [3, 3, 3, 255] : [200, 100, 50, 255]);
    return { width, height: rows.length, near: new Float32Array(letters.length), pixels: new Uint8Array([...letters].flatMap(colour)) };
}
const seen = ({ width, height, pixels }: Canvas): string[] =>
    Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => ((pixels[(y * width + x) * 4 + 3] ?? 0) === 0 ? '.' : (pixels[(y * width + x) * 4] ?? 0) < 10 ? 'k' : 'x')).join(''));

const round = (): boolean => true;
const beside = (): boolean => false;

describe('TTYD-26: what is no part of the room', () => {
    it('a sheet nobody coloured, a wide plain sheet, and a deep box round the room', () => {
        expect(isBacking(part({ wide: 400 }), 'solid', beside)).toBe(true);
        expect(isBacking(part({ wide: 1200, colours: [[20, 60, 200]] }), 'solid', beside)).toBe(true);
        expect(isBacking(part({ wide: 1200, deep: 1500, count: 12, colours: [[9, 9, 60], [9, 60, 9], [60, 9, 9]] }), 'solid', round)).toBe(true);
    });

    it('but not a small slab, a painted sheet, glass, or a box the player stands beside', () => {
        expect(isBacking(part({ wide: 200 }), 'solid', round)).toBe(false);
        expect(isBacking(part({ wide: 1200, picture: 'sky' }), 'solid', round)).toBe(false);
        expect(isBacking(part({ wide: 1200 }), 'clear', round)).toBe(false);
        expect(isBacking(part({ wide: 900, deep: 1500, count: 12, colours: [[9, 9, 60], [9, 60, 9], [60, 9, 9]] }), 'solid', beside)).toBe(false);
    });

    it('a picture the makers left out', () => {
        expect(isPlaceholder(part({ wide: 9, picture: 'dummy_64' }))).toBe(true);
        expect(isPlaceholder(part({ wide: 9, picture: 'poster' }))).toBe(false);
    });

    it('the black the room is boxed in with goes; black inside it stays', () => {
        const c = canvas(['kkkkkk', 'kxxxxk', 'kxkkxk', 'kxxxxk', '.kkkk.']);
        dropBlackRound(c);
        expect(seen(c)).toEqual(['......', '.xxxx.', '.xkkx.', '.xxxx.', '......']);
    });

    it('beams that stick out at the sides go, but for where a floor or a wall is', () => {
        const body = Array.from({ length: 4 }, () => '..xxxx..');
        const c = canvas([...body, 'xxxxxxxx', ...body, '..xxxxxx']);
        dropBars(c, (_, y) => y === 9);
        expect(seen(c)).toEqual([...body, '..xxxx..', ...body, '..xxxxxx']);
    });

    it('asks what stands only where something is drawn: a page of bare columns cost more than its painting', () => {
        const c = canvas(Array.from({ length: 8 }, (_, y) => (y === 3 ? 'xxxxxxxx' : '...xx...')));
        const asked: string[] = [];
        dropBars(c, (x, y) => asked.push(`${x},${y}`) < 0);
        expect(asked).toEqual(['0,3', '1,3', '2,3', '7,3', '6,3', '5,3']);
    });

    it('a piece that hangs together only further down, or round a corner, is one piece', () => {
        const rows = ['x.x.x', 'x.x.x', 'xxx.x', '....x', 'x.xxx'];
        const c = canvas(rows);
        dropIslands(c, (x, y) => (x === 2 && y === 0) || (x === 4 && y === 0));
        expect(seen(c)).toEqual(['x.x.x', 'x.x.x', 'xxx.x', '....x', '..xxx']);
    });

    it('a piece that stands apart goes, unless something there can be stood on', () => {
        const c = canvas(['xx..x..xx', 'xx..x..xx']);
        dropIslands(c, x => x < 2 || x > 6);
        expect(seen(c)).toEqual(['xx.....xx', 'xx.....xx']);
    });
});
