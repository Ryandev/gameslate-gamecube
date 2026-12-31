import { Packed } from '../../pikmin/fixtures/fake-store.js';
import type { KeptSizes } from '../kept.js';

/*
 * What the game keeps of an area he has left, made by hand in the game's own packing: what places
 * each thing, then how far each has come, then Pikmin in the ground. Every number is made up.
 */

type Spot = readonly [number, number];

export type FakeThing =
    /** `come`: parts of a gate that are down, stretches of a bridge that stand, 1 for a flat bag, 0 for a clog knocked out */
    | { readonly kind: 'gate' | 'electric' | 'bag' | 'seesaw' | 'clog'; readonly at: Spot; readonly come: number }
    | { readonly kind: 'bridge'; readonly at: Spot; /** the work done on its next stretch; undefined: built */ readonly work?: number }
    /** the thing itself is gone, and only what placed it is left */
    | { readonly kind: 'gone clog'; readonly at: Spot }
    | { readonly kind: 'rock' | 'plant' | 'treasure' }
    /** by the game's number of it */
    | { readonly kind: 'creature'; readonly which: number; readonly more: number };

const KEEPS: Readonly<Record<string, number>> = { creature: 5, plant: 5, treasure: 11 };
/* one list on the disc has a number there with more bits than the game asks for */
const KEEPS_ODD = 0xd683;
const BUILT = 999;
const SEEDS = 13;

const itemOf = (p: Packed, id: string): Packed => p.id('item').id(id).vec([0, 90, 0]).id('0001');

function placer(p: Packed, thing: FakeThing): void {
    switch (thing.kind) {
        case 'gate':
            return void itemOf(p, 'gate').f32(500).u8(1);
        case 'electric':
            return void itemOf(p, 'dgat').f32(500);
        case 'bridge':
            return void itemOf(p, 'brdg').u16(2);
        case 'bag':
        case 'seesaw':
            return void itemOf(p, 'dwfl').u16(30).u16(1).u8(thing.kind === 'bag' ? 0 : 1).id('abcd');
        case 'clog':
        case 'gone clog':
            return void itemOf(p, 'barl');
        case 'rock':
            return void itemOf(p, 'rock');
        case 'plant':
            return void itemOf(p, 'plnt').u16(4);
        case 'treasure':
            return void p.id('pelt').u8(3).vec([0, 0, 0]).id('0000').u16(9);
        case 'creature':
            return void p.id('teki').u16(thing.which).pad(30).pad(thing.more);
    }
}

function progress(p: Packed, thing: FakeThing): void {
    switch (thing.kind) {
        case 'gate':
        case 'electric':
            return void p.f32(20).u32(thing.come);
        case 'bridge':
            return void p.u32(4).f32(thing.work ?? BUILT);
        case 'bag':
        case 'clog':
            return void p.u8(thing.come);
        case 'rock':
            return void p.pad(12);
        case 'treasure':
            return void p.vec([1, 2, 3]).u8(0);
        case 'seesaw':
        case 'plant':
        case 'creature':
        case 'gone clog':
            return undefined;
    }
}

export function fakeKept(things: readonly FakeThing[]): { readonly data: Uint8Array; readonly sizes: KeptSizes } {
    const p = new Packed();
    things.forEach((thing, i) => {
        const [x, z] = 'at' in thing ? thing.at : [i, i];
        p.id('v0.3').u16(KEEPS[thing.kind] ?? (i % 2 ? KEEPS_ODD : 3)).u16(3).u8(0).u16(thing.kind === 'gone clog' ? 1 : 0).u16(7).u16(0xffff).u16(x).u16(0).u16(z);
        placer(p, thing);
    });
    const ofPlacers = p.bytes.length;
    const come = things.flatMap((thing, i) => (['creature', 'plant', 'gone clog'].includes(thing.kind) ? [] : [{ thing, i }]));
    for (const { thing, i } of come) {
        p.u32(i);
        progress(p, thing);
    }
    const ofThings = p.bytes.length - ofPlacers;
    p.pad(SEEDS);
    return { data: Uint8Array.from(p.bytes), sizes: { placers: things.length, things: come.length, bytes: [ofPlacers, ofThings] } };
}
