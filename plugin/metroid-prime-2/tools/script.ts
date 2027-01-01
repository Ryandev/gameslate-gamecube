/*! Derived from PrimeDecomp/echoes (CC0-1.0): the room and script layouts as its CGameArea and ScriptLoader read them */
import { guard, guardNotNull, type Bytes } from '@mabelguide/sdk';
import type { ByteRange } from '../../gamecube/disc.js';
import { layerOf, withoutLayer } from '../../metroid/area-bits.js';
import { switchesOf, type LayerSwitch } from '../../metroid/log/layer-switches.js';
import { Cursor, type Vec3 } from '../../metroid/cursor.js';
import type { PlacedThing } from '../../metroid/rooms/room-file.js';
import { openRoom } from './room-file.js';

/*
 * A room's script. A section a layer is its script (SCLY): objects, each a kind, an id, its connections and
 * its properties, every property under an id of its own. One section more has the objects a layer's
 * script makes as it plays (SCGN), what a fight leaves among them.
 */
/* where the count of objects stands in each kind of script */
const OBJECTS_AT: Readonly<Record<string, number>> = { SCLY: 10, SCGN: 6 };

/** Each layer's script, then what they make as they play, read without unpacking the megabytes of the room's shapes. */
function scriptsOf(room: ByteRange): Bytes[] {
    const file = openRoom(room);
    /* the scripts and what they make follow each other */
    guard(file.made === file.script + file.layers, () => `a room of ${file.layers} layers has its script in ${file.script} and ${file.made}`);
    return Array.from({ length: file.layers + 1 }, (_, i) => file.section(file.script + i));
}

const text = (bytes: Bytes, at: number): string => bytes.toString('latin1', at, at + 4);

export type Properties = ReadonlyMap<number, Bytes>;

function readProperties(c: Cursor): Properties {
    return new Map(
        c.list(c.u16(), () => {
            const id = c.u32();
            const size = c.u16();
            c.skip(size);
            return [id, c.bytes.subarray(c.at - size, c.at)] as const;
        }),
    );
}

export interface ScriptLink {
    readonly message: string;
    readonly target: number;
}

export interface ScriptObject {
    readonly kind: string;
    /** its id in its world: its room and its layer among its bits */
    readonly id: number;
    readonly links: readonly ScriptLink[];
    readonly properties: Properties;
}

function readLinks(c: Cursor): Pick<ScriptObject, 'id' | 'links'> {
    const id = c.u32();
    const links = c.list(c.u16(), () => {
        /* the state it's sent on */
        c.skip(8);
        return { message: text(c.bytes, c.at - 4), target: c.u32() };
    });
    return { id, links };
}

function readObject(c: Cursor, kind: string): ScriptObject {
    const { id, links } = readLinks(c);
    /* the outer property's own id and size */
    c.skip(6);
    return { kind, id, links, properties: readProperties(c) };
}

/** Goes over every object in a room's script, on any of its layers. */
function eachObject(room: ByteRange, visit: (kind: string, c: Cursor) => void): void {
    for (const script of scriptsOf(room)) {
        const objectsAt = OBJECTS_AT[text(script, 0)];
        guardNotNull(objectsAt, 'not a script (SCLY or SCGN)');
        const c = new Cursor(script, objectsAt);
        for (let left = c.u32(); left > 0; left--) {
            const kind = text(script, c.at);
            c.skip(4);
            const size = c.u16();
            const end = c.at + size;
            visit(kind, c);
            c.at = end;
        }
    }
}

/** Every object of the wanted kinds in a room's script, on any of its layers; with none named, of them all. */
export function readObjects(room: ByteRange, wanted?: readonly string[]): ScriptObject[] {
    const found: ScriptObject[] = [];
    eachObject(room, (kind, c) => {
        if (wanted?.includes(kind) ?? true) found.push(readObject(c, kind));
    });
    return found;
}

const NO_FILE = 0xffffffff;
/** The file a property names, if it names one. */
function fileOf({ properties }: ScriptObject, property: number): number | undefined {
    const id = properties.get(property)?.readUInt32BE(0);
    return id === NO_FILE ? undefined : id;
}

/* what takes a thing out of its room: switched off, or broken bit by bit */
const REMOVES: ReadonlySet<string> = new Set(['DCTV', 'DECR']);

/**
 * The things a script places that stand for good: there when a game begins, on a layer that is
 * on then, with nothing in the room that takes them out. One that moves is where it rests.
 */
export function readStanding(room: ByteRange, startsOn: (layer: number) => boolean): PlacedThing[] {
    const removed = new Set<number>();
    const things: ScriptObject[] = [];
    eachObject(room, (kind, c) => {
        const at = c.at;
        const { id, links } = readLinks(c);
        for (const l of links) if (REMOVES.has(l.message)) removed.add(withoutLayer(l.target));
        if ((kind !== 'PLAT' && kind !== 'ACTR') || !startsOn(layerOf(id))) return;
        c.at = at;
        things.push(readObject(c, kind));
    });
    return things.flatMap(o => {
        const [model, collision] = [fileOf(o, PROPERTY.model), fileOf(o, PROPERTY.collision)];
        const editor = editorOf(o);
        if (removed.has(withoutLayer(o.id)) || model === undefined || editor.get(PROPERTY.active)?.readUInt8(0) === 0) return [];
        const place = editor.get(PROPERTY.transform);
        guardNotNull(place, () => `object 0x${o.id.toString(16)} has no place`);
        const vec = (at: number): Vec3 => [place.readFloatBE(at), place.readFloatBE(at + 4), place.readFloatBE(at + 8)];
        return [{ model, collision: collision === undefined ? undefined : { file: collision }, at: vec(0), turn: vec(12), size: vec(24) }];
    });
}

const PROPERTY = { active: 0x41435456, model: 0xc27ffa8f, collision: 0x0fc966dc, editor: 0x255a4580, transform: 0x5846524d, name: 0x494e414d, condition: 0xcec16932, conditionItem: 0xd3af8d72, item: 0xa02ef0c4, capacity: 0x28c71b54, world: 0x31ec14bc, area: 0xe0c17804, does: 0x95f8d644, turned: 0x8249f6c7 } as const;

function editorOf({ id, properties }: ScriptObject): Properties {
    const editor = properties.get(PROPERTY.editor);
    guardNotNull(editor, () => `object 0x${id.toString(16)} has no editor properties`);
    return readProperties(new Cursor(editor));
}

/** Where an object is, in the game's axes. */
export function placeOf(o: ScriptObject): Vec3 {
    const { id } = o;
    const transform = editorOf(o).get(PROPERTY.transform);
    guardNotNull(transform, () => `object 0x${id.toString(16)} has no place`);
    return [transform.readFloatBE(0), transform.readFloatBE(4), transform.readFloatBE(8)];
}

export interface PickupObject {
    readonly id: number;
    /** where it lies, in the game's axes */
    readonly at: Vec3;
    /** the CPlayerState item it gives */
    readonly item: number;
    /** how much more of it Samus can hold: 0 for a drop that only refills */
    readonly capacity: number;
    /** the model (CMDL) it is drawn with */
    readonly model: number | undefined;
    /** the memory relays that take it out of its room for good */
    readonly relays: readonly number[];
}

const same = (a: number, b: number): boolean => withoutLayer(a) === withoutLayer(b);

/** Every pickup a room's script places. */
export function readPickups(room: ByteRange): PickupObject[] {
    const all = readObjects(room, ['PCKP', 'MRLY']);
    const relays = all.filter(o => o.kind === 'MRLY');
    return all
        .filter(o => o.kind === 'PCKP')
        .map(o => {
            const item = o.properties.get(PROPERTY.item);
            guardNotNull(item, () => `pickup 0x${o.id.toString(16)} gives nothing`);
            return {
                id: o.id,
                at: placeOf(o),
                item: item.readUInt32BE(0),
                /* a property left out is the game's default, 1 */
                capacity: o.properties.get(PROPERTY.capacity)?.readUInt32BE(0) ?? 1,
                model: fileOf(o, PROPERTY.model),
                relays: relays.filter(r => r.links.some(l => l.message === 'DCTV' && same(l.target, o.id))).map(r => r.id),
            };
        });
}

/* what a layer's controller is sent: to be there, or not */
const TURNS: Readonly<Record<string, boolean>> = { INCR: true, LOAD: true, DECR: false, ULOD: false };

/** The layers a room's objects turn on or off, its own and other rooms'. */
export function switchesIn(objects: readonly ScriptObject[]): LayerSwitch[] {
    const controllers = objects.flatMap(({ kind, id, properties }) => {
        const turned = kind === 'SLCT' ? properties.get(PROPERTY.turned) : undefined;
        return turned ? [{ id, room: turned.readUInt32BE(0), layer: turned.readUInt32BE(4) }] : [];
    });
    return switchesOf(controllers, objects.flatMap(o => o.links), message => TURNS[message]);
}

/* what a special function does, by its number: a Map Station's gives the map */
const MAP_STATION = 6;

/** Where a room's Map Station is, in the game's axes; undefined in a room with none. One room has it twice, for two scenes. */
export function findMapStation(room: ByteRange): Vec3 | undefined {
    const station = readObjects(room, ['SPFN']).find(o => o.properties.get(PROPERTY.does)?.readUInt32BE(0) === MAP_STATION);
    return station && placeOf(station);
}

export interface GateObject {
    /** where it is scanned, in the game's axes */
    readonly at: Vec3;
    /** the CPlayerState item, a translator, that opens it */
    readonly item: number;
}

const nameOf = (o: ScriptObject): string => editorOf(o).get(PROPERTY.name)?.toString('latin1').replace(/\0.*$/s, '') ?? '';
/* what the disc calls the scan a gate shows once Samus holds its translator */
const GATE_SCAN = 'Translator Gate ON';

/** A room's translator gates: the check for an item that turns on the gate's own scan. */
export function readGates(room: ByteRange): GateObject[] {
    const all = readObjects(room, ['CRLY', 'POIN']);
    const scans = all.filter(o => o.kind === 'POIN' && nameOf(o) === GATE_SCAN);
    return all
        .filter(o => o.kind === 'CRLY')
        .flatMap(check => {
            const scan = scans.find(s => check.links.some(l => l.message === 'ACTV' && same(l.target, s.id)));
            const condition = check.properties.get(PROPERTY.condition);
            const item = condition && readProperties(new Cursor(condition)).get(PROPERTY.conditionItem);
            return scan && item ? [{ at: placeOf(scan), item: item.readUInt32BE(0) }] : [];
        });
}

/** Where a room's script can send Samus out of its world, or by an elevator within it: a world (MLVL) and its room (MREA). */
export const readTeleporters = (room: ByteRange): Array<{ readonly world: number; readonly area: number }> =>
    readObjects(room, ['TEL1']).flatMap(({ properties }) => {
        const [world, area] = [properties.get(PROPERTY.world), properties.get(PROPERTY.area)];
        return world && area ? [{ world: world.readUInt32BE(0), area: area.readUInt32BE(0) }] : [];
    });
