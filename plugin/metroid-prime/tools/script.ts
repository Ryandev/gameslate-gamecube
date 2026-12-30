/*! Derived from PrimeDecomp/prime (CC0-1.0): the room and script layouts as its CGameArea and ScriptLoader read them */
import { Bytes, guard } from '@mabelguide/sdk';
import type { ByteRange } from '../../gamecube/disc.js';
import { Cursor } from './pak.js';
import type { Vec3 } from './mapa.js';

/*
 * A room (MREA): a header, its sections' sizes, then the sections from the next 32-byte line. One
 * section is its script (SCLY): layers of objects, each a kind, a size, an id, its connections and
 * its properties.
 */
const MREA_MAGIC = 0xdeadbeef;
const SCLY_MAGIC = 0x53434c59;
const ALIGN = 32;
/* the magic, the version and the room's transform */
const COUNTS_AT = 8 + 48;
const COUNTS = 10;
const SIZES_AT = COUNTS_AT + COUNTS * 4;
/* which of the counts is how many sections there are, and which the script's section */
const SECTIONS = 1;
const SCRIPT_SECTION = 3;
const PICKUP = 0x11;
const WORLD_TELEPORTER = 0x62;
/* a pickup's turn, size, box and the box's place, between its place and its item */
const PICKUP_SHAPE_BYTES = 4 * 12;

export interface PickupObject {
    /** the object's id in its room, its layer among its bits */
    readonly id: number;
    /** where it lies, in the game's axes */
    readonly at: Vec3;
    /** the CPlayerState item it gives */
    readonly item: number;
    /** how much more of it Samus can hold: 0 for a drop that only refills */
    readonly capacity: number;
}

/** A room's script section, read without the megabytes of its shapes and textures. */
function scriptOf(room: ByteRange): Bytes {
    const head = new Bytes(room.read(0, SIZES_AT));
    guard(head.readUInt32BE(0) === MREA_MAGIC, 'not a room (MREA)');
    const count = head.readUInt32BE(COUNTS_AT + SECTIONS * 4);
    const script = head.readUInt32BE(COUNTS_AT + SCRIPT_SECTION * 4);
    guard(script < count, () => `a room of ${count} sections has its script in ${script}`);
    const c = new Cursor(new Bytes(room.read(SIZES_AT, count * 4)));
    const sizes = Array.from({ length: script + 1 }, () => c.u32());
    const at = Math.ceil((SIZES_AT + count * 4) / ALIGN) * ALIGN + sizes.slice(0, script).reduce((sum, size) => sum + size, 0);
    return new Bytes(room.read(at, sizes[script] ?? 0));
}

/** What an object does as another comes to a state: a message to a target. */
export interface ScriptLink {
    readonly message: number;
    readonly target: number;
}

export interface ScriptObject {
    readonly kind: number;
    /** its id in its room, its layer among its bits */
    readonly id: number;
    readonly links: readonly ScriptLink[];
    /** at the first of its properties after its editor name */
    readonly properties: Cursor;
}

function readObject(kind: number, c: Cursor): ScriptObject {
    const id = c.u32();
    const links = c.list(c.u32(), () => {
        c.skip(4);
        return { message: c.u32(), target: c.u32() };
    });
    c.u32();
    const nameEnd = c.bytes.indexOf(0, c.at);
    guard(nameEnd >= 0, "an object's name has no end");
    c.at = nameEnd + 1;
    return { kind, id, links, properties: c };
}

/** What `read` makes of every object of the wanted kinds in a room's script, on any of its layers. */
export function readObjects<T>(room: ByteRange, wanted: (kind: number) => boolean, read: (o: ScriptObject) => T): T[] {
    const c = new Cursor(scriptOf(room));
    guard(c.u32() === SCLY_MAGIC, 'not a script (SCLY)');
    c.skip(4);
    const layers = c.list(c.u32(), () => c.u32());
    const found: T[] = [];
    let layerAt = c.at;
    for (const size of layers) {
        c.at = layerAt + 1;
        const objects = c.u32();
        for (let i = 0; i < objects; i++) {
            const kind = c.bytes.readUInt8(c.at);
            c.skip(1);
            const next = c.u32();
            const end = c.at + next;
            if (wanted(kind)) found.push(read(readObject(kind, c)));
            c.at = end;
        }
        layerAt += size;
    }
    return found;
}

function readPickup({ id, properties: c }: ScriptObject): PickupObject {
    const at: Vec3 = [c.f32(), c.f32(), c.f32()];
    c.skip(PICKUP_SHAPE_BYTES);
    return { id, at, item: c.u32(), capacity: c.u32() };
}

/** Every pickup a room's script places. */
export const readPickups = (room: ByteRange): PickupObject[] => readObjects(room, kind => kind === PICKUP, readPickup);

/** The worlds (MLVL ids) a room's script can send Samus to. */
export const readTeleporters = (room: ByteRange): number[] =>
    readObjects(
        room,
        kind => kind === WORLD_TELEPORTER,
        ({ properties: c }) => {
            /* whether it starts on */
            c.skip(1);
            return c.u32();
        },
    );
