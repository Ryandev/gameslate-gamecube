/*! Derived from projectPiki/pikmin (CC0-1.0): what an area places and how a .gen file says it (GeneratorMgr::read, Generator::read, GenBase::read, Parameters::read and each GenObject's doRead) */
import { guard } from '@mabelguide/sdk';
import { FileReader } from './reader.js';

/*
 * A .gen file lists what an area places: a creature, a ship part, a wall, a bridge, each with
 * where it stands. Its names and versions are four letters written back to front.
 */

export type Placed =
    | { readonly kind: 'item'; readonly item: string; readonly colour: number }
    | { readonly kind: 'pellet'; readonly pellet: string }
    | { readonly kind: 'creature'; readonly type: number; /** the ship part it holds */ readonly pellet: string }
    /** `carries`: the ship part it holds, by its place in the game's list of things to carry */
    | { readonly kind: 'boss'; readonly boss: number; readonly colour: number; readonly carries: number | undefined }
    | { readonly kind: 'work'; readonly work: string; readonly shape: string; readonly to: readonly [number, number, number] | undefined; /** how many Pikmin it takes to move */ readonly pushers: number }
    | { readonly kind: 'other'; readonly id: string };

export interface Generator {
    readonly name: string;
    readonly thing: Placed;
    readonly at: readonly [number, number, number];
    /** which way it faces, in degrees; undefined where the game draws it by chance */
    readonly facingDeg: number | undefined;
    readonly count: number;
    /** days before it comes back once beaten */
    readonly respawnDays: number;
}

export interface GenFile {
    readonly start: readonly [number, number, number];
    readonly generators: readonly Generator[];
}

type Values = ReadonlyMap<string, number>;

const NO_MORE = 0xffffffff;

/** A run of settings, each a three-letter name and its value, ended by all ones. */
function readValues(f: FileReader): Values {
    const values = new Map<string, number>();
    for (;;) {
        const from = f.at;
        if (f.u32() === NO_MORE) return values;
        f.at = from;
        const name = f.text(3);
        const size = f.u8();
        guard(size === 4, () => `setting ${name} is ${size} bytes`);
        values.set(name, f.u32());
    }
}

const longText = (f: FileReader): string => f.text(f.u32());
const version = (f: FileReader): number => {
    const [a, b, c, d] = f.rgba();
    return ((d << 24) | (c << 16) | (b << 8) | a) >>> 0;
};
const VERSION = { V00: 0x76302e30, V02: 0x76302e32, V03: 0x76302e33 } as const;

function readCreature(f: FileReader, v: number): Placed {
    guard(v >= 9, () => `a creature of version ${v}, older than any on the disc`);
    const type = f.u8();
    f.skip(2);
    const pellet = f.id();
    f.skip(v === 9 ? 7 * 4 : 10 * 4);
    return { kind: 'creature', type, pellet };
}

function readBoss(f: FileReader, v: number): Placed {
    guard(v === 2, () => `a boss of version ${v}, older than any on the disc`);
    const packed = f.u32();
    const carries = (packed >>> 12) - 1;
    return { kind: 'boss', boss: packed & 0xf, colour: (packed >>> 6) & 3, carries: carries < 0 ? undefined : carries };
}

/* what the game asks where a file doesn't say */
const PUSHERS = 10;

function readWork(f: FileReader, v: number): Placed {
    const work = longText(f);
    const shape = v === VERSION.V02 || v === VERSION.V03 ? longText(f) : '';
    return { kind: 'work', work, shape, to: v === VERSION.V03 && work === 'move stone' ? f.vec3() : undefined, pushers: PUSHERS };
}

/* a part of the map that moves between two spots */
function skipMapPart(f: FileReader): void {
    f.skip(8);
    if (f.u32() === 1) f.skip(6 * 4);
}

const KNOWN: ReadonlySet<string> = new Set(['item', 'pelt', 'teki', 'boss', 'work', 'mpar', 'plnt', 'mobj', 'actr', 'piki', 'navi', 'debg']);

function readThing(f: FileReader): Placed {
    const id = f.id();
    /* the game makes nothing of a kind it doesn't know, reads no more of it and goes on to the next field */
    if (!KNOWN.has(id)) return { kind: 'other', id };
    const v = version(f);
    const thing = ((): Placed => {
        switch (id) {
            case 'item': {
                const item = longText(f);
                if (v !== VERSION.V00) f.skip(64);
                return { kind: 'item', item, colour: 0 };
            }
            case 'pelt':
                return { kind: 'pellet', pellet: f.id() };
            case 'teki':
                return readCreature(f, v);
            case 'boss':
                return readBoss(f, v);
            case 'work':
                return readWork(f, v);
            case 'mpar':
                skipMapPart(f);
                return { kind: 'other', id };
            case 'plnt':
            case 'mobj':
            case 'actr':
                f.skip(4);
                return { kind: 'other', id };
            default:
                /* a Pikmin, the captain or a test: they hold nothing of their own */
                return { kind: 'other', id };
        }
    })();
    const values = readValues(f);
    if (thing.kind === 'item') return { ...thing, colour: values.get('p00') ?? 0 };
    return thing.kind === 'work' ? { ...thing, pushers: values.get('p02') ?? PUSHERS } : thing;
}

function readGenerator(f: FileReader): Generator {
    const name = f.id();
    f.skip(8);
    /* what is kept of it from day to day, and a note */
    f.skip(4 + 32);
    const listed = f.vec3();
    const off = f.vec3();
    const thing = readThing(f);
    /* how wide it spreads */
    f.skip(8 + 12);
    readValues(f);
    const type = f.id();
    f.skip(4);
    const how = readValues(f);
    const facing = type === '1one' ? how.get('p01') : undefined;
    return {
        name,
        thing,
        at: [listed[0] + off[0], listed[1] + off[1], listed[2] + off[2]],
        facingDeg: facing === undefined ? undefined : facing | 0,
        count: type === 'aton' ? (how.get('p00') ?? 1) : type === 'irnd' ? (how.get('p01') ?? 1) : 1,
        respawnDays: how.get('b00') ?? 0,
    };
}

export function readGen(data: Uint8Array): GenFile {
    const f = new FileReader(data);
    const v = f.id();
    const start = f.vec3();
    if (v === 'v0.1') f.skip(4);
    const generators = Array.from({ length: f.u32() }, () => readGenerator(f));
    /* some are left in with none to make */
    return { start, generators: generators.filter(g => g.count > 0) };
}
