import type { MapLandmark } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { buildDzb, wall } from '../fixtures/fake-stage.js';
import { TWW_GREAT_FAIRIES } from '../great-fairies.js';
import { TWW_SEA_ROOMS } from '../stages.js';
import { parseDzb } from './dzb.js';
import type { SeaSector } from './maps.js';
import { greatFairyPins, TINGLE_STATUE_WAY_IN, tingleStatuePins } from './sea-pins.js';

/* a sector with one doorway (exit 0) into a stage, at x, and the pins it places */
const sector = (island: string, into: string | undefined, x = 1000, pins: MapLandmark[] = []): SeaSector => ({
    room: {
        room: TWW_SEA_ROOMS.indexOf(island) + 1,
        tris: into === undefined ? [] : parseDzb(buildDzb([wall(x, 0, 0)])),
        exits: into === undefined ? [] : [{ stage: into, room: 0 }],
        pins,
    },
    name: island,
    locationId: island,
});
const octo = (x: number): MapLandmark => ({ id: `enemy_46_${x}`, label: 'Big Octo', world: [x, 0, 0], kind: 'enemy', category: 'big-octos' });
const fairyIslands = (octos: MapLandmark[]): SeaSector[] =>
    TWW_GREAT_FAIRIES.map(f => (f.stageNo === undefined ? sector(f.island, undefined, 0, octos) : sector(f.island, `Fairy0${f.stageNo}`, 1000 + (f.stageNo ?? 0))));

describe('TWW-44: the Great Fairies on the sea', () => {
    it("puts each fairy at her fountain's doorway, and Two-Eye Reef's at its Big Octo, each ticked by her checklist's flag", () => {
        const { pins, unplaced } = greatFairyPins(fairyIslands([octo(5)]));
        expect(unplaced).toEqual([]);
        expect(pins).toHaveLength(TWW_GREAT_FAIRIES.length);
        const outset = pins.find(p => p.id === 'great_fairy_fairy-outset-island');
        expect(outset).toMatchObject({ category: 'great-fairies', collectedBy: { flag: 'fairy-outset-island' } });
        expect(outset?.world[0]).toBe(1004);
        expect(pins.find(p => p.id === 'great_fairy_fairy-two-eye-reef')?.world).toEqual([5, 0, 0]);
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
    const islands = (skip: string): SeaSector[] =>
        [...TINGLE_STATUE_WAY_IN.values()].map(w => sector(w.island, w.island === skip ? undefined : w.stages[w.stages.length - 1]));

    it('takes the doorway into the dungeon over one into a place on the way', () => {
        const haven: SeaSector = { ...sector('Forest Haven', 'Omori'), room: { ...sector('Forest Haven', 'Omori').room, tris: parseDzb(buildDzb([wall(1000, 0, 0), wall(5000, 0, 1)])), exits: [{ stage: 'Omori', room: 0 }, { stage: 'kindan', room: 0 }] } };
        const sectors = [...TINGLE_STATUE_WAY_IN.values()].map(w => (w.island === 'Forest Haven' ? haven : sector(w.island, undefined)));
        expect(tingleStatuePins(sectors).pins.find(p => p.id === 'tingle_statue_2')?.world[0]).toBe(5000);
    });

    it("puts each statue at its dungeon's doorway, ticked by its chest's bit, and names a statue whose island has none", () => {
        const { pins, unplaced } = tingleStatuePins(islands('Tower of the Gods Sector'));
        expect(pins.map(p => p.id)).toEqual(['tingle_statue_1', 'tingle_statue_2', 'tingle_statue_4', 'tingle_statue_5']);
        /* the Dragon Tingle Statue lies in chest 15 of Dragon Roost Cavern's table (3) */
        expect(pins[0]).toMatchObject({ label: 'Dragon Tingle Statue', category: 'tingle-statues', collectedBy: { bit: { set: 'tbox', index: 3 * 4 + 1, mask: 0x80 } } });
        expect(unplaced).toEqual(['Goddess Tingle Statue: Tower of the Gods Sector has no doorway into Tower of the Gods, so no pin on the sea']);
    });
});
