/*! Derived from doldecomp/sms (CC0-1.0): the layout of a screen's file of the first kind (J2DPane's and J2DPicture's constructors, JUTResReference::getResource), how a pane is held (J2DPane::setBasePosition, makeMatrix) and the stages a picture is drawn with (J2DPicture::setTevMode) */
import { Bytes, guard } from '@mabelguide/sdk';
import type { Pane, PanePicture } from './blo.js';
import type { Rgba, TevStage } from './tev.js';

/*
 * A screen of an older GameCube game (`SCRNblo1`), as the panes `blo.ts` reads from the newer kind. Every picture
 * fills its pane. Texts and windows are left empty.
 */

const MAGIC = 'SCRNblo1';
const FIRST_BLOCK = 0x20;
const BLOCK_HEAD = 8;
/* fields each pane has: the rest are there as its count says */
const PANE_FIELDS = 6;
const PICTURE_FIELDS = 3;
const BY_NAME = 2;
const CLEAR: Rgba = [0, 0, 0, 0];
const WHITE: Rgba = [255, 255, 255, 255];
const CORNERS = [0, 1, 2, 3] as const;
const FILLED = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;

const NO_MAP = 0xff;
const plain = { colorOp: 0, colorBias: 0, colorScale: 0, colorReg: 0, alphaOp: 0, alphaBias: 0, alphaScale: 0, alphaReg: 0, texCoord: 0, kColorSel: 0, kAlphaSel: 0 } as const;
/* the texture mixes two colours, and the corners' colour goes over that */
const STAGES: readonly TevStage[] = [
    { ...plain, texMap: 0, colorIn: [2, 4, 8, 15], alphaIn: [1, 2, 4, 7] },
    { ...plain, texMap: NO_MAP, colorIn: [15, 0, 10, 15], alphaIn: [7, 0, 5, 7] },
];

/** Reads on from a place, field by field. */
class Fields {
    constructor(private readonly b: Bytes, public at: number) {}
    u8 = (): number => this.b.readUInt8(this.at++);
    s16 = (): number => this.b.readInt16BE((this.at += 2) - 2);
    u16 = (): number => this.b.readUInt16BE((this.at += 2) - 2);
    colour = (): Rgba => [this.u8(), this.u8(), this.u8(), this.u8()];
    text(length: number): string {
        this.at += length;
        return this.b.toString('latin1', this.at - length, this.at);
    }
    /** a file's name, or none */
    file(): string | undefined {
        const [kind, length] = [this.u8(), this.u8()];
        const name = this.text(length);
        return kind >= BY_NAME ? name : undefined;
    }
    align(): void {
        this.at = Math.ceil(this.at / 4) * 4;
    }
}

/** What a picture's file goes over, and how: its alpha is the pane's. */
function readPicture(f: Fields, alpha: number): PanePicture | undefined {
    const more = f.u8() - PICTURE_FIELDS;
    const texture = f.file();
    f.file();
    f.u8();
    if (more > 0) f.u8();
    if (more > 1) f.u8();
    const colour = (field: number, without: Rgba): Rgba => (more > field ? f.colour() : without);
    const [black, white] = [colour(2, CLEAR), colour(3, WHITE)];
    const colours = CORNERS.map(i => colour(4 + i, WHITE)).map(([r, g, b, a]): Rgba => [r, g, b, (a * alpha) / 255]);
    return texture === undefined ? undefined : { setup: { stages: STAGES, registers: [black, white, CLEAR, CLEAR], konst: [] }, textures: [texture], colours, at: FILLED };
}

function readPane(f: Fields, type: string, parentHold: readonly [number, number]): Omit<Pane, 'children'> {
    const more = f.u8() - PANE_FIELDS;
    const isVisible = f.u8() !== 0;
    f.u16();
    const name = f.text(4).replace(/\0/g, '');
    const [x, y, width, height] = [f.s16(), f.s16(), f.s16(), f.s16()];
    const turn = more > 0 ? f.u16() : 0;
    const way = more > 1 ? f.u8() : 0;
    const alpha = more > 2 ? f.u8() : 255;
    if (more > 3) f.u8();
    f.align();
    const hold: [number, number] = [((way % 3) * width) / 2, (Math.floor(way / 3) * height) / 2];
    const picture = type === 'PIC1' ? readPicture(f, alpha) : undefined;
    return { name, isVisible, width, height, hold, scale: [1, 1], turn, at: [x + hold[0] - parentHold[0], y + hold[1] - parentHold[1]], ...(picture ? { picture } : {}) };
}

/** The panes of a screen's file, as they lie on each other. */
export function readFirstScreen(data: Uint8Array): Pane[] {
    const b = new Bytes(data);
    guard(b.toString('latin1', 0, MAGIC.length) === MAGIC, 'not a screen of the first kind');
    let at = FIRST_BLOCK;
    const panes = (hold: readonly [number, number]): Pane[] => {
        const found: { pane: Omit<Pane, 'children'>; children: readonly Pane[] }[] = [];
        while (at + BLOCK_HEAD <= b.length) {
            const from = at;
            const type = b.toString('latin1', from, from + 4);
            const size = b.readUInt32BE(from + 4);
            guard(size >= BLOCK_HEAD, () => `a block of ${size} bytes at ${from}`);
            at += size;
            if (type === 'END1' || type === 'EXT1') break;
            const last = found.at(-1);
            if (type === 'BGN1') {
                if (last) last.children = panes(last.pane.hold);
            } else if (/^(PAN|PIC|WIN|TBX)1$/.test(type)) found.push({ pane: readPane(new Fields(b, from + BLOCK_HEAD), type, hold), children: [] });
        }
        return found.map(({ pane, children }) => ({ ...pane, children }));
    };
    return panes([0, 0]);
}
