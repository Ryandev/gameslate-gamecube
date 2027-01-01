import fs from 'node:fs';
import { evaluate, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { fakeRe4Mem1, fakeRe4Memory } from '../fixtures/fake-re4.js';
import { foeNamed, foeOf, isBeforeHisPlace, isWaiting, type FoeId, type FoeStands } from '../foes.js';
import { flagBit, roomId, ROOMS } from '../rooms.js';
import { re4State, readRe4Raw } from '../source.js';
import { openRe4Discs } from './assets.js';
import { readPeople, type Person } from './people.js';

/*
 * Everybody the game's lists put in a room as it loads, on the player's own discs, and what the Map does with
 * them before he has taken a step. One who keeps still somewhere must wait: with a mark he would be found, and
 * with a name he would be told, before he is seen. What a list's number for a start means was read in the code
 * each kind brings from the disc, and for the one in chains and the insects in the retail file too; the man with the
 * chainsaw was seen at his post in the running game's memory.
 */

type Start = Pick<FoeStands, 'awake' | 'step'>;
const at = (part: number, awake = true, begun = 0): Start => ({ awake, step: [1, part, begun] });

/* people: 1 and 3 among their manners keep a post */
const AT_A_POST: ReadonlySet<number> = new Set([1, 3]);
const PEOPLE: ReadonlyMap<number, Start> = new Map([
    ...[0xe, 0x1d, 0x21].map(n => [n, at(0x10)] as const),
    ...[2, 3, 4].map(n => [n, at(6)] as const),
    ...[5, 6, 0x1a].map(n => [n, at(7)] as const),
    ...[7, 8, 9, 0xa].map(n => [n, at(8)] as const),
    ...[0xc, 0x2f].map(n => [n, at(0xa)] as const),
    ...[0xf, 0x10].map(n => [n, at(0x18)] as const),
    ...[0x16, 0x17].map(n => [n, at(0x19)] as const),
    ...[0x24, 0x25, 0x2b].map(n => [n, at(0x50)] as const),
    ...[0x2c, 0x31].map(n => [n, at(0x56)] as const),
    [0xb, at(9)], [0xd, at(0xb)], [0x11, at(0x1a)], [0x13, at(2, false)], [0x14, at(3, false)], [0x15, at(4, false)], [0x18, at(0x47)], [0x19, at(0x48)], [0x1b, at(5)], [0x1c, at(0x49)], [0x1e, at(0x4a)], [0x1f, at(0x4c)],
    [0x20, at(0x4d)], [0x22, at(0x4e)], [0x23, at(0x4f)], [0x26, at(0x51)], [0x27, at(0x52)], [0x28, at(0x53)], [0x29, at(0x54)], [0x2a, at(0x55)], [0x2d, at(0x57)], [0x2e, at(0x58)], [0x30, at(0x4b)], [0x32, at(0x5a)], [0x33, at(0x5b)],
    [0x34, at(0x5c, false)], [0x35, at(0x5e, false)], [0x36, at(0x60)], [0x37, at(0x61)], [0x38, at(0x62)], [0x39, at(0x63)], [0x3a, at(0x64)], [0x3b, at(0x66)], [0x3c, at(0x68)], [0x3d, at(0x69)], [0x3e, at(0x6a)], [0x40, at(0x6c)],
]);
/* the rest, by kind and the same number. The suits of armour and what lies on a table sleep, whatever they do */
const OTHERS: ReadonlyMap<number, ReadonlyMap<number, Start>> = new Map([
    [0x22, new Map([[0, at(6)], ...[1, 2, 3, 4, 5].map(n => [n, at(n)] as const)])],
    [0x25, new Map([[0, at(0, false)], [1, at(2)]])],
    [0x2d, new Map([[0, at(1, true, 1)], [1, at(0x1c)], [2, at(0x27)], [3, at(2)]])],
    [0x36, new Map([[0, at(0)], [1, at(0x1a, false)], [2, at(0x1c)], [3, at(0x1d, false)], [4, at(0x1e, false)]])],
    [0x3c, new Map([0, 1, 2].map(n => [n, at(n, false)] as const))],
]);

const isPerson = (kind: number): boolean => kind >= 0x10 && kind <= 0x20;
const startOf = ({ kind, begins, manner }: Person): Start | undefined => (isPerson(kind) ? (PEOPLE.get(begins) ?? (begins === 0 ? at(AT_A_POST.has(manner) ? 1 : 0) : undefined)) : OTHERS.get(kind)?.get(begins));

/** The lists a room is filled from, by where the story is. */
function listsOf(room: number): readonly number[] {
    if (room >> 8 === 1) return room === 0x10e ? [0, 1] : [room === 0x120 || room <= 0x10b ? 0 : 1];
    if (room >> 8 === 3) return [room <= 0x314 ? 6 : 7];
    if (room === 0x200) return [1, 2];
    if (room === 0x222) return [4];
    if (room > 0x219) return [5];
    return room > 0x210 ? [4] : [2, 3, 4];
}

/* The lists have somebody for these rooms, but nobody as the room loads: they are put in later, by the room's events,
 * and the lists don't say when or how. What the Map does with them then is NOT looked at here. */
const PUT_IN_LATER = [
    0x100, 0x104, 0x105, 0x10b, 0x117, 0x119, 0x11b, 0x11c, 0x11e, 0x11f, 0x203, 0x204, 0x206, 0x20b, 0x211, 0x213, 0x21b, 0x221, 0x224, 0x226, 0x227, 0x228,
    0x300, 0x306, 0x309, 0x30f, 0x310, 0x31b, 0x31c, 0x320, 0x321, 0x332,
];

const FILES = [findLocalEnv('RE4_DISC1'), findLocalEnv('RE4_DISC2')].filter(f => f !== undefined);
const inputs: InputFile[] = FILES.map((file, i) => ({
    name: `disc${i + 1}.gcm`,
    size: fs.statSync(file).size,
    read: (offset, length) => {
        const out = new Uint8Array(length);
        const fd = fs.openSync(file, 'r');
        fs.readSync(fd, out, 0, length, offset);
        fs.closeSync(fd);
        return out;
    },
}));

/* the one on the table gets up as the freezer's card is taken, which nobody can go round: the rooms after it come later */
const LABORATORY = 0x308;
const WAKES_IN_THE_LABORATORY = 51;

/** Whether his name is told by where he has been, once he is in that room for the first time. */
function isKnownIn(foe: FoeId, room: number): boolean {
    const rooms = ROOMS.filter(r => r.no <= room).map(r => ({ room: r.no, entered: 0x80 }));
    const story = Array.from({ length: 32 }, () => 0);
    const { index, mask } = flagBit(WAKES_IN_THE_LABORATORY);
    if (room > LABORATORY) story[index] = mask;
    const raw = readRe4Raw(fakeRe4Memory(fakeRe4Mem1({ room, rooms, story })));
    if (!raw) throw new Error('no read');
    return evaluate(foeNamed(foe).met, re4State(raw, 1)) === 'met';
}

describe.skipIf(inputs.length < 2)('REFOUR-26, REFOUR-27: everybody a room is loaded with', () => {
    const [disc] = openRe4Discs(inputs);
    const lists = Array.from({ length: 8 }, (_, i) => (disc ? readPeople(disc.read(`etc/emleon0${i}.esl`)) : []));
    const loaded = ROOMS.flatMap(r => listsOf(r.no).flatMap(l => lists[l] ?? []).filter(p => p.room === r.no && p.isSet)).flatMap(p => {
        const foe = foeOf(p);
        return foe && !isBeforeHisPlace(foe, p.room) ? [{ foe, person: p, start: startOf(p), name: `${roomId(p.room)} ${foe} ${p.entry}` }] : [];
    });
    const isMarked = ({ foe, person, start }: (typeof loaded)[number]): boolean => start !== undefined && !isWaiting({ foe, kind: person.kind, ...start });

    it('begins in a way that was looked at', () => {
        expect(loaded.length).toBeGreaterThan(200);
        expect(loaded.filter(f => !f.start).map(f => f.name)).toEqual([]);
    });

    it('waits, or is marked under a name that being there tells anyway', () => {
        const early = loaded.filter(f => isMarked(f) && !isKnownIn(f.foe, f.person.room));
        expect([...new Set(early.map(f => f.name))]).toEqual([]);
    });

    it('is marked where it walks about, and waits where a scene holds it', () => {
        const of = (foe: FoeId, room: number) => [...new Set(loaded.filter(f => f.foe === foe && f.person.room === room).map(isMarked))];
        expect(of('village-ganado', 0x101)).toEqual([true]);
        expect(of('dr-salvador', 0x101)).toEqual([false]);
        expect(of('garrador', 0x201)).toEqual([false]);
        expect(of('novistador', 0x205)).toEqual([false]);
        expect(of('regenerator', 0x307)).toEqual([false]);
        expect(of('armadura', 0x20e)).toEqual([false]);
        expect(of('leader-zealot', 0x20f)).toEqual([true]);
    });

    it('leaves out, by name, each room nobody is in as it loads, which this can’t look at', () => {
        const inLists = ROOMS.filter(r => listsOf(r.no).some(l => lists[l]?.some(p => p.room === r.no && foeOf(p) !== undefined)));
        const notLookedAt = inLists.filter(r => !loaded.some(f => f.person.room === r.no));
        expect(notLookedAt.map(r => r.no)).toEqual(PUT_IN_LATER);
    });
});
