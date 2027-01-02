/*! Derived from projectPiki/pikmin2 (CC0-1.0): the layout of a screen's file (J2DScreen::makeHierarchyPanes, J2DPaneExBlock, J2DScrnBlockPictureParameter), its materials (J2DMaterialBlock, J2DMaterialInitData, J2DTevStageInfo) and how a pane lies on its parent (J2DPane::makePaneExStream, makeMatrix) */
import { Bytes, guard } from '@mabelguide/sdk';
import type { Rgba, TevSetup, TevStage } from './tev.js';

/*
 * A screen of a GameCube game as its file lays it out (`SCRNblo2`): panes on panes, some of them a picture with a
 * material of its own. Text, windows and indirect textures are left out.
 */

export interface PanePicture {
    readonly setup: TevSetup;
    /** the file name of each texture map its material samples */
    readonly textures: readonly (string | undefined)[];
    /** the colour and the place on the texture of each corner: left and right of the top, then of the bottom */
    readonly colours: readonly Rgba[];
    readonly at: readonly (readonly [number, number])[];
}

export interface Pane {
    readonly name: string;
    readonly isVisible: boolean;
    readonly width: number;
    readonly height: number;
    /** where it is held, from its left and its top: what it turns and grows round */
    readonly hold: readonly [number, number];
    readonly scale: readonly [number, number];
    /** degrees, against the clock */
    readonly turn: number;
    /** where its hold lies, from its parent's */
    readonly at: readonly [number, number];
    readonly picture?: PanePicture;
    readonly children: readonly Pane[];
}

const MAGIC = 'SCRNblo2';
const FIRST_BLOCK = 0x20;
const BLOCK_HEAD = 8;
const NONE = 0xffff;
const CORNERS = [0, 1, 2, 3] as const;
const ONE_TEXTURE = 256;
const rgba = (b: Bytes, at: number): Rgba => [b.readUInt8(at), b.readUInt8(at + 1), b.readUInt8(at + 2), b.readUInt8(at + 3)];

/* a list of names: a count, then where each starts, each a kind, a length and the name */
function readNames(b: Bytes, block: number): string[] {
    const list = block + b.readUInt32BE(block + 0xc);
    return Array.from({ length: b.readUInt16BE(block + BLOCK_HEAD) }, (_, i) => {
        const at = list + b.readUInt16BE(list + 2 + i * 2);
        return b.toString('latin1', at + 2, at + 2 + b.readUInt8(at + 1));
    });
}

type Material = Pick<PanePicture, 'setup' | 'textures'>;
const INIT_BYTES = 0xe8;
const STAGE_BYTES = 0x14;
/* where the block says each of its tables starts */
const TABLE = { inits: 0xc, order: 0x10, texNo: 0x38, tevOrder: 0x40, tevColour: 0x44, konst: 0x48, stageNum: 0x4c, stages: 0x50 } as const;
/* where a material says which row of a table is its own */
const OWN = { stageNum: 0x4, texNo: 0x38, konst: 0x4a, konstColour: 0x52, konstAlpha: 0x62, tevOrder: 0x72, tevColour: 0x92, stages: 0x9a } as const;
const BLACK: Rgba = [0, 0, 0, 0];
const WHITE: Rgba = [255, 255, 255, 255];

function readMaterials(b: Bytes, block: number, names: readonly string[]): Material[] {
    const table = (at: number): number => block + b.readUInt32BE(block + at);
    return Array.from({ length: b.readUInt16BE(block + BLOCK_HEAD) }, (_, i): Material => {
        const init = table(TABLE.inits) + b.readUInt16BE(table(TABLE.order) + i * 2) * INIT_BYTES;
        const row = (own: number, k: number): number | undefined => {
            const no = b.readUInt16BE(init + own + k * 2);
            return no === NONE ? undefined : no;
        };
        const s10 = (no: number): Rgba => {
            const at = table(TABLE.tevColour) + no * 8;
            return [b.readInt16BE(at), b.readInt16BE(at + 2), b.readInt16BE(at + 4), b.readInt16BE(at + 6)];
        };
        const stageOf = (k: number): TevStage => {
            const [stage, order] = [row(OWN.stages, k), row(OWN.tevOrder, k)];
            guard(stage !== undefined && order !== undefined, () => `a screen's material ${i} has no stage ${k}`);
            const at = table(TABLE.stages) + stage * STAGE_BYTES;
            const byte = (n: number): number => b.readUInt8(at + n);
            const sampled = table(TABLE.tevOrder) + order * 4;
            return {
                texCoord: b.readUInt8(sampled), texMap: b.readUInt8(sampled + 1),
                colorIn: [byte(1), byte(2), byte(3), byte(4)], colorOp: byte(5), colorBias: byte(6), colorScale: byte(7), colorReg: byte(9),
                alphaIn: [byte(0xa), byte(0xb), byte(0xc), byte(0xd)], alphaOp: byte(0xe), alphaBias: byte(0xf), alphaScale: byte(0x10), alphaReg: byte(0x12),
                kColorSel: b.readUInt8(init + OWN.konstColour + k), kAlphaSel: b.readUInt8(init + OWN.konstAlpha + k),
            };
        };
        const ofTable = (own: number, read: (no: number) => Rgba, without: Rgba): Rgba[] => CORNERS.map(k => {
            const no = row(own, k);
            return no === undefined ? without : read(no);
        });
        return {
            setup: {
                stages: Array.from({ length: b.readUInt8(table(TABLE.stageNum) + b.readUInt8(init + OWN.stageNum)) }, (_s, k) => stageOf(k)),
                registers: ofTable(OWN.tevColour, s10, BLACK),
                konst: ofTable(OWN.konst, no => rgba(b, table(TABLE.konst) + no * 4), WHITE),
            },
            textures: CORNERS.map(k => {
                const no = row(OWN.texNo, k);
                return no === undefined ? undefined : names[b.readUInt16BE(table(TABLE.texNo) + no * 2)];
            }),
        };
    });
}

/* what a pane is held by: nine ways, left to right, then top to bottom */
const held = (way: number, width: number, height: number): [number, number] => [((way % 3) * width) / 2, (Math.floor(way / 3) * height) / 2];

function readPane(b: Bytes, at: number): Omit<Pane, 'children'> {
    const f = (n: number): number => b.readFloatBE(at + n);
    const [width, height] = [f(0x20), f(0x24)];
    return {
        name: b.toString('latin1', at + 0x10, at + 0x18).replace(/\0/g, ''),
        isVisible: b.readUInt8(at + 0xc) !== 0,
        width, height,
        hold: held(b.readUInt8(at + 0xd), width, height),
        scale: [f(0x28), f(0x2c)], turn: f(0x38), at: [f(0x3c), f(0x40)],
    };
}

function readPicture(b: Bytes, at: number, materials: readonly Material[]): PanePicture | undefined {
    const own = at + BLOCK_HEAD + b.readUInt32BE(at + BLOCK_HEAD + 4);
    const material = materials[b.readUInt16BE(own + 4)];
    return material && {
        ...material,
        at: CORNERS.map(i => [b.readInt16BE(own + 0x10 + i * 4) / ONE_TEXTURE, b.readInt16BE(own + 0x12 + i * 4) / ONE_TEXTURE] as const),
        colours: CORNERS.map(i => rgba(b, own + 0x20 + i * 4)),
    };
}

/** The panes of a screen's file, as they lie on each other. */
export function readScreen(data: Uint8Array): Pane[] {
    const b = new Bytes(data);
    guard(b.toString('latin1', 0, MAGIC.length) === MAGIC, 'not a screen of the second kind');
    let at = FIRST_BLOCK;
    let names: string[] = [];
    let materials: Material[] = [];
    const next = (): { type: string; from: number } => {
        const from = at;
        const size = b.readUInt32BE(from + 4);
        guard(size >= BLOCK_HEAD, () => `a block of ${size} bytes at ${from}`);
        at += size;
        return { type: b.toString('latin1', from, from + 4), from };
    };
    const panes = (): Pane[] => {
        const found: { pane: Omit<Pane, 'children'>; children: Pane[] }[] = [];
        while (at < b.length) {
            const { type, from } = next();
            if (type === 'END1' || type === 'EXT1') break;
            if (type === 'BGN1') {
                const [children, last] = [panes(), found.at(-1)];
                if (last) last.children = children;
            } else if (type === 'TEX1') names = readNames(b, from);
            else if (type === 'MAT1') materials = readMaterials(b, from, names);
            else if (type === 'PAN2') found.push({ pane: readPane(b, from), children: [] });
            /* a picture, a text and a window hold a pane's block in their own */
            else if (/^(PIC|TBX|WIN)2$/.test(type)) {
                const picture = type === 'PIC2' ? readPicture(b, from, materials) : undefined;
                found.push({ pane: { ...readPane(b, from + BLOCK_HEAD), ...(picture ? { picture } : {}) }, children: [] });
            }
        }
        return found.map(({ pane, children }) => ({ ...pane, children }));
    };
    return panes();
}
