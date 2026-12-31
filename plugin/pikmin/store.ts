/*! Derived from projectPiki/pikmin (CC0-1.0): how the game keeps an area between two visits (GeneratorCache, Generator::write in its memory form and each thing's doWrite, ramSaveParameters and doSave) */
import { guard } from '@mabelguide/sdk';
import { BOX_IN_PLACE, KIND } from './addresses.js';
import { FileReader } from './tools/reader.js';

/*
 * What the game remembers of an area he has left, packed end to end: what places each thing, then
 * how far the things it keeps have come (a wall's health, a bridge's stretches), then the ship
 * parts lying there, each where it was put down. No record says how long it is, so each is walked;
 * coming out at the very sizes the game wrote beside them says the walk was right.
 */

export interface KeptSizes {
    readonly placers: number;
    readonly things: number;
    readonly parts: number;
    /** and how many bytes each of the three is */
    readonly bytes: readonly [placers: number, things: number, parts: number];
}

export interface KeptWork {
    readonly spot: readonly [number, number];
    readonly done: boolean;
}

export interface KeptPart {
    readonly id: string;
    readonly at: readonly [number, number, number];
    /** where it lay at first */
    readonly from: readonly [number, number, number];
}

export interface KeptArea {
    readonly works: readonly KeptWork[];
    readonly parts: readonly KeptPart[];
}

/** What of a thing is kept (its placer's own flags). */
const KEEPS = { thing: 2, place: 8 } as const;
const ITEM = { grass: 29, pebbles: 33 } as const;
const WORK = { bridge: 0, box: 1 } as const;
/* a bridge's stretches, by the shape it has: the bridge, the ramps up and down, and the long bridge */
const STRETCHES: ReadonlyMap<number, number> = new Map([[0, 6], [1, 6], [2, 6], [4, 15]]);
/* a stretch is built once its work comes to this, and never goes past it */
const STRETCH_WORK = 4;
const LAST_SETTING = 0xffffffff;

type Vec = readonly [number, number, number];
type Placed = { readonly kind: 'item'; readonly item: number } | { readonly kind: 'bridge'; readonly shape: number } | { readonly kind: 'box'; readonly to: Vec } | { readonly kind: 'other'; readonly id: string };

interface Placer {
    readonly keeps: number;
    readonly spot: readonly [number, number];
    readonly thing: Placed;
}

/* a run of settings, each a name, a size and a value, ended by all ones */
function skipSettings(f: FileReader): void {
    while (f.u32() !== LAST_SETTING) f.skip(4);
}

function readThing(f: FileReader): Placed {
    const id = f.id();
    switch (id) {
        case 'item': {
            const item = f.u8();
            f.skip(4);
            return { kind: 'item', item };
        }
        case 'work': {
            const [work, shape] = [f.s16(), f.s16()];
            const to = work === WORK.box ? f.vec3() : undefined;
            f.skip(3 + 4);
            return to ? { kind: 'box', to } : { kind: 'bridge', shape };
        }
        case 'teki':
            f.skip(3 + 4 + 40);
            skipSettings(f);
            return { kind: 'other', id };
        case 'boss':
            f.skip(8);
            return { kind: 'other', id };
        case 'pelt':
            f.skip(4);
            skipSettings(f);
            return { kind: 'other', id };
        case 'piki':
            f.skip(2);
            return { kind: 'other', id };
        default:
            guard(false, () => `the game keeps no ${JSON.stringify(id)} between days`);
    }
}

function readPlacer(f: FileReader): Placer {
    f.skip(4);
    const keeps = f.u32();
    f.skip(8);
    const [x, , z] = [f.s16(), f.s16(), f.s16()];
    const thing = readThing(f);
    const spread = f.id();
    f.skip(12);
    if (spread === 'circ') f.skip(2);
    else skipSettings(f);
    const how = f.id();
    f.skip(2);
    const more = { '1one': 6, aton: 1, irnd: 2 }[how];
    guard(more !== undefined, () => `the game makes nothing by ${JSON.stringify(how)}`);
    f.skip(more);
    return { keeps, spot: [x, z], thing };
}

/** What is kept of one thing, where it is a wall, a bridge or a box. */
function readWork(f: FileReader, { keeps, spot, thing }: Placer): KeptWork | undefined {
    if (keeps & KEEPS.place) f.skip(12);
    if (thing.kind === 'box') return { spot: [thing.to[0], thing.to[2]], done: f.u8() === BOX_IN_PLACE };
    if (thing.kind === 'bridge') {
        const stretches = STRETCHES.get(thing.shape);
        guard(stretches !== undefined, () => `a bridge of shape ${thing.shape}`);
        return { spot, done: f.floats(stretches).every(work => work >= STRETCH_WORK) };
    }
    if (thing.kind !== 'item') return undefined;
    if (thing.item >= KIND.firstWall && thing.item <= KIND.lastWall) {
        f.skip(8);
        const [stage, stages] = [f.u32(), f.u32()];
        f.skip(4);
        return { spot, done: stage >= stages };
    }
    if (thing.item === ITEM.grass) f.skip(4);
    if (thing.item === ITEM.pebbles) f.skip(1);
    return undefined;
}

function readPart(f: FileReader): KeptPart {
    const id = f.text(4);
    const at = f.vec3();
    f.skip(1);
    return { id, at, from: f.vec3() };
}

export function readKept(data: Uint8Array, { placers, things, parts, bytes: [ofPlacers, ofThings, ofParts] }: KeptSizes): KeptArea {
    const f = new FileReader(data);
    const ends = (what: string, at: number): void => guard(f.at === at, () => `the ${what} the game keeps end at ${f.at}, not ${at}`);
    const placed = Array.from({ length: placers }, () => readPlacer(f));
    ends('placers', ofPlacers);
    const works = Array.from({ length: things }, () => {
        const at = f.u32();
        const placer = placed[at];
        guard(placer !== undefined && (placer.keeps & KEEPS.thing) !== 0, () => `the game keeps a thing of placer ${at}`);
        return readWork(f, placer);
    });
    ends('things', ofPlacers + ofThings);
    const lying = Array.from({ length: parts }, () => readPart(f));
    ends('parts', ofPlacers + ofThings + ofParts);
    return { works: works.filter(w => w !== undefined), parts: lying };
}
