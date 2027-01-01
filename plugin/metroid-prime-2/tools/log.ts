/*! Derived from PrimeDecomp/echoes (CC0-1.0): the log book's tree as its CHudDecoInterfaceScan reads it */
import { guard, guardNotNull, type Bytes } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import { Cursor } from '../../metroid/cursor.js';
import { filesIn, joinLog, parseSavedScans, placesOf, plainText, readWorldLog, textOf, type LogEntry, type LogScan, type ScannedRoom, type ScannedThing, type WorldLog } from '../../metroid/log/read-log.js';
import type { Pak } from '../../metroid/pak.js';
import { PRIME2_WORLDS, type Prime2World, type Prime2WorldId } from '../worlds.js';
import { placeOf, readObjects, standsAt, switchesIn, type ScriptObject } from './script.js';
import { stringsOf, openPrime2Pak, parseMlvl } from './world-files.js';

/** The log book's own parts, by the names of the tree's branches. */
const GROUPS: Readonly<Record<string, Prime2LogGroup>> = { Creatures: 'creatures', 'Luminoth Lore': 'luminoth-lore', 'Pirate Logs': 'pirate-logs', 'Trooper Logs': 'trooper-logs', Research: 'research' };
export type Prime2LogGroup = 'creatures' | 'luminoth-lore' | 'pirate-logs' | 'trooper-logs' | 'research';
export type Prime2LogEntry = LogEntry<Prime2LogGroup, Prime2WorldId>;

/* the save's list starts with four scans of no file, by the ids 0 to 3 */
const NO_FILES = [0, 1, 2, 3];

const TREE_PAK = 'GGuiSys.pak';
const TREE = 'DUMB_ScanHierarchy';
const TREE_MAGIC = 0x48494552;
const LOG_BOOK = 'Logbook';
const NO_SCAN = 0xffffffff;

interface Branch {
    readonly name: string;
    readonly scan: number;
    /** the branch it hangs on, by its number; of the root, none there is */
    readonly parent: number;
}

/** The tree of all there is to scan: each branch a name, a scan where it is one, and what it hangs on. */
export function parseTree(bytes: Bytes): Branch[] {
    const c = new Cursor(bytes);
    guard(c.u32() === TREE_MAGIC, 'not the tree of the scans (HIER)');
    c.skip(2);
    return c.list(c.u16(), () => {
        /* its title's table */
        c.skip(4);
        const end = c.bytes.indexOf(0, c.at);
        guard(end >= 0, 'a branch’s name has no end');
        const name = c.bytes.toString('latin1', c.at, end);
        c.at = end + 1;
        return { name, scan: c.u32(), parent: c.u32() };
    });
}

/** The names over a branch, from the nearest. */
function above(tree: readonly Branch[], branch: Branch): string[] {
    const over = tree[branch.parent];
    return over ? [over.name, ...above(tree, over)] : [];
}

/** Every scan of the log book, by its id. */
export function readScans(disc: GcDisc): Map<number, LogScan<Prime2LogGroup>> {
    const saved = PRIME2_WORLDS.flatMap(world => {
        const pak = openPrime2Pak(disc.open(world.pak));
        return parseSavedScans(pak.read('SAVW', parseMlvl(pak.read('MLVL', world.mlvl)).saveId));
    });
    const places = placesOf([...NO_FILES, ...saved.map(s => s.id)]);
    const gui = openPrime2Pak(disc.open(TREE_PAK));
    const tree = parseTree(gui.read('DUMB', gui.named('DUMB', TREE)));
    return new Map(
        tree.flatMap(branch => {
            const over = above(tree, branch);
            if (branch.scan === NO_SCAN || !over.includes(LOG_BOOK)) return [];
            const [group, place] = [over.flatMap(name => GROUPS[name] ?? [])[0], places.get(branch.scan)];
            guardNotNull(group, () => `${branch.name} is in no part of the log book`);
            guardNotNull(place, () => `${branch.name} has no place in the list`);
            return [[branch.scan, { id: branch.scan, place, group, name: branch.name }] as const];
        }),
    );
}

/* an object's health among its properties: its id, its size and its value */
const HEALTH = 0xf0668919;
const HEALTH_BYTES = 4;

function healthIn({ properties }: ScriptObject): number | undefined {
    for (const bytes of properties.values()) {
        for (let at = 0; at + 6 + HEALTH_BYTES <= bytes.length; at++) {
            if (bytes.readUInt8(at) === HEALTH >>> 24 && bytes.readUInt32BE(at) === HEALTH && bytes.readUInt16BE(at + 4) === HEALTH_BYTES) return bytes.readFloatBE(at + 6);
        }
    }
    return undefined;
}

/**
 * What a scan is called. Its text starts with a word for what it is and its name ("Mechanism: …"), a log's
 * ends with its name in brackets, and a trooper's with whose it is; what has none goes by the tree's.
 */
export function titleIn(strings: readonly string[], name: string): string {
    const [says = ''] = strings;
    /* whose log it is stands in another string than the first on most of them */
    const named = /\(([^)]+)\)\s*$/.exec(says)?.[1] ?? /Log Entry[:,][^\S\n]*(.+)$/m.exec(strings.join('\n'))?.[1] ?? /^[A-Z][a-z]+:\s*(.+)$/.exec(says.split('\n')[0] ?? '')?.[1];
    return plainText(named ?? name);
}

const thingOf = (o: ScriptObject): ScannedThing => ({ id: o.id, at: () => placeOf(o), stands: () => standsAt(o), properties: [...o.properties.values()], health: () => healthIn(o) });
/** What a room's script places, to look for scans in. */
export const thingsIn = (pak: Pak, areaId: number): ScannedThing[] => readObjects(pak.open('MREA', areaId)).map(thingOf);

/** What of the log is scanned in one world. */
export function readLogIn(pak: Pak, world: Prime2World, scans: ReadonlyMap<number, LogScan<Prime2LogGroup>>): WorldLog<Prime2WorldId> {
    const files = filesIn(pak);
    const { rooms } = parseMlvl(pak.read('MLVL', world.mlvl));
    function* scripts(): Generator<ScannedRoom> {
        for (const { key, startsOn, areaId } of rooms) {
            const objects = readObjects(pak.open('MREA', areaId));
            yield { key, startsOn, things: objects.map(thingOf), switches: switchesIn(objects) };
        }
    }
    return readWorldLog(world.id, files, { scans, rooms: scripts(), titleOf: ({ id, name = '' }) => titleIn(stringsOf(textOf(files, id)), name) });
}

export function readLog(disc: GcDisc): Prime2LogEntry[] {
    const scans = readScans(disc);
    return joinLog(scans, PRIME2_WORLDS.map(world => readLogIn(openPrime2Pak(disc.open(world.pak)), world, scans)));
}
