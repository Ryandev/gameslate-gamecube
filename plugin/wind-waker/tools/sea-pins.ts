import type { MapLandmark } from '@gameslate/sdk';
import { TWW_GREAT_FAIRIES } from '../great-fairies.js';
import { TINGLE_STATUES } from '../guide/tingle-statues.js';
import { TWW_SEA_ROOMS } from '../stages.js';
import { chestCollectedBy } from '../save-flags.js';
import { getTingleStatueTable, TINGLE_STATUE_CHEST } from '../tingle-statues.js';
import type { ExitDestination } from './dzx.js';
import { doorways, type SeaSector } from './maps.js';

/*
 * The whole sea's pins for what lies inside an island: each Great Fairy at her fountain's doorway
 * (the island's own exit into her stage, Fairy01 to Fairy06), the Big Octo's fairy at that Big
 * Octo, and each Tingle Statue at the doorway on its dungeon's island that leads into the dungeon
 * or its entrance. Every position is the disc's (an exit's collision, an actor's spawn); the
 * pins carry the checklists' own conditions, so they tick with them.
 */

const BIG_OCTO = 'Big Octo';

/** The sector a sea place's name is (TWW_SEA_ROOMS), as its room number. */
function sectorRoomOf(island: string): number {
    const at = TWW_SEA_ROOMS.indexOf(island);
    if (at < 0) throw new Error(`wind-waker: no sector is ${island}`);
    return at + 1;
}

function sectorOf(sectors: readonly SeaSector[], island: string): SeaSector {
    const room = sectorRoomOf(island);
    const s = sectors.find(x => x.room.room === room);
    if (!s) throw new Error(`wind-waker: the disc has no sea room ${room} (${island})`);
    return s;
}

/* doorways name their stage, not their place: the stages are what the tables below name */
const byStage = (d: ExitDestination): string => d.stage;

/** A sector's first doorway into the first of these stages it has one into; undefined when its
 * island has none (a stage reached through another stage, or by an actor). */
function findDoorwayInto(sector: SeaSector, stages: readonly string[]): MapLandmark['world'] | undefined {
    const all = doorways(sector.room, byStage);
    for (const stage of stages) {
        const found = all.find(d => d.dest.stage === stage);
        if (found) return found.pin.world;
    }
    return undefined;
}

/** What's pinned on the sea, and what has no spot there, each with why. */
export interface SeaPins {
    pins: MapLandmark[];
    unplaced: string[];
}

/** Each Great Fairy at her fountain's doorway on her island, or (with no fountain) at her
 * sector's one Big Octo. A fountain entered from another stage (Outset's, from the Fairy Woods,
 * whose frame isn't the sea's) has no spot on the sea. */
export function greatFairyPins(sectors: readonly SeaSector[]): SeaPins {
    const out: SeaPins = { pins: [], unplaced: [] };
    for (const f of TWW_GREAT_FAIRIES) {
        const sector = sectorOf(sectors, f.island);
        let world: MapLandmark['world'] | undefined;
        if (f.stageNo !== undefined) {
            const stage = `Fairy0${f.stageNo}`;
            world = findDoorwayInto(sector, [stage]);
            if (!world) {
                out.unplaced.push(`${f.name}: ${f.island} has no doorway into her fountain, so no pin on the sea`);
                continue;
            }
        } else {
            const octos = sector.room.pins.filter(p => p.label === BIG_OCTO);
            if (octos.length !== 1) throw new Error(`wind-waker: ${f.island} places ${octos.length} Big Octos, so no one holds ${f.name}`);
            world = octos[0]?.world;
        }
        if (!world) throw new Error(`wind-waker: no spot for ${f.name}`);
        out.pins.push({ id: `great_fairy_${f.id}`, label: f.name, world, kind: 'poi', category: 'great-fairies', collectedBy: { flag: f.id } });
    }
    return out;
}

/** Each statue's dungeon: the island it's reached from and the stages a doorway there may lead
 * into, the dungeon first, then the places on the way in (Dragon Roost Cavern's entrance is
 * reached through the Rito Aerie). The Tower of the Gods is entered by its own actor, so its
 * island has no doorway. */
export const TINGLE_STATUE_WAY_IN: ReadonlyMap<number, { island: string; stages: readonly string[] }> = new Map([
    [1, { island: 'Dragon Roost Island', stages: ['M_NewD2', 'Adanmae', 'Atorizk'] }],
    [2, { island: 'Forest Haven', stages: ['kindan', 'Omori'] }],
    [3, { island: 'Tower of the Gods Sector', stages: ['Siren'] }],
    [4, { island: 'Headstone Island', stages: ['M_Dai', 'Edaichi'] }],
    [5, { island: 'Gale Isle', stages: ['kaze', 'Ekaze'] }],
]);

/** Each Tingle Statue at its dungeon's doorway, and the statues whose island has none. */
export function tingleStatuePins(sectors: readonly SeaSector[]): SeaPins {
    const pins: MapLandmark[] = [];
    const unplaced: string[] = [];
    for (const s of TINGLE_STATUES) {
        const way = TINGLE_STATUE_WAY_IN.get(s.no);
        if (!way) throw new Error(`wind-waker: no way into Tingle Statue ${s.no}'s dungeon`);
        const world = findDoorwayInto(sectorOf(sectors, way.island), way.stages);
        if (!world) {
            unplaced.push(`${s.name}: ${way.island} has no doorway into ${s.dungeon}, so no pin on the sea`);
            continue;
        }
        const table = getTingleStatueTable(s.no);
        pins.push({
            id: `tingle_statue_${s.no}`,
            label: s.name,
            world,
            kind: 'poi',
            category: 'tingle-statues',
            context: `In ${s.dungeon}, reached from here.`,
            collectedBy: chestCollectedBy(table, TINGLE_STATUE_CHEST),
        });
    }
    return { pins, unplaced };
}
