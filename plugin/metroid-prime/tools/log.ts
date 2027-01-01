import { guardNotNull, type Bytes } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import { filesIn, joinLog, parseSavedScans, placesOf, plainText, readWorldLog, textOf, type LogEntry, type LogScan, type ScannedRoom, type ScannedThing, type WorldLog } from '../../metroid/log/read-log.js';
import type { Vec3 } from '../../metroid/cursor.js';
import type { Pak } from '../../metroid/pak.js';
import { PRIME_WORLDS, type PrimeWorld, type PrimeWorldId } from '../worlds.js';
import { openPrimePak, parseMlvl, stringOf } from './pak.js';
import { readObjects, readSwitches } from './script.js';

/** The kinds of scan the game's own count is of, as a world's save file numbers them: what else it marks (what Samus picks up, the temple's totems) isn't in it. */
const GROUPS: Readonly<Record<number, PrimeLogGroup>> = { 1: 'pirate-data', 2: 'chozo-lore', 3: 'creatures' };
export type PrimeLogGroup = 'pirate-data' | 'chozo-lore' | 'creatures';
export type PrimeLogEntry = LogEntry<PrimeLogGroup, PrimeWorldId>;

/* what it says at once, then its title in the log book */
const TITLE = 1;
/* a health and the weapons it meets, each a count of what follows: {2, health, recoil} then {18, ...} */
const HEALTH_VALUES = 2;
const WEAPONS = 18;
const WORD = 4;

function healthIn(bytes: Bytes): number | undefined {
    for (let at = 0; at + 4 * WORD <= bytes.length; at++) {
        if (bytes.readUInt8(at + 3) === HEALTH_VALUES && bytes.readUInt32BE(at) === HEALTH_VALUES && bytes.readUInt32BE(at + 3 * WORD) === WEAPONS) return bytes.readFloatBE(at + WORD);
    }
    return undefined;
}

/** Every scan of the log book, by its id. */
export function readScans(disc: GcDisc): Map<number, LogScan<PrimeLogGroup>> {
    const saved = PRIME_WORLDS.flatMap(world => {
        const pak = openPrimePak(disc.open(world.pak));
        return parseSavedScans(pak.read('SAVW', parseMlvl(pak.read('MLVL', world.mlvl)).saveId));
    });
    const places = placesOf(saved.map(s => s.id));
    return new Map(
        saved.flatMap(({ id, kind }) => {
            const [group, place] = [GROUPS[kind], places.get(id)];
            guardNotNull(place, 'a scan with no place in the list');
            return group ? [[id, { id, place, group }] as const] : [];
        }),
    );
}

/** What a room's script places, to look for scans in. */
export const thingsIn = (pak: Pak, areaId: number): ScannedThing[] =>
    readObjects(
        pak.open('MREA', areaId),
        () => true,
        ({ id, properties: c }) => {
            const own = c.bytes.subarray(c.at);
            const vec = (no: number): Vec3 => [own.readFloatBE(no * WORD), own.readFloatBE((no + 1) * WORD), own.readFloatBE((no + 2) * WORD)];
            return { id, at: () => vec(0), stands: () => ({ at: vec(0), turn: vec(3), size: vec(6) }), properties: [own], health: () => healthIn(own) };
        },
    );

/** What of the log is scanned in one world. */
export function readLogIn(pak: Pak, world: PrimeWorld, scans: ReadonlyMap<number, LogScan<PrimeLogGroup>>): WorldLog<PrimeWorldId> {
    const files = filesIn(pak);
    const { rooms, relays } = parseMlvl(pak.read('MLVL', world.mlvl));
    function* scripts(): Generator<ScannedRoom> {
        for (const { key, startsOn, areaId } of rooms) yield { key, startsOn, things: thingsIn(pak, areaId), switches: readSwitches(pak.open('MREA', areaId), relays) };
    }
    return readWorldLog(world.id, files, { scans, rooms: scripts(), titleOf: ({ id }) => plainText(stringOf(textOf(files, id), TITLE)) });
}

export function readLog(disc: GcDisc): PrimeLogEntry[] {
    const scans = readScans(disc);
    return joinLog(scans, PRIME_WORLDS.map(world => readLogIn(openPrimePak(disc.open(world.pak)), world, scans)));
}
