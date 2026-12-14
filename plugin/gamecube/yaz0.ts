/*
 * Yaz0, the compression of the GameCube's archives (and the Zelda cartridges' files): a 16-byte
 * header ("Yaz0", the decompressed size), then groups of a flag byte and eight chunks, each a
 * literal byte (flag bit 1) or a back-reference (bit 0): two bytes NR RR (distance R+1, length
 * N+2), or when N is 0, a third byte giving length +0x12.
 *
 * A copy of gameslate-shipofharkinian's plugin/zelda/tools/cartridge/yaz0.ts (this project's own
 * MIT code), tests and all, then given its size checks: plugin repos share no package, so each carries what its games need.
 */

const MAGIC = 'Yaz0';
const HEADER_BYTES = 16;
/* the longest back-reference: N = 0, then a third byte of 0xff, + 0x12 */
const MAX_RUN = 0x111;

/** The decompressed bytes of a Yaz0 block; throws on a block that isn't one or runs short. */
export function yaz0Decode(src: Uint8Array): Uint8Array {
    const magic = String.fromCharCode(src[0] ?? 0, src[1] ?? 0, src[2] ?? 0, src[3] ?? 0);
    if (magic !== MAGIC) throw new Error(`not a Yaz0 block (starts "${magic}")`);
    if (src.length < HEADER_BYTES) throw new Error(`a Yaz0 block shorter than its ${HEADER_BYTES}-byte header`);
    const size = (((src[4] ?? 0) << 24) | ((src[5] ?? 0) << 16) | ((src[6] ?? 0) << 8) | (src[7] ?? 0)) >>> 0;
    /* no chunk yields more per byte than a 3-byte back-reference's 0x111: a size past that is a
     * broken header, refused before it's allocated */
    const most = Math.ceil((src.length - HEADER_BYTES) / 3) * MAX_RUN;
    if (size > most) throw new Error(`a Yaz0 block of ${src.length} bytes says it holds ${size}`);
    const out = new Uint8Array(size);
    let s = HEADER_BYTES;
    let d = 0;
    /* the next source byte; a block that runs out before its size is broken, not short */
    const next = () => {
        if (s >= src.length) throw new Error(`Yaz0 block ends at ${d} of ${size} bytes`);
        return src[s++] ?? 0;
    };
    while (d < size) {
        const flags = next();
        for (let bit = 7; bit >= 0 && d < size; bit--) {
            if (flags & (1 << bit)) {
                out[d++] = next();
                continue;
            }
            const b1 = next();
            const b2 = next();
            const distance = (((b1 & 0x0f) << 8) | b2) + 1;
            const n = b1 >> 4;
            const length = n === 0 ? next() + 0x12 : n + 2;
            if (distance > d) throw new Error(`Yaz0 reference before the start at ${d}`);
            for (let i = 0; i < length && d < size; i++, d++) out[d] = out[d - distance] ?? 0;
        }
    }
    return out;
}
