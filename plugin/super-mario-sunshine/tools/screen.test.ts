import { expect, it } from 'vitest';
import { GX_TF } from '../../gamecube/bti.js';
import { buildFirstScreen } from '../../gamecube/fixtures/fake-blo1.js';
import { writer } from '../../gamecube/fixtures/fake-disc.js';
import { ON_SCREEN } from '../guide/screen.js';
import { drawScreen, SCREEN_SIZE } from './screen.js';

const white = (): Uint8Array => {
    const w = writer().u8(GX_TF.RGB5A3).u8(0).u16(4).u16(4).pad(0x1c).u32(0x20);
    for (let i = 0; i < 16; i++) w.u16(0xffff);
    return w.done();
};

it('SUNSHINE-54: the picture has the parts that are always there, and none the story gives later', () => {
    const files = new Map([
        ...['a', 'coin_number_0', 'coin_number_3', 'coin_number_8'].map((n): [string, Uint8Array] => [`timg/${n}.bti`, white()]),
        ['scrn/standard_1.blo', buildFirstScreen([{
            name: 'ROOT', box: [0, 0, 600, 480], on: [
                { name: 'c_0', box: [100, 100, 10, 10], on: [{ name: 'c_n1', box: [0, 0, 4, 4], picture: 'coin_number_0.bti' }, { name: 'c_n3', box: [8, 0, 4, 4], picture: 'coin_number_0.bti' }] },
                { name: 'w_0', box: [200, 100, 10, 10], on: [{ name: 'nz02', box: [0, 0, 4, 4], isHidden: true, picture: 'a.bti' }, { name: 'nz03', box: [8, 0, 4, 4], picture: 'a.bti' }, { name: 'j_ic', box: [16, 0, 4, 4], picture: 'a.bti' }] },
                { name: 'r_0', box: [300, 100, 10, 10], on: [{ name: 'r_ic', box: [0, 0, 4, 4], picture: 'a.bti' }] },
            ],
        }])],
    ]);
    const { width, height, pixels } = drawScreen(files);
    expect({ width, height }).toEqual(SCREEN_SIZE);
    const isLit = (x: number): boolean => pixels[(102 * width + x) * 4] === 255;
    /* coins and the Hover Nozzle; not a third digit, the Rocket Nozzle, the juice or the red coins */
    expect([102, 110, 202, 210, 218, 302].map(isLit)).toEqual([true, false, true, false, false, false]);
});

it('SUNSHINE-54: every part of the picture has its number', () => {
    expect(ON_SCREEN.kind === 'onScreen' && ON_SCREEN.callouts.every(c => c.at)).toBe(true);
});
