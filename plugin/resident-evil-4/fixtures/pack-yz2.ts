/*! Derived from adonis-singh/re4 (CC0-1.0): tools/motion/yz2.py, its description of the yz2 stream */
import { writer } from '../../gamecube/fixtures/fake-disc.js';

/* Hand-made yz2 streams for tests, coded as the decoder's own counting (tools/wasm/room-pictures.as) has it. */

const MAIN_SYMBOLS = 0x500;
const SIDE_SYMBOLS = 0x100;
const COUNT_TOTAL = 0x8000;
const FULL_BITS = 15;

/** How often each symbol came, and the shares the coder divides its range by. */
class SymbolCounts {
    readonly share: Uint16Array;
    readonly start: Uint16Array;
    private readonly seen: Uint16Array;
    private total: number;
    private bits: number;

    constructor(private readonly size: number) {
        this.share = new Uint16Array(size);
        this.start = new Uint16Array(size);
        this.seen = new Uint16Array(size).fill(1);
        this.total = size;
        this.bits = Math.floor(Math.log2(size)) + 1;
        const each = Math.floor(COUNT_TOTAL / size);
        const over = COUNT_TOTAL % size;
        this.deal(i => each + (i < over ? 1 : 0));
    }

    private deal(shareOf: (symbol: number) => number): void {
        let sum = 0;
        for (let i = 0; i < this.size; i++) {
            const n = shareOf(i);
            this.share[i] = n;
            this.start[i] = sum;
            sum += n;
        }
    }

    /** Counts a symbol; the shares are dealt again at each doubling, then each time the total fills. */
    count(symbol: number): void {
        const { seen } = this;
        seen[symbol] = (seen[symbol] ?? 0) + 1;
        this.total++;
        if (this.bits < FULL_BITS) {
            if (this.total !== 1 << this.bits) return;
            const shift = FULL_BITS - this.bits;
            this.deal(i => (seen[i] ?? 0) << shift);
            this.bits++;
            return;
        }
        if (this.total < COUNT_TOTAL) return;
        this.deal(i => seen[i] ?? 0);
        this.total = 0;
        for (let i = 0; i < this.size; i++) {
            const n = seen[i] ?? 0;
            const half = n > 1 ? n >> 1 : n;
            seen[i] = half;
            this.total += half;
        }
    }
}

/** One step of a packed stream: a byte, or an earlier run by its number and length. */
export type PackStep = { readonly byte: number } | { readonly run: number; readonly length?: number };

const COUNT_BITS = 14;

/** A yz2 stream that unpacks by these steps, coded as the reader's own counting has it. */
export function packYz2(steps: readonly PackStep[], unpacked: number): Uint8Array {
    const main = new SymbolCounts(MAIN_SYMBOLS);
    const side = new SymbolCounts(SIDE_SYMBOLS);
    let low = 0n;
    let range = 0x80;
    let bytes = 1;
    const code = (symbol: number, counts: SymbolCounts): void => {
        while (range <= 0x800000) {
            low <<= 8n;
            range = (range << 8) >>> 0;
            bytes++;
        }
        const step = range >>> COUNT_BITS;
        low += BigInt(step) * BigInt(counts.start[symbol] ?? 0);
        range = (step * (counts.share[symbol] ?? 0)) >>> 1;
        counts.count(symbol);
    };
    for (const step of steps) {
        if ('byte' in step) {
            code(0x400 + step.byte, main);
        } else if (step.length === undefined) {
            code(0x200 + step.run, main);
        } else {
            code(step.run, main);
            const more = step.length + 1;
            if (more > 2 && more < 0x100) {
                code(more, side);
            } else {
                /* its number of bytes, as four less, and then the length by bytes */
                code(2, side);
                code(more >> 8, side);
                code(more & 0xff, side);
            }
        }
    }
    const coded = low.toString(16).padStart(bytes * 2, '0');
    const w = writer().ascii(`  1000 ${unpacked.toString(16)} `).pad(0x20);
    for (let i = 0; i < coded.length; i += 2) w.u8(parseInt(coded.slice(i, i + 2), 16));
    /* the reader looks a little past the last symbol */
    return w.pad(w.length + 8).done();
}
