/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the order of the words each function takes (src/event/evt_mobj.c) and what a shape that stops him is marked with (include/driver/hitdrv.h) */
import type { MapLayer } from '@mabelguide/sdk';
import { flagSet } from '../flags.js';
import type { ThingKind } from '../guide/room-things.js';
import { ONLY_ROOM, toMap, type Point3 } from '../units.js';
import { PUTS_LOCK } from './lock-pins.js';
import { footOf, foundFlag, isFloorOfMany, thereWhen } from './pins.js';
import { textAt } from './rel.js';
import { callsFrom, isTarget, plainPlace, type Call } from './scripts.js';
import type { StepRoom } from './step-pins.js';

/* What there is to use in a room, by kind, for the chat: nothing here is drawn. */

type Thing = NonNullable<MapLayer['things']>[number];

/** How one of the main program's functions puts a thing in a room: where its place starts, and its flag. */
interface Puts {
    readonly kind: ThingKind | ((call: Call, r: StepRoom) => ThingKind);
    readonly place: number;
    readonly flag?: number;
}
const blockKind = ({ args }: Call, { rel }: StepRoom): ThingKind => (isTarget(args[6]) && textAt(rel, args[6].at).includes('Lv2') ? 'stone-block' : 'tan-block');

const PUTS: ReadonlyMap<number, Puts> = new Map<number, Puts>([
    [0x8006b488, { kind: 'blue-switch', place: 2, flag: 6 }],
    [0x8006b324, { kind: 'blue-block', place: 2, flag: 6 }],
    [0x8006b1c0, { kind: 'spin-switch', place: 2, flag: 6 }],
    [0x8006af04, { kind: 'red-switch', place: 2 }],
    [0x8006ada0, { kind: 'red-block', place: 2 }],
    [0x8006a404, { kind: 'weight-switch', place: 1 }],
    [0x8006894c, { kind: 'color-switch', place: 1 }],
    [0x80069638, { kind: blockKind, place: 1, flag: 5 }],
    [0x80065644, { kind: 'weak-floor', place: 1, flag: 6 }],
    [0x80064944, { kind: 'loose-panel', place: 1, flag: 6 }],
    [0x80069c74, { kind: 'spring', place: 3 }],
    [0x8006a020, { kind: 'spring', place: 2 }],
    [0x80067a4c, { kind: 'chest', place: 1, flag: 7 }],
    [0x8006663c, { kind: 'item-block', place: 1, flag: 6 }],
    [0x80066238, { kind: 'shine-block', place: 1, flag: 5 }],
    [0x8006598c, { kind: 'brick', place: 1, flag: 7 }],
    [0x80066dd4, { kind: 'save-block', place: 1 }],
    [0x800670e4, { kind: 'heart-block', place: 2 }],
    [PUTS_LOCK, { kind: 'locked-door', place: 2, flag: 8 }],
    [0x80067878, { kind: 'sign', place: 1 }],
]);

/* what the game marks the shapes of a room with */
const MARKS: readonly (readonly [number, ThingKind])[] = [
    [0x38, 'plane-panel'],
    [0x3c000, 'boat-landing'],
    [0x2000, 'slit'],
    [0x80000, 'low-gap'],
];

const tenth = (n: number): number => Math.round(n * 10) / 10;

export function roomThings(r: StepRoom): Thing[] {
    const out: Thing[] = [];
    const taken = new Set<string>();
    const add = (kind: ThingKind, at: Point3 | undefined, more: Partial<Thing> = {}): void => {
        if (!at) return;
        const [x, y, z] = toMap(r.room, at).map(tenth);
        const spot = `${kind} ${x} ${y} ${z}`;
        if (x === undefined || y === undefined || z === undefined || taken.has(spot)) return;
        taken.add(spot);
        out.push({ id: `${kind}-${out.length}`, kind, room: ONLY_ROOM, world: [x, y, z], ...more });
    };
    for (const call of callsFrom(r.rel, r.script)) {
        const puts = call.fn.own ? undefined : PUTS.get(call.fn.at);
        if (!puts) continue;
        const kind = typeof puts.kind === 'string' ? puts.kind : puts.kind(call, r);
        if (kind === 'chest' && isFloorOfMany(r.room)) continue;
        const flag = puts.flag === undefined ? undefined : foundFlag(call.args[puts.flag]);
        const when = thereWhen(call);
        add(kind, plainPlace(call.args, puts.place), { ...(flag === undefined ? {} : { usedWhen: flagSet(flag) }), ...(when ? { when } : {}) });
    }
    for (const { name, hit } of r.walked) {
        for (const [mark, kind] of MARKS) if ((hit & mark) !== 0) add(kind, footOf(r.walked, name));
    }
    return out;
}
