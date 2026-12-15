import { describe, expect, it } from 'vitest';
import { readBmg } from './bmg.js';

/* A BMG made here: a header, INF1 with `entryBytes`-byte entries (text offset, number), DAT1. */
function buildBmg(messages: readonly [number, number[] | null][], entryBytes = 0x18): Uint8Array {
    const text: number[] = [0];
    const entries: number[][] = [];
    for (const [no, bytes] of messages) {
        const at = bytes ? text.length : 0;
        if (bytes) text.push(...bytes, 0);
        const e = new Array<number>(entryBytes).fill(0);
        e.splice(0, 6, at >>> 24, (at >>> 16) & 0xff, (at >>> 8) & 0xff, at & 0xff, no >>> 8, no & 0xff);
        entries.push(e);
    }
    const u32 = (n: number) => [n >>> 24, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
    const u16 = (n: number) => [n >>> 8, n & 0xff];
    const infBody = [...u16(entries.length), ...u16(entryBytes), 0, 0, 0, 0, ...entries.flat()];
    const inf = [...'INF1'].map(c => c.charCodeAt(0)).concat(u32(8 + infBody.length), infBody);
    const dat = [...'DAT1'].map(c => c.charCodeAt(0)).concat(u32(8 + text.length), text);
    const header = [...'MESGbmg1'].map(c => c.charCodeAt(0)).concat(u32(0x20 + inf.length + dat.length), u32(2));
    while (header.length < 0x20) header.push(0);
    return Uint8Array.from([...header, ...inf, ...dat]);
}

const ascii = (s: string) => [...s].map(c => c.charCodeAt(0));

describe('BMG messages', () => {
    it('reads each message by its number, its control codes dropped and its lines split', () => {
        const got = readBmg(
            buildBmg([
                [0x37dd, [0x1a, 5, 0, 0, 0, ...ascii('Name'), 0x0a, ...ascii('two')]],
                [0x0001, ascii('one')],
            ]),
        );
        expect(got.get(0x37dd)).toEqual(['Name', 'two']);
        expect(got.get(0x0001)).toEqual(['one']);
    });

    it('skips an entry with no text, as the game does', () =>
        expect(readBmg(buildBmg([[7, null]])).has(7)).toBe(false));

    it('stops at the blocks the header counts, past any padding', () =>
        expect(readBmg(Uint8Array.from([...buildBmg([[3, ascii('x')]]), ...new Array<number>(0x20).fill(0)])).get(3)).toEqual(['x']));

    it('reads entries of the size INF1 says', () =>
        expect(readBmg(buildBmg([[3, ascii('x')]], 0x08)).get(3)).toEqual(['x']));

    it.each([
        ['not a BMG', Uint8Array.from(ascii('RARC').concat(new Array<number>(40).fill(0))), /not a MESGbmg1/],
        ['a block running past the file', buildBmg([[1, ascii('x')]]).slice(0, 0x30), /runs past the file/],
        ['two INF1 blocks', (() => {
            const b = buildBmg([[1, ascii('x')]]);
            const inf = b.subarray(0x20, 0x20 + new DataView(b.buffer).getUint32(0x24));
            return Uint8Array.from([...b, ...inf]).map((v, i) => (i === 0xf ? 3 : v));
        })(), /two INF1 blocks/],
        ['a file shorter than its header', Uint8Array.from(ascii('MESGbmg1')), /not a MESGbmg1/],
        ['no DAT1 block', (() => {
            const b = buildBmg([[1, ascii('x')]]);
            return b.subarray(0, 0x20 + new DataView(b.buffer).getUint32(0x24)).map((v, i) => (i === 0xf ? 1 : v));
        })(), /no INF1 or DAT1/],
        ['more blocks than the file holds', buildBmg([[1, ascii('x')]]).map((v, i) => (i === 0xf ? 3 : v)), /block at .* runs past/],
        ['entries smaller than an offset and a number', buildBmg([[1, ascii('x')]], 4), /don't fit INF1/],
        ['more entries than INF1 holds', buildBmg([[1, ascii('x')]]).map((v, i) => (i === 0x29 ? 9 : v)), /9 entries .* don't fit/],
        ['a control code of no length', buildBmg([[1, [0x1a, 0, ...ascii('x')]]]), /is 0 bytes/],
        ['a control code of one byte', buildBmg([[1, [0x1a, 1, ...ascii('x')]]]), /is 1 bytes/],
        ['a text with no end', buildBmg([[1, ascii('x')]]).map((v, i, a) => (i === a.length - 1 ? 0x41 : v)), /has no end/],
    ] as const)('refuses %s', (_, file, why) => expect(() => readBmg(file)).toThrow(why));
});
