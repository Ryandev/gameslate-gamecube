import type { KeptSizes } from '../store.js';

/*
 * What the game keeps of an area he has left, made by hand in the game's own packing: what places
 * each thing, how far each has come, and the ship parts. Every number is made up.
 */

type Spot = readonly [number, number];
type Vec = readonly [number, number, number];

export type FakeKept =
    | { readonly kind: 'wall'; readonly at: Spot; readonly stage: number }
    | { readonly kind: 'bridge'; readonly at: Spot; readonly shape: number; readonly work: readonly number[] }
    | { readonly kind: 'box'; readonly at: Spot; readonly to: Spot; readonly state: number }
    /** things of the area that say nothing of a wall: a tuft of grass, a heap, a creature, a big one, a pellet */
    | { readonly kind: 'grass' | 'pebbles' | 'creature' | 'big' | 'pellet' };

export interface FakeAreaLeft {
    readonly stage: number;
    readonly things?: readonly FakeKept[];
    readonly parts?: readonly { readonly id: string; readonly at: Vec; readonly from: Vec }[];
}

const WALL = 23;
const STAGES = 3;
const NONE = 0xffffffff;

export class Packed {
    readonly bytes: number[] = [];
    u8 = (...n: number[]): this => (this.bytes.push(...n), this); /* spread-ok: a few numbers */
    u16 = (n: number): this => this.u8((n >> 8) & 0xff, n & 0xff);
    u32 = (n: number): this => this.u16(n >>> 16).u16(n & 0xffff);
    f32 = (n: number): this => this.u32(new DataView(new Float32Array([n]).buffer).getUint32(0, true));
    vec = (v: Vec): this => this.f32(v[0]).f32(v[1]).f32(v[2]);
    text = (s: string): this => this.u8(...[...s].map(c => c.charCodeAt(0))); /* spread-ok: four letters */
    /** the names of its kinds are written back to front */
    id = (s: string): this => this.text([...s].reverse().join(''));
    pad = (n: number): this => this.u8(...Array.from({ length: n }, () => 0x55)); /* spread-ok: a few bytes */
}

function thing(p: Packed, kept: FakeKept): void {
    switch (kept.kind) {
        case 'wall':
            return void p.id('item').u8(WALL).pad(4);
        case 'grass':
            return void p.id('item').u8(29).pad(4);
        case 'pebbles':
            return void p.id('item').u8(33).pad(4);
        case 'bridge':
            return void p.id('work').u16(0).u16(kept.shape).pad(7);
        case 'box':
            return void p.id('work').u16(1).u16(0).vec([kept.to[0], 0, kept.to[1]]).pad(7);
        case 'creature':
            return void p.id('teki').pad(47).text('p00').u8(4).u32(7).u32(NONE);
        case 'big':
            return void p.id('boss').pad(8);
        case 'pellet':
            return void p.id('pelt').pad(4).u32(NONE);
    }
}

function progress(p: Packed, kept: FakeKept): void {
    switch (kept.kind) {
        case 'wall':
            return void p.pad(8).u32(kept.stage).u32(STAGES).pad(4);
        case 'grass':
            return void p.pad(4);
        case 'pebbles':
            return void p.pad(1);
        case 'bridge':
            return void kept.work.forEach(w => p.f32(w));
        case 'box':
            return void p.u8(kept.state);
        case 'creature':
        case 'big':
        case 'pellet':
            return undefined;
    }
}

const WAYS = [['1one', 6], ['aton', 1], ['irnd', 2]] as const;

export function fakeStore({ things = [], parts = [] }: FakeAreaLeft): { readonly data: Uint8Array; readonly sizes: KeptSizes } {
    const p = new Packed();
    things.forEach((kept, i) => {
        const [x, z] = 'at' in kept ? kept.at : [i, i];
        /* every other one keeps the place it stands at too, and every way of placing is there */
        p.pad(4).u32(i % 2 ? 2 | 8 : 2).pad(8).u16(x).u16(0).u16(z);
        thing(p, kept);
        if (i % 2) p.id('circ').pad(12).pad(2);
        else p.id('pint').pad(12).text('p01').u8(4).u32(1).u32(NONE);
        const [how, more] = WAYS[i % 3] ?? WAYS[0];
        p.id(how).pad(2).pad(more);
    });
    const ofPlacers = p.bytes.length;
    things.forEach((kept, i) => {
        p.u32(i);
        if (i % 2) p.vec([9, 9, 9]);
        progress(p, kept);
    });
    const ofThings = p.bytes.length - ofPlacers;
    for (const { id, at, from } of parts) p.text(id).vec(at).u8(1).vec(from);
    return { data: Uint8Array.from(p.bytes), sizes: { placers: things.length, things: things.length, parts: parts.length, bytes: [ofPlacers, ofThings, p.bytes.length - ofPlacers - ofThings] } };
}
