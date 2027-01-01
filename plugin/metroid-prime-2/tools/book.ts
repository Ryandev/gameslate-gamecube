import { guard, guardNotNull, type AssetOutput } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import { areaBit } from '../../metroid/area-bits.js';
import { creatureNotes } from '../../metroid/log/creature-pages.js';
import { logRows, type LogPlaces } from '../../metroid/log/log-list.js';
import { drawPortraits, portraits } from '../../metroid/models/creature-pictures.js';
import { CREATURES } from '../guide/creatures.js';
import { visitedSet } from '../source.js';
import { PRIME2_WORLDS, type Prime2WorldId } from '../worlds.js';
import type { NamedWorld } from './lists.js';
import { readLog, thingsIn, type Prime2LogEntry, type Prime2LogGroup } from './log.js';
import { FORMAT } from './room-file.js';
import { openPrime2Pak, parseMlvl } from './world-files.js';

/* What Build makes of the log book: the list of what is left to scan, and Ref's pages of creatures with their pictures. */

/* what the game's editor gives a thing nobody set a health for */
const UNSET_HEALTH = 5;

function placesOf(named: readonly NamedWorld[]): LogPlaces<Prime2LogGroup, Prime2WorldId> {
    const roomOf = (id: Prime2WorldId, index: number) => {
        const room = named.find(n => n.world.id === id)?.rooms.find(r => r.index === index);
        guard(room !== undefined, () => `${id} has no room ${index} to name`);
        return room;
    };
    return {
        worlds: PRIME2_WORLDS,
        roomName: (world, room) => roomOf(world, room).name,
        visited: (world, room) => ({ bit: { set: visitedSet(world), ...areaBit(room) } }),
        isLater: (world, room) => roomOf(world, room).dark,
        unset: UNSET_HEALTH,
        groups: { creatures: 'Creature', 'luminoth-lore': 'Luminoth Lore', 'pirate-logs': 'Pirate Log', 'trooper-logs': 'Trooper Log', research: 'Research' },
    };
}

/* a room only a cutscene is in has no name, and is no place to scan anything */
const readNamed = (disc: GcDisc, named: readonly NamedWorld[]): Prime2LogEntry[] =>
    readLog(disc).map(e => ({ ...e, places: e.places.filter(p => named.some(n => n.world.id === p.world && n.rooms.some(r => r.index === p.room))) }));

/** The rows of the log book's list. */
export const logBookRows = (disc: GcDisc, named: readonly NamedWorld[]) => logRows(readNamed(disc, named), CREATURES, placesOf(named));

/** Ref's pages and their pictures, a world's archive open at a time. */
export function buildCreatures(disc: GcDisc, named: readonly NamedWorld[]): AssetOutput[] {
    const log = readNamed(disc, named);
    const wanted = portraits(CREATURES, log);
    const pictures = PRIME2_WORLDS.flatMap(world => {
        const here = wanted.filter(p => p.world === world.id);
        if (here.length === 0) return [];
        const pak = openPrime2Pak(disc.open(world.pak));
        const { rooms } = parseMlvl(pak.read('MLVL', world.mlvl));
        return drawPortraits(here, {
            pak,
            format: FORMAT,
            thingsIn: no => {
                const room = rooms[no];
                guardNotNull(room, () => `${world.id} has no room ${no}`);
                return thingsIn(pak, room.areaId);
            },
        });
    });
    return [creatureNotes(CREATURES, log, placesOf(named)), ...pictures];
}
