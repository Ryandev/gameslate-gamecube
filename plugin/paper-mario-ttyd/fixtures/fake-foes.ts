import { writer } from '../../gamecube/fixtures/fake-disc.js';
import type { Blob } from './fake-files.js';

/*
 * Hand-made foes for tests: the fighters and fights of an area's program, whoever its scripts set up, a
 * character's file and the Tattle Log's table, written from the formats' layouts (the readers in
 * tools/). Every name and number in them is the tests' own.
 */

export interface FakePart {
    defense: readonly number[];
    takes: readonly number[];
    body: number;
    touch?: number;
}
export interface FakeFighter {
    unit: number;
    flags?: number;
    parts: readonly FakePart[];
}
export interface FakeFoes {
    fighters?: Readonly<Record<string, FakeFighter>>;
    /** each fight's groups, one of which is drawn by lot, and the fighters of each */
    fights?: readonly (readonly (readonly string[])[])[];
    /** what a fighter leaves: the item, and its odds among what is held and among what is dropped */
    drops?: Readonly<Record<string, readonly (readonly [item: number, held: number, dropped: number])[]>>;
    /** a fight's own odds: of something held, of something dropped, of nothing; and the numbers of those that leave nothing */
    odds?: readonly [held: number, dropped: number, nothing: number];
    bare?: readonly number[];
    /** those set up in a room: their name, the script they run when spoken to, and the one they run as they are made */
    people?: Readonly<Record<string, readonly (readonly [name: string, talk: string, first?: string])[]>>;
}

type TextOf = (value: string) => string;
const five = (b: Blob, id: string, numbers: readonly number[]): void => {
    b.place(id);
    for (const n of numbers) b.w.u8(n);
};

function placeFighter(b: Blob, textOf: TextOf, name: string, { unit, flags = 0, parts }: FakeFighter): void {
    parts.forEach((p, i) => {
        five(b, `${name}.defense${i}`, p.defense);
        five(b, `${name}.takes${i}`, p.takes);
    });
    b.place(`${name}.parts`);
    const partsAt = b.of(`${name}.parts`);
    parts.forEach((p, i) => {
        b.w.pad(partsAt + i * 0x4c + 0x38);
        b.ref(`${name}.defense${i}`).ref(`${name}.takes${i}`).w.u32(p.body).u32(p.touch ?? 0).pad(partsAt + (i + 1) * 0x4c);
    });
    b.place(name).w.u32(unit);
    const at = b.of(name);
    b.ref(textOf(`btl_un_${name}`)).w.pad(at + 0xac).u32(flags).u32(0).u8(parts.length).pad(at + 0xb8);
    b.ref(`${name}.parts`).w.pad(at + 0xc4);
}

/** Writes the area's fighters, fights and people, and gives the name of its list of fights. */
export function placeFoes(b: Blob, textOf: TextOf, { fighters = {}, fights = [], drops = {}, odds = [0, 0, 100], bare = [], people = {} }: FakeFoes): void {
    for (const [name, fighter] of Object.entries(fighters)) placeFighter(b, textOf, name, fighter);
    for (const [name, rows] of Object.entries(drops)) {
        b.place(`${name}.drops`);
        for (const [item, held, dropped] of rows) b.w.u32(item).u16(held).u16(dropped);
        b.w.u32(0).u32(0);
    }
    fights.forEach((groups, f) => {
        groups.forEach((group, g) => {
            b.place(`fight${f}.${g}.foes`);
            const at = b.of(`fight${f}.${g}.foes`);
            group.forEach((name, i) => {
                b.ref(name).w.pad(at + i * 0x30 + 0x2c);
                b.ref(drops[name] ? `${name}.drops` : undefined);
            });
            b.place(`fight${f}.${g}`).w.u32(group.length);
            b.ref(`fight${f}.${g}.foes`);
            odds.forEach(n => b.w.u32(n));
        });
        b.place(`fight${f}`);
        groups.forEach((_, g) => b.place(`fight${f}.choice${g}`).w.u32(10) && b.ref(`fight${f}.${g}`).w.u32(0));
        b.w.u32(0);
    });
    b.place('fights');
    fights.forEach((_, f) => {
        const at = b.of('fights') + f * 0x44;
        b.ref(textOf(`fight_${f}`)).w.pad(at + 0x14);
        b.ref(`fight${f}`).w.u32(bare.includes(f) ? 0x8 : 0).pad(at + 0x44);
    });
    b.w.u32(0);
    for (const [id, all] of Object.entries(people)) {
        b.place(id);
        all.forEach(([name, talk, first], i) => {
            const at = b.of(id) + i * 0x5c;
            b.ref(textOf(name)).w.pad(at + 0xc);
            b.ref(first).w.pad(at + 0x10);
            b.ref(talk).w.pad(at + 0x5c);
        });
        b.w.u32(0);
    }
}

export interface FakeRow {
    name: string;
    order: number;
    place: string;
    told: string;
    model: string;
    pose: string;
}
export const LOG_AT = 0x8036cf40;
const LOG_ROW = 0x18;
const LOG_ROWS = 0x15a8 / LOG_ROW;

/** The Tattle Log's table, as it lies at its address, and the messages its tags stand for. */
export function buildLog(rows: Readonly<Record<number, FakeRow>>): { table: Uint8Array; messages: Record<string, string> } {
    const [table, tags] = [writer(), writer()];
    const messages: Record<string, string> = {};
    const tagsAt = LOG_AT + LOG_ROWS * LOG_ROW;
    const word = (tag: string): number => {
        const at = tagsAt + tags.length;
        tags.ascii(tag).u8(0);
        return at;
    };
    const say = (tag: string, text: string): number => {
        messages[tag] = text;
        return word(tag);
    };
    for (let unit = 0; unit < LOG_ROWS; unit++) {
        const row = rows[unit];
        if (row) table.u32(say(`foe_${unit}`, row.name)).u32(0).u32(say(`menu_enemy_${row.order}`, row.told)).u32(word(row.model)).u32(word(row.pose)).u32(say(`foe_place_${unit}`, row.place));
        else table.pad((unit + 1) * LOG_ROW);
    }
    return { table: table.raw(tags.done()).done(), messages };
}

const LISTS = 25;
const HEADER = 0x14c + LISTS * 4;
const ONE_SIZE = [1, 1, 1] as const;

/**
 * A character of one sheet on an arm, with the texture `skin`, and a hat that only its second pose, `S_1`, shows.
 * The arm is 6 to the right of the middle, and 10 in that pose.
 */
export function buildCharacter(skin: string, corners: readonly (readonly [number, number, number])[]): Uint8Array {
    const w = writer();
    const at: number[] = Array.from({ length: LISTS }, () => 0);
    const list = (which: number, write: () => void): void => {
        while ((w.length + HEADER) % 4 !== 0) w.u8(0);
        at[which] = HEADER + w.length;
        write();
    };
    const shape = (): void => {
        const from = w.length;
        w.pad(from + 0x98).u32(0).u32(1).u32(1).u32(3);
    };
    list(0, shape);
    list(1, () => w.u32(0).u32(corners.length));
    list(2, () => corners.flat().forEach(n => w.f32(n)));
    list(3, () => corners.forEach((_, i) => w.u32(i)));
    list(6, () => w.raw([255, 255, 255, 255]));
    list(7, () => corners.forEach(() => w.u32(0)));
    list(8, () => corners.forEach(() => w.u32(0)));
    list(16, () => w.f32(0.5).f32(0.5));
    list(17, () => w.u32(0).f32(0).f32(0).f32(1).f32(1).f32(0));
    list(18, () => w.u32(0).u32(0));
    list(19, () => w.pad(w.length + 64));
    list(20, () => {
        const from = w.length;
        w.u32(1).pad(from + 0x38).u32(0).u32(1).pad(from + 0x6c);
    });
    list(21, () => w.raw([1, 0]));
    list(22, () => [3, 0, 0, ...ONE_SIZE, 0, 0, 0, 0, 0, 0].forEach(n => w.f32(n)));
    const joint = (name: string, next: number, child: number, shapeNo: number, shown: number): void => {
        w.ascii(name, 0x40).u32(next).u32(child).u32(shapeNo).u32(shown).u32(0).u32(1);
    };
    list(23, () => {
        joint('arm', 1, -1, 0, 0);
        joint('hat', -1, -1, 0, 1);
        joint('top', -1, 0, -1, 0);
    });
    const poses = 2;
    const posesAt = HEADER + w.length;
    const poseBytes = 0xa0;
    list(24, () => ['Z_1', 'S_1'].forEach((name, i) => w.ascii(name, 60).u32(posesAt + poses * 64 + i * poseBytes)));
    for (let pose = 0; pose < poses; pose++) {
        const from = w.length;
        /* where its own lists lie: what changes first, then corners, textures, what is shown, numbers */
        w.pad(from + 0x28).u32(0x40).u32(0x80).u32(0).u32(0x80).u32(0x84).u32(0x88).pad(from + 0x40);
        w.pad(from + 0x40 + 0x20).u32(pose).u32(0).u32(pose).pad(from + 0x84);
        /* the second shown or not, a step up; the top joint's and the arm's first number, two units on */
        w.raw([1, 1, 0, 0]).raw([0, 32, 0, 0]).pad(from + poseBytes);
    }
    const counts: Readonly<Record<number, number>> = { 0xf0: corners.length, 0x12c: 1, 0x13c: 2, 0x140: 12, 0x144: 3, 0x148: poses };
    const head = writer().pad(0x44).ascii(skin, 64);
    for (let p = head.length; p < 0x14c; p += 4) head.u32(counts[p] ?? 0);
    for (const a of at) head.u32(a);
    return head.raw(w.done()).done();
}
