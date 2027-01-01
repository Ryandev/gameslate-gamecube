import { guard, guardNotNull, type AssetOutput } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import { areaBit } from '../../metroid/area-bits.js';
import { creatureNotes } from '../../metroid/log/creature-pages.js';
import { logRows, type LogPlaces } from '../../metroid/log/log-list.js';
import { drawPortraits, portraits } from '../../metroid/models/creature-pictures.js';
import { CREATURES } from '../guide/creatures.js';
import { visitedSet } from '../source.js';
import { PRIME_WORLDS, type PrimeWorldId } from '../worlds.js';
import type { NamedWorld } from './lists.js';
import { readLog, thingsIn, type PrimeLogGroup } from './log.js';
import { openPrimePak, parseMlvl } from './pak.js';
import { FORMAT } from './room-file.js';

/* what the game's editor gives a thing nobody set a health for */
const UNSET_HEALTH = 5;
/* as the story comes to them; the list of worlds is the disc's */
const IN_ORDER: readonly PrimeWorldId[] = ['space-pirate-frigate', 'tallon-overworld', 'chozo-ruins', 'magmoor-caverns', 'phendrana-drifts', 'phazon-mines', 'impact-crater'];

/* What Build makes of the log book: the list of what is left to scan, and Ref's pages of creatures with their pictures. */

function placesOf(named: readonly NamedWorld[]): LogPlaces<PrimeLogGroup, PrimeWorldId> {
    const roomOf = (id: PrimeWorldId, index: number) => {
        const room = named.find(n => n.world.id === id)?.rooms.find(r => r.index === index);
        guard(room !== undefined, () => `${id} has no room ${index} to name`);
        return room;
    };
    return {
        worlds: [...PRIME_WORLDS].sort((a, b) => IN_ORDER.indexOf(a.id) - IN_ORDER.indexOf(b.id)),
        unset: UNSET_HEALTH,
        last: 'impact-crater',
        roomName: (world, room) => roomOf(world, room).name,
        visited: (world, room) => ({ bit: { set: visitedSet(world), ...areaBit(room) } }),
        groups: { creatures: 'Creature', 'pirate-data': 'Pirate Data', 'chozo-lore': 'Chozo Lore' },
        left: { world: 'space-pirate-frigate', says: 'There is no way back there.' },
    };
}

/** The rows of the log book's list. */
export const logBookRows = (disc: GcDisc, named: readonly NamedWorld[]) => logRows(readLog(disc), CREATURES, placesOf(named));

/** Ref's pages and their pictures, a world's archive open at a time. */
export function buildCreatures(disc: GcDisc, named: readonly NamedWorld[]): AssetOutput[] {
    const log = readLog(disc);
    const wanted = portraits(CREATURES, log);
    const pictures = PRIME_WORLDS.flatMap(world => {
        const here = wanted.filter(p => p.world === world.id);
        if (here.length === 0) return [];
        const pak = openPrimePak(disc.open(world.pak));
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
