/*! Derived from PrimeDecomp/prime (CC0-1.0): the room and script layouts as its CGameArea and ScriptLoader read them */
import { guard } from '@mabelguide/sdk';
import type { ByteRange } from '../../gamecube/disc.js';
import { layerOf, withoutLayer } from '../../metroid/area-bits.js';
import { switchesOf, type LayerController, type LayerSwitch } from '../../metroid/log/layer-switches.js';
import { Cursor, inWorld, type Affine3, type Vec3 } from '../../metroid/cursor.js';
import type { PlacedThing, ThingCollision } from '../../metroid/rooms/room-file.js';
import { openRoom } from './room-file.js';

/*
 * A room's script (SCLY), a section of it: layers of objects, each a kind, a size, an id, its
 * connections and its properties, one after another in an order each kind has.
 */
const SCLY_MAGIC = 0x53434c59;
const ACTOR = 0x00;
const PLATFORM = 0x08;
const PICKUP = 0x11;
const WORLD_TELEPORTER = 0x62;
/* a pickup's turn, size, box and the box's place, between its place and its item */
const PICKUP_SHAPE_BYTES = 4 * 12;
/* how much it gives, how likely it is, how long it stays and how long it takes to go, between its capacity and its model */
const PICKUP_LOT_BYTES = 4 * 4;
/* what does one of many things by a number (CScriptSpecialFunction): for a Map Station, give the map */
const SPECIAL_FUNCTION = 0x3a;
const MAP_STATION = 6;
/* its turn, between its place and that number */
const TURN_BYTES = 12;

export interface PickupObject {
    /** the object's id in its room, its layer among its bits */
    readonly id: number;
    /** where it lies, in the game's axes */
    readonly at: Vec3;
    /** the CPlayerState item it gives */
    readonly item: number;
    /** how much more of it Samus can hold: 0 for a drop that only refills */
    readonly capacity: number;
    /** the model (CMDL) it is drawn with */
    readonly model: number;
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
    /** at the first of its properties after its editor name, and ending with them */
    readonly properties: Cursor;
}

function readObject(kind: number, c: Cursor, end: number): ScriptObject {
    const id = c.u32();
    const links = c.list(c.u32(), () => {
        c.skip(4);
        return { message: c.u32(), target: c.u32() };
    });
    c.u32();
    const nameEnd = c.bytes.indexOf(0, c.at);
    guard(nameEnd >= 0, "an object's name has no end");
    return { kind, id, links, properties: new Cursor(c.bytes.subarray(0, end), nameEnd + 1) };
}

/** What `read` makes of every object of the wanted kinds in a room's script, on any of its layers. */
export function readObjects<T>(room: ByteRange, wanted: (kind: number) => boolean, read: (o: ScriptObject) => T): T[] {
    const file = openRoom(room);
    const c = new Cursor(file.section(file.script));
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
            if (wanted(kind)) found.push(read(readObject(kind, c, end)));
            c.at = end;
        }
        layerAt += size;
    }
    return found;
}

function readPickup({ id, properties: c }: ScriptObject): PickupObject {
    const at: Vec3 = [c.f32(), c.f32(), c.f32()];
    c.skip(PICKUP_SHAPE_BYTES);
    const [item, capacity] = [c.u32(), c.u32()];
    c.skip(PICKUP_LOT_BYTES);
    return { id, at, item, capacity, model: c.u32() };
}

/** Every pickup a room's script places. */
export const readPickups = (room: ByteRange): PickupObject[] => readObjects(room, kind => kind === PICKUP, readPickup);

/** Where a room's Map Station is, in the game's axes; undefined in a room with none. */
export const findMapStation = (room: ByteRange): Vec3 | undefined =>
    readObjects(
        room,
        kind => kind === SPECIAL_FUNCTION,
        ({ properties: c }) => {
            const at = vecOf(c);
            c.skip(TURN_BYTES);
            return c.u32() === MAP_STATION ? at : undefined;
        },
    ).find(at => at !== undefined);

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

/* of a special function: turns a layer of a room's script, on or off by what it is sent */
const LAYER_CONTROLLER = 16;
const TURNS: Readonly<Record<number, boolean>> = { 7: true, 5: false };

/** A special function that turns a layer: past its turn and what it does, a text and three numbers, then the room and the layer. */
function findController({ kind, id, properties: c }: ScriptObject): LayerController | undefined {
    if (kind !== SPECIAL_FUNCTION) return undefined;
    vecOf(c);
    c.skip(TURN_BYTES);
    if (c.u32() !== LAYER_CONTROLLER) return undefined;
    const textEnd = c.bytes.indexOf(0, c.at);
    guard(textEnd >= 0, 'a special function’s text has no end');
    c.at = textEnd + 1 + 3 * 4;
    return { id, room: c.u32(), layer: c.u32() };
}

/** The layers a room's script turns on or off, its own and other rooms'; `relays` are sent to it from its world. */
export function readSwitches(room: ByteRange, relays: readonly ScriptLink[]): LayerSwitch[] {
    const all = readObjects(room, () => true, o => ({ links: o.links, controller: findController(o) }));
    return switchesOf(all.flatMap(o => o.controller ?? []), [...all.flatMap(o => o.links), ...relays], message => TURNS[message]);
}

/* what takes a thing out of its room: switched off or over, or broken bit by bit (EScriptObjectMessage) */
const REMOVES: ReadonlySet<number> = new Set([4, 5, 17]);
const NO_FILE = 0xffffffff;
const WORD = 4;
/* an animation: its character's file, which of its looks and its first move */
const ANIMATION_BYTES = 3 * WORD;
/* its health and what each weapon does to it, both counted */
const HEALTH_BYTES = 3 * WORD;
const WEAPONS = 18;
const VULNERABILITY_BYTES = 28 * WORD;
/* how it is lit and seen: a part of its own, with parts of its own, as every object of the disc has it */
const LOOKS = 14;
const LIGHTS = 14;
const LIGHTS_BYTES = 67;

/** Past how an object is lit and seen (LoadActorParameters). */
function skipLooks(c: Cursor): void {
    const looks = c.u32();
    guard(looks === LOOKS, () => `an object with ${looks} looks`);
    const lights = c.u32();
    guard(lights === LIGHTS, () => `an object lit by ${lights} values`);
    c.skip(LIGHTS_BYTES);
    /* its scan, then its models in the other visors, then how it fades */
    c.skip(c.u32() * WORD);
    c.skip(4 * WORD + 1 + 2 * WORD);
    /* which visors show it: two yes or no's round a word */
    const visors = c.u32();
    guard(visors === 3, () => `an object with ${visors} visor values`);
    c.skip(1 + WORD + 1);
    c.skip(3 + WORD);
}

const vecOf = (c: Cursor): Vec3 => [c.f32(), c.f32(), c.f32()];

interface Body {
    readonly at: Vec3;
    readonly turn: Vec3;
    readonly size: Vec3;
    /** the box that stops her, where it has no shape of its own */
    readonly box: ThingCollision;
}

/** Where an object is, and its box: turned as its room is, and always square to the world (GetCollisionBox). */
function bodyOf(c: Cursor, room: Affine3): Body {
    const [at, turn, size, extent, middle] = [vecOf(c), vecOf(c), vecOf(c), vecOf(c), vecOf(c)];
    if (extent.some(n => n < 0) || extent.every(n => n === 0)) return { at, turn, size, box: 'bounds' };
    const [rx, ry, rz] = room;
    const turned = (p: Vec3): Vec3 => inWorld([[rx[0], rx[1], rx[2], at[0]], [ry[0], ry[1], ry[2], at[1]], [rz[0], rz[1], rz[2], at[2]]], p);
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(k => turned([middle[0] + (extent[0] / 2) * (k & 1 ? 1 : -1), middle[1] + (extent[1] / 2) * (k & 2 ? 1 : -1), middle[2] + (extent[2] / 2) * (k & 4 ? 1 : -1)]));
    const edge = (axis: 0 | 1 | 2, pick: (a: number, b: number) => number) => corners.map(p => p[axis]).reduce((a, b) => pick(a, b));
    return { at, turn, size, box: { from: [edge(0, Math.min), edge(1, Math.min), edge(2, Math.min)], to: [edge(0, Math.max), edge(1, Math.max), edge(2, Math.max)] } };
}

interface Standing extends PlacedThing {
    readonly active: boolean;
}

/** LoadActor's values, as far as whether it is there. */
function readActor(c: Cursor, room: Affine3): Standing {
    const { box, ...where } = bodyOf(c, room);
    /* its mass and how fast it falls */
    c.skip(2 * WORD + HEALTH_BYTES);
    skipVulnerability(c);
    const model = c.u32();
    c.skip(ANIMATION_BYTES);
    skipLooks(c);
    /* whether it moves in a loop, and whether it can be pushed */
    c.skip(2);
    const [isSolid, , active] = [c.u8() !== 0, c.u8(), c.u8() !== 0];
    return { ...where, model, collision: isSolid ? box : undefined, active };
}

/** LoadPlatform's. */
function readPlatform(c: Cursor, room: Affine3): Standing {
    const { box, ...where } = bodyOf(c, room);
    const model = c.u32();
    c.skip(ANIMATION_BYTES);
    skipLooks(c);
    /* its speed */
    c.skip(WORD);
    const active = c.u8() !== 0;
    const file = c.u32();
    return { ...where, model, collision: file === NO_FILE ? box : { file }, active };
}

function skipVulnerability(c: Cursor): void {
    const count = c.u32();
    guard(count === WEAPONS, () => `an object with ${count} weapons to hurt it`);
    c.skip(VULNERABILITY_BYTES);
}

/**
 * The things a script places that stand for good: there when a game begins, on a layer that is
 * on then, with nothing in the room that takes them out. One that moves is where it rests.
 */
export function readStanding(room: ByteRange, transform: Affine3, startsOn: (layer: number) => boolean): PlacedThing[] {
    const removed = new Set<number>();
    const things = readObjects(
        room,
        () => true,
        ({ kind, id, links, properties }) => {
            for (const l of links) if (REMOVES.has(l.message)) removed.add(withoutLayer(l.target));
            if ((kind !== ACTOR && kind !== PLATFORM) || !startsOn(layerOf(id))) return [];
            const { active, ...thing } = kind === ACTOR ? readActor(properties, transform) : readPlatform(properties, transform);
            return active && thing.model !== NO_FILE ? [{ id, thing }] : [];
        },
    ).flat();
    return things.filter(t => !removed.has(withoutLayer(t.id))).map(t => t.thing);
}
