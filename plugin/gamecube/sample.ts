import type { RgbaImage } from './bti.js';

/** A picture's colour at a place between its points, each weighed by how solid it is; past its edge is nothing. */
export function sampleBetween({ width, height, pixels }: RgbaImage, x: number, y: number): [number, number, number, number] {
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const sum: [number, number, number, number] = [0, 0, 0, 0];
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const [px, py] = [x0 + dx, y0 + dy];
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const at = (py * width + px) * 4;
        const a = (pixels[at + 3] ?? 0) * (1 - Math.abs(x - px)) * (1 - Math.abs(y - py));
        sum[0] += (pixels[at] ?? 0) * a;
        sum[1] += (pixels[at + 1] ?? 0) * a;
        sum[2] += (pixels[at + 2] ?? 0) * a;
        sum[3] += a;
    }
    const a = sum[3];
    return a === 0 ? sum : [sum[0] / a, sum[1] / a, sum[2] / a, a];
}
