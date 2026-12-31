/*! Derived from projectPiki/pikmin2 (CC0-1.0): how the game keeps an area between two visits (GeneratorCache, Generator::write in its memory form, each thing's doWrite and doSave) */
import { guard } from '@mabelguide/sdk';
import { FileReader } from '../pikmin/tools/reader.js';

/*
 * What the game remembers of an area he has left, packed end to end: what places each thing, then
 * how far the things it keeps have come (how much of a gate is down, of a bridge built), then the
 * Pikmin left in the ground. No record says how long it is, so each is walked; coming out at the
 * very sizes the game wrote beside them says the walk was right.
 */

export interface KeptSizes {
    readonly placers: number;
    readonly things: number;
    /** and how many bytes each of the two is */
    readonly bytes: readonly [placers: number, things: number];
}

export interface KeptWork {
    readonly spot: readonly [number, number];
    readonly done: boolean;
}

/** Where the game says a thing stands once it has been kept: in whole units, whatever its files say. */
export const keptSpot = (at: number, off: number): number => Math.trunc(Math.trunc(at) + off);

/** What of a thing is kept (its placer's own flags): how far it has come, and where it lies. */
export const KEEPS = { placer: 1, thing: 2, place: 8 } as const;
/** The parts a gate falls in (ItemGate's mMaxSegments). */
const GATE_PARTS = 3;
/** What the game writes for the work left on a bridge that has none. */
const BRIDGE_BUILT = 999;
/** What of the things a weight goes on it is (DFTYPE_PaperBag). */
export const PAPER_BAG = 0;

type Item = 'gate' | 'bridge' | 'bag' | 'seesaw' | 'clog' | 'rock' | 'other';
type Placed = Item | 'treasure' | 'creature';

interface Placer {
    readonly keeps: number;
    readonly gone: boolean;
    readonly spot: readonly [number, number];
    readonly thing: Placed;
}

function readItem(f: FileReader): Item {
    const id = f.id();
    f.skip(12 + 4);
    switch (id) {
        case 'gate':
            f.skip(4 + 1);
            return 'gate';
        case 'dgat':
            f.skip(4);
            return 'gate';
        case 'brdg':
            f.skip(2);
            return 'bridge';
        case 'dwfl': {
            f.skip(2 + 2);
            const type = f.u8();
            f.skip(4);
            return type === PAPER_BAG ? 'bag' : 'seesaw';
        }
        case 'barl':
            return 'clog';
        case 'rock':
            return 'rock';
        case 'plnt':
            f.skip(2);
            return 'other';
        default:
            guard(false, () => `pikmin-2: the game keeps no ${JSON.stringify(id)} between days`);
    }
}

/* some creatures are told more of: a posy, a honeywisp, a boulder, an electric wire */
const MORE_OF: ReadonlyMap<number, number> = new Map([[0, 3], [16, 8], [19, 12], [22, 4]]);

function readThing(f: FileReader): Placed {
    const id = f.id();
    switch (id) {
        case 'item':
            return readItem(f);
        case 'pelt':
            f.skip(1 + 12 + 4 + 2);
            return 'treasure';
        case 'teki': {
            const creature = f.s16();
            f.skip(1 + 2 + 4 + 1 + 4 + 4 + 2 + 8 + 4 + (MORE_OF.get(creature) ?? 0));
            return 'creature';
        }
        default:
            guard(false, () => `pikmin-2: the game keeps no ${JSON.stringify(id)} between days`);
    }
}

function readPlacer(f: FileReader): Placer {
    f.skip(4);
    const keeps = f.s16();
    f.skip(2);
    /* a name is never kept */
    guard(f.u8() === 0, () => `pikmin-2: a placer with a name at ${f.at}`);
    const gone = f.s16() > 0;
    f.skip(2 + 2);
    const [x, , z] = [f.s16(), f.s16(), f.s16()];
    return { keeps, gone, spot: [x, z], thing: readThing(f) };
}

/** How far one thing has come; undefined where there is nothing to be done with it. */
function readDone(f: FileReader, { keeps, thing }: Placer): boolean | undefined {
    if (keeps & KEEPS.place) f.skip(12);
    switch (thing) {
        case 'gate':
            f.skip(4);
            return f.u32() >= GATE_PARTS;
        case 'bridge':
            f.skip(4);
            return f.f32() === BRIDGE_BUILT;
        case 'bag':
            return f.u8() !== 0;
        case 'clog':
            /* whether it still stands */
            return f.u8() === 0;
        case 'rock':
            f.skip(12);
            return undefined;
        case 'treasure':
            f.skip(1);
            return undefined;
        case 'seesaw':
        case 'creature':
        case 'other':
            return undefined;
    }
}

const WORKS: ReadonlySet<Placed> = new Set(['gate', 'bridge', 'bag', 'clog']);

export function readKept(data: Uint8Array, { placers, things, bytes: [ofPlacers, ofThings] }: KeptSizes): KeptWork[] {
    const f = new FileReader(data);
    const ends = (what: string, at: number): void => guard(f.at === at, () => `pikmin-2: the ${what} the game keeps end at ${f.at}, not ${at}`);
    const placed = Array.from({ length: placers }, () => readPlacer(f));
    ends('placers', ofPlacers);
    const done = new Map<Placer, boolean | undefined>();
    for (let i = 0; i < things; i++) {
        const at = f.u32();
        const placer = placed[at];
        guard(placer !== undefined && (placer.keeps & KEEPS.thing) !== 0, () => `pikmin-2: the game keeps a thing of placer ${at}`);
        done.set(placer, readDone(f, placer));
    }
    ends('things', ofPlacers + ofThings);
    /* a clog knocked out is gone, and only its placer is left to say so */
    return placed.filter(p => WORKS.has(p.thing) && (p.keeps & KEEPS.thing) !== 0).map(p => ({ spot: p.spot, done: done.get(p) ?? p.gone }));
}
