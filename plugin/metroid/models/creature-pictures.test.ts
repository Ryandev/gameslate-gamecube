import { Bytes } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { withMetroidModule } from '../../testing/wasm.js';
import { boss, creature, drawnBy } from '../log/creature-pages.js';
import type { LogEntry, Look } from '../log/read-log.js';
import type { Pak } from '../pak.js';
import { put } from '../rooms/wasm.js';
import { portraits } from './creature-pictures.js';
import { sparkPicture } from './spark-picture.js';

withMetroidModule();

const entry = (key: string, look?: Look): LogEntry => ({ id: 1, place: 0, group: 'creatures', key, title: key, goes: false, places: [{ world: 'ruins', room: 3, at: [0, 0, 0], look }] });

describe('PRIME-28, ECHOES-28: every creature has its picture', () => {
    it('refuses one there is nothing to draw with, by its name', () => {
        expect(() => portraits([boss('Mecha', 'x')], [entry('Mecha')])).toThrow(/nothing to draw Mecha with/);
        expect(() => portraits([drawnBy(boss('Mecha', 'x'), { lit: true })], [entry('Mecha')])).toThrow(/Mecha/);
    });

    it('takes the things of its room, or a spark, for one that has no look', () => {
        const [by] = portraits([drawnBy(boss('Mecha', 'x'), { things: [0x30001] })], [entry('Mecha')]);
        expect(by).toMatchObject({ id: 'creature-mecha', world: 'ruins', room: 3, words: { things: [0x30001] } });
        expect(portraits([drawnBy(creature('Cloud', 'x'), { spark: { file: 7, colour: [1, 1, 1] } })], [entry('Cloud')])).toHaveLength(1);
    });

    it('leaves out one that is in none of the worlds read', () => {
        expect(portraits([creature('Bat', 'x')], [])).toEqual([]);
    });
});

/* a texture of one dot, its red in two bytes with the rest; the spark's file names it */
const dot = (red: number, green: number): Uint8Array => {
    const v = new DataView(new ArrayBuffer(12 + 32));
    [7, 0x00040004, 1].forEach((n, i) => v.setUint32(i * 4, n));
    for (let i = 0; i < 16; i++) v.setUint16(12 + i * 2, (red << 11) | (green << 5));
    return new Uint8Array(v.buffer);
};
const pakWith = (texture: Uint8Array): Pak => ({
    ids: () => [0x01020304],
    named: () => expect.unreachable('a texture goes by its number'),
    inModule: () => ({ at: put(texture), size: texture.length }),
    read: () => new Bytes(Uint8Array.of(9, 9, 9, 1, 2, 3, 4, 9)),
    open: () => expect.unreachable('a spark is read whole'),
});

describe('a creature that is a cloud, by one of its sparks', () => {
    const first = (adds?: true) => [...sparkPicture(pakWith(dot(15, 0)), { file: 7, colour: [0.5, 1, 1], ...(adds ? { adds } : {}) }).pixels.subarray(0, 4)];

    it('has the game’s colour', () => {
        expect(first()).toEqual([62, 0, 0, 255]);
    });

    it('is as clear as it is dark where it only adds light', () => {
        expect(first(true)).toEqual([128, 0, 0, 123]);
    });
});
