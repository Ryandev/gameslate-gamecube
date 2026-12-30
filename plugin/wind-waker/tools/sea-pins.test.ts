import type { MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { buildDzb, wall } from '../fixtures/fake-stage.js';
import { greatFairyChecklist, greatFairyMet, TWW_GREAT_FAIRIES } from '../great-fairies.js';
import { placeId } from '../places.js';
import { TWW_SEA_ROOMS } from '../stages.js';
import { parseDzb } from './dzb.js';
import type { ActorEntry } from './actors.js';
import type { SeaSector } from './maps.js';
import { APPROXIMATE, FAIRY_WAY_IN, greatFairyPins, TINGLE_STATUE_WAY_IN, tingleStatuePins } from './sea-pins.js';

/* a sector with one doorway (exit 0) into a stage, at x, and the pins and actors it places */
const sector = (island: string, into: string | undefined, x = 1000, pins: MapLandmark[] = [], actors: ActorEntry[] = []): SeaSector => ({
    room: {
        room: TWW_SEA_ROOMS.indexOf(island) + 1,
        tris: into === undefined ? [] : parseDzb(buildDzb([wall(x, 0, 0)])),
        exits: into === undefined ? [] : [{ stage: into, room: 0 }],
        pins,
    },
    name: island,
    locationId: placeId(island),
    actors,
});
const actor = (name: string, x: number, z: number): ActorEntry => ({ name, chunk: 'ACTR', params: 0, x, y: 0, z, angleX: 0, angleY: 0, angleZ: 0 });
const octo = (x: number): MapLandmark => ({ id: `enemy_46_${x}`, label: 'Big Octo', world: [x, 0, 0], kind: 'enemy', category: 'big-octos' });
/* each fairy's island with a doorway into her fountain, or into the stage it's reached through */
const fairyIslands = (octos: MapLandmark[]): SeaSector[] =>
    TWW_GREAT_FAIRIES.map(f =>
        f.stageNo === undefined
            ? sector(f.island, undefined, 0, octos)
            : sector(f.island, FAIRY_WAY_IN.get(f.id)?.stage ?? `Fairy0${f.stageNo}`, 1000 + (f.stageNo ?? 0)),
    );

describe('TWW-44: the Great Fairies on the sea', () => {
    it("puts each fairy at her fountain's doorway, and Two-Eye Reef's at its Big Octo, each ticked by her checklist row's event", () => {
        const { pins, unplaced } = greatFairyPins(fairyIslands([octo(5)]));
        expect(unplaced).toEqual([]);
        expect(pins).toHaveLength(TWW_GREAT_FAIRIES.length);
        const rows = greatFairyChecklist().entries ?? [];
        for (const f of TWW_GREAT_FAIRIES) expect(pins.find(p => p.id === `great_fairy_${f.id}`)?.collectedBy, f.id).toEqual(rows.find(r => r.id === f.id)?.collectedBy);
        const northern = pins.find(p => p.id === 'great_fairy_fairy-northern-fairy-island');
        /* unseen until her island's sector is sailed into (TWW-49) */
        expect(northern).toMatchObject({ category: 'great-fairies', collectedBy: greatFairyMet('fairy-northern-fairy-island'), area: 'northern-fairy-island' });
        expect(northern?.world[0]).toBe(1001);
        expect(northern?.context).toBeUndefined();
        expect(pins.find(p => p.id === 'great_fairy_fairy-two-eye-reef')?.world).toEqual([5, 0, 0]);
    });

    it("TWW-46: puts Outset's fairy at the doorway into the Fairy Woods, saying it's approximate, and not at a fountain doorway", () => {
        const { pins } = greatFairyPins(fairyIslands([octo(5)]));
        const outset = pins.find(p => p.id === 'great_fairy_fairy-outset-island');
        expect(outset).toMatchObject({ world: [1004, expect.any(Number), expect.any(Number)], collectedBy: greatFairyMet('fairy-outset-island') });
        expect(outset?.context).toContain('Fairy Woods');
        expect(outset?.context).toContain(APPROXIMATE);
        /* seen on the map on 2026-12-16: approximate, no longer untested */
        expect(APPROXIMATE).toBe('Position approximate.');
        /* a doorway straight into her fountain's stage is not the way the game has in */
        const fountainDoor = fairyIslands([octo(5)]).map(s => (s.name === 'Outset Island' ? sector('Outset Island', 'Fairy04') : s));
        expect(greatFairyPins(fountainDoor).unplaced).toEqual([expect.stringMatching(/^.+: Outset Island has no doorway into her fountain/)]);
    });

    it("names a fairy whose island has no doorway into her fountain, and refuses a reef with no Big Octo or two", () => {
        const islands = fairyIslands([octo(5)]);
        const noDoor = islands.map(s => (s.name === 'Outset Island' ? sector('Outset Island', 'LinkRM') : s));
        const { pins, unplaced } = greatFairyPins(noDoor);
        expect(pins.map(p => p.id)).not.toContain('great_fairy_fairy-outset-island');
        expect(unplaced).toEqual([expect.stringMatching(/^.+: Outset Island has no doorway into her fountain, so no pin on the sea$/)]);
        expect(() => greatFairyPins(fairyIslands([]))).toThrow(/0 Big Octos/);
        expect(() => greatFairyPins(fairyIslands([octo(5), octo(9)]))).toThrow(/2 Big Octos/);
    });
});

describe('TWW-44: the Tingle Statues on the sea', () => {
    /* each island with a doorway into its dungeon's last way-in stage, but `skip`'s; the tower's
     * sector with no doorway and its tower actor at (70, 80) */
    const islands = (skip: string, tower: ActorEntry[] = [actor('X_tower', 70, 80)]): SeaSector[] =>
        [...TINGLE_STATUE_WAY_IN.values()].map(w =>
            w.actor ? sector(w.island, undefined, 0, [], tower) : sector(w.island, w.island === skip ? undefined : w.stages[w.stages.length - 1]),
        );

    it('takes the doorway into the dungeon over one into a place on the way', () => {
        const haven: SeaSector = { ...sector('Forest Haven', 'Omori'), room: { ...sector('Forest Haven', 'Omori').room, tris: parseDzb(buildDzb([wall(1000, 0, 0), wall(5000, 0, 1)])), exits: [{ stage: 'Omori', room: 0 }, { stage: 'kindan', room: 0 }] } };
        const sectors = [...TINGLE_STATUE_WAY_IN.values()].map(w => (w.island === 'Forest Haven' ? haven : sector(w.island, undefined)));
        expect(tingleStatuePins(sectors).pins.find(p => p.id === 'tingle_statue_2')?.world[0]).toBe(5000);
    });

    it("puts each statue at its dungeon's doorway, ticked by its chest's bit, and names a statue whose island has none", () => {
        const { pins, unplaced } = tingleStatuePins(islands('Gale Isle'));
        expect(pins.map(p => p.id)).toEqual(['tingle_statue_1', 'tingle_statue_2', 'tingle_statue_3', 'tingle_statue_4']);
        /* the Dragon Tingle Statue lies in chest 15 of Dragon Roost Cavern's table (3) */
        expect(pins[0]).toMatchObject({ label: 'Dragon Tingle Statue', category: 'tingle-statues', collectedBy: { bit: { set: 'tbox', index: 3 * 4 + 1, mask: 0x80 } }, area: 'dragon-roost-island' });
        expect(pins[0]?.context).not.toContain(APPROXIMATE);
        expect(unplaced).toEqual(['Wind Tingle Statue: Gale Isle has no doorway into Wind Temple, so no pin on the sea']);
    });

    it("TWW-46: puts the Tower of the Gods' statue on the tower's own actor, saying it's approximate, ticked by its chest", () => {
        const { pins, unplaced } = tingleStatuePins(islands(''));
        expect(unplaced).toEqual([]);
        const goddess = pins.find(p => p.id === 'tingle_statue_3');
        /* the Tower of the Gods' table (5), chest 15 */
        expect(goddess).toMatchObject({ label: 'Goddess Tingle Statue', world: [70, 0, 80], collectedBy: { bit: { set: 'tbox', index: 5 * 4 + 1, mask: 0x80 } } });
        expect(goddess?.context).toContain(APPROXIMATE);
    });

    it('TWW-46: names the statue of a tower sector with no tower actor, and refuses one with two', () => {
        const { pins, unplaced } = tingleStatuePins(islands('', []));
        expect(pins.map(p => p.id)).not.toContain('tingle_statue_3');
        expect(unplaced).toEqual(['Goddess Tingle Statue: Tower of the Gods Sector has no doorway or X_tower into Tower of the Gods, so no pin on the sea']);
        expect(() => tingleStatuePins(islands('', [actor('X_tower', 1, 1), actor('X_tower', 2, 2)]))).toThrow(/places 2 X_tower/);
    });
});
