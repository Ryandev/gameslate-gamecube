/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the order of the words each function takes (src/event/evt_mobj.c, evt_item.c, evt_shop.c) and an exit's record (include/evt/evt_bero.h) */
import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { flagOf, flagSet, isJobFlag } from '../flags.js';
import { past } from '../guide/story.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { findRoom } from '../rooms.js';
import { toMap, type Point3 } from '../units.js';
import type { Joint } from './map-file.js';
import { textAt, type Rel } from './rel.js';
import { callsFrom, isTarget, type Asked, type Call, type Word } from './scripts.js';

/* A room's pins, from the scripts that set it up and the shapes they name. */

/* an exit's pin is called this and the shape that is its door */
export const WAY = 'way_';

/* the functions that put something in a room, by where the main program has them */
const PUTS = {
    exits: 0x8007a50c,
    item: 0x800aa400,
    save: 0x80066dd4,
    heart: 0x800670e4,
    chest: 0x80067a4c,
    panel: 0x80064944,
    shine: 0x80066238,
    block: 0x8006663c,
    brick: 0x8006598c,
    shop: 0x800ef604,
} as const;

const COIN = 121;
const HEARTS = [123, 124];
const STAR_PIECE = 125;
const FIRST_BADGE = 240;
/* what a scene will bring is kept this far under the floor until then */
const OFF_STAGE = -500;
/* the two ways an item simply lies there; the others fly out of a bush, a tree or a planter */
const LIES_THERE = [16, 17];
const THE_PIT = 'jon_';
/* how a script names the story's own counter */
const STORY_WORD = -170000000;
const UNNAMED = 'Invalid Item';
const EXIT_BYTES = 0x3c;
const EXIT_TO = 0x28;
const EXITS_MAX = 64;

export interface RoomScript {
    readonly room: string;
    readonly rel: Rel;
    readonly script: number;
    readonly drawn: readonly Joint[];
    readonly walked: readonly Joint[];
    readonly itemNames: readonly string[];
}

const tenth = (n: number): number => Math.round(n * 10) / 10;

/** The middle of a shape's foot, with everything that hangs from it. */
function footOf(joints: readonly Joint[], name: string): Point3 | undefined {
    const top = joints.find(j => j.name === name);
    if (!top) return undefined;
    const under = (j: Joint | undefined): boolean => j === top || (j !== undefined && under(j.parent));
    let [x0, x1, y0, z0, z1] = [Infinity, -Infinity, Infinity, Infinity, -Infinity];
    for (const part of joints.filter(under).flatMap(j => j.parts())) {
        for (let i = 0; i < part.places.length; i += 3) {
            const [x = 0, y = 0, z = 0] = part.places.subarray(i, i + 3);
            [x0, x1, y0, z0, z1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.min(z0, z), Math.max(z1, z)];
        }
    }
    return x0 <= x1 ? [(x0 + x1) / 2, y0, (z0 + z1) / 2] : undefined;
}

/** Three plain numbers a script puts something at; none for a place it works out as it runs. */
function placeIn(args: readonly Word[], from: number): Point3 | undefined {
    const [x, y, z] = args.slice(from, from + 3);
    const plain = (w: Word | undefined): w is number => typeof w === 'number' && Math.abs(w) < 1e6;
    return plain(x) && plain(y) && plain(z) && y > OFF_STAGE ? [x, y, z] : undefined;
}

/** The flag that says for good that a thing was found. What only a job of the Trouble Center keeps track of has none:
 * it lies there while that job is on, which the pack doesn't read, so it isn't marked. */
function foundFlag(word: Word | undefined): number | undefined {
    const flag = flagOf(word);
    return flag === undefined || isJobFlag(flag) ? undefined : flag;
}

/** What the script waits for before it puts a thing there, where that is the story or a flag. */
function awaited({ of, value, orMore }: Asked): Condition | undefined {
    if (of === STORY_WORD) return past(value);
    const flag = flagOf(of);
    return flag === undefined || value !== 1 || orMore ? undefined : flagSet(flag);
}

/** A thing isn't marked until the game puts it there: a job's reward, or what a later chapter brings. */
function notYet({ asked }: Call): Pick<MapLandmark, 'hiddenWhen'> {
    const waits = asked.map(awaited).filter(w => w !== undefined);
    return waits.length === 0 ? {} : { hiddenWhen: { not: { all: waits } } };
}

/** The first thing a chest's own script brings out. */
function heldBy(rel: Rel, scripts: readonly (Word | undefined)[]): number | undefined {
    const items = scripts.flatMap(s => (isTarget(s) && s.own ? callsFrom(rel, s.at) : [])).filter(c => c.fn.at === PUTS.item && !c.fn.own);
    return items.map(c => c.args[1]).find((w): w is number => typeof w === 'number' && w > 0);
}

class Pins {
    readonly out: MapLandmark[] = [];
    private readonly flags = new Set<number>();
    private readonly ids = new Map<string, number>();

    constructor(private readonly s: RoomScript) {}

    /** One pin; a second place for what one flag ticks (the game moves it with the story) is left out. */
    add(kind: string, at: Point3 | undefined, pin: Pick<MapLandmark, 'label' | 'category'> & Partial<MapLandmark>, flag?: number): void {
        if (!at || (flag !== undefined && this.flags.has(flag))) return;
        if (flag !== undefined) this.flags.add(flag);
        const no = this.ids.get(kind) ?? 0;
        this.ids.set(kind, no + 1);
        const [x, y, z] = toMap(this.s.room, at);
        this.out.push({ id: `${kind}_${no}`, kind: 'poi', world: [tenth(x), tenth(y), tenth(z)], ...(flag === undefined ? {} : { collectedBy: flagSet(flag) }), ...pin });
    }

    nameOf(item: Word | undefined): string | undefined {
        const name = typeof item === 'number' && item !== COIN && !HEARTS.includes(item) ? this.s.itemNames[item] : undefined;
        return name === UNNAMED ? undefined : name;
    }

    kindOf(item: Word | undefined): Pick<MapLandmark, 'category'> {
        if (item === STAR_PIECE) return { category: PIN_CATEGORIES.stars };
        return typeof item === 'number' && item >= FIRST_BADGE ? { category: PIN_CATEGORIES.badges } : { category: PIN_CATEGORIES.items };
    }

    /** What lies about, in plain sight. */
    item(call: Call): void {
        const { args } = call;
        const name = this.nameOf(args[1]);
        const flag = foundFlag(args[6]);
        if (name && flag !== undefined) this.add('item', placeIn(args, 2), { label: name, ...this.kindOf(args[1]), ...(LIES_THERE.includes(Number(args[5])) ? {} : { context: 'Hidden: shake or hit what it is in.' }), ...notYet(call) }, flag);
    }

    /** What is inside something: the pin says so once it was opened, or when asked. */
    inside(kind: string, label: string, call: Call, held: Word | undefined, flag: number | undefined, always: boolean): void {
        const name = this.nameOf(held);
        if (flag === undefined || (!name && !always)) return;
        this.add(kind, placeIn(call.args, 1), { label, ...this.kindOf(held), ...(name ? { holds: name } : {}), ...notYet(call) }, flag);
    }

    exits({ table }: Call): void {
        const { rel, room, walked } = this.s;
        if (!table?.own) return;
        for (let at = table.at, n = 0; n < EXITS_MAX && rel.pointers.has(at); at += EXIT_BYTES, n++) {
            const [door, next] = [rel.pointers.get(at), rel.pointers.get(at + EXIT_TO)];
            const to = next?.own ? findRoom(textAt(rel, next.at)) : undefined;
            if (!door?.own || !to || to.id === room) continue;
            const name = textAt(rel, door.at);
            if (this.out.some(p => p.id === `${WAY}${name}`)) continue;
            this.add('way', footOf(walked, name), { id: `${WAY}${name}`, label: to.name, kind: 'exit', category: PIN_CATEGORIES.ways, opensPlace: to.id, area: to.id });
        }
    }

    shop({ args }: Call): void {
        const { rel, drawn } = this.s;
        const shelf = isTarget(args[0]) ? rel.pointers.get(args[0].at) : undefined;
        if (shelf?.own && !this.ids.has('shop')) this.add('shop', footOf(drawn, textAt(rel, shelf.at)), { label: 'Shop', category: PIN_CATEGORIES.shops, spoilerFree: true });
    }

    put(call: Call): void {
        const { args, fn } = call;
        switch (fn.at) {
            case PUTS.exits:
                return this.exits(call);
            case PUTS.item:
                return this.item(call);
            case PUTS.save:
                return this.add('save', placeIn(args, 1), { label: 'Save block', category: PIN_CATEGORIES.saves, spoilerFree: true });
            case PUTS.heart:
                return this.add('heart', placeIn(args, 2), { label: 'Heart block', category: PIN_CATEGORIES.hearts, spoilerFree: true });
            case PUTS.chest:
                /* the pit sets every floor up in one of a few rooms: a chest there is on one floor of many */
                if (this.s.room.startsWith(THE_PIT)) return;
                return this.inside('chest', 'Chest', call, heldBy(this.s.rel, [args[6], args[5]]), foundFlag(args[7]), true);
            case PUTS.panel:
                return this.add('panel', placeIn(args, 1), { label: 'Star Piece', category: PIN_CATEGORIES.stars, context: 'Under a loose panel in the floor.' }, foundFlag(args[6]));
            case PUTS.shine:
                return this.add('shine', placeIn(args, 1), { label: 'Shine Sprite', category: PIN_CATEGORIES.shines, context: 'In a block: hit it.' }, foundFlag(args[5]));
            case PUTS.block:
                return this.inside('block', 'Block', call, args[4], foundFlag(args[6]), false);
            case PUTS.brick:
                return this.inside('brick', 'Brick', call, args[4], foundFlag(args[7]), false);
            case PUTS.shop:
                return this.shop(call);
            default:
        }
    }
}

export function roomPins(s: RoomScript): MapLandmark[] {
    const pins = new Pins(s);
    for (const call of callsFrom(s.rel, s.script)) if (!call.fn.own) pins.put(call);
    return pins.out;
}
