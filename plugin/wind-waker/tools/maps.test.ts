import { isValidAssetOutput, LocationMetaSchema, selectMapLayer, worldToMapPoint, type MapLayer } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { buildDzb, square, wall, type FakeTri } from '../fixtures/fake-stage.js';
import { COLOURS } from './drawing.js';
import { ATTRIBUTE, parseDzb } from './dzb.js';
import { greatSeaMap, sectorMap, sectorSquare, stageMap, exitPins, withoutSea, type RoomData } from './maps.js';

/* islands stand above the sea's surface (y = 1), which the maps leave as sea */
const ISLAND_Y = 200;

const room = (n: number, tris: FakeTri[], exits: RoomData['exits'] = []): RoomData => ({
    room: n,
    tris: parseDzb(buildDzb(tris)),
    exits,
});
const NO_EXIT = 0x3f;
const placeOf = (d: { stage: string; room: number }) => `${d.stage}#${d.room}`;

const at = (layer: MapLayer | undefined, x: number, z: number) => {
    if (!layer) throw new Error('no layer');
    const p = worldToMapPoint(layer, { x, y: 0, z, headingDeg: 0 });
    return [Math.round(p.u), Math.round(p.v)];
};

describe('a stage map', () => {
    const rooms = [
        room(0, [...square(0, 0, 1000, 1000), wall(1000, 400, 0)], [{ stage: 'sea', room: 44 }]),
        room(1, square(1000, 0, 2000, 500)),
        room(2, [wall(0, 0, NO_EXIT)]),
    ];
    const built = stageMap('link-s-house', "Link's House", rooms, placeOf);
    const layer = built?.location.map?.layers[0];

    it('frames every room on one layer and names its rooms', () => {
        expect(LocationMetaSchema.safeParse(built?.location).success).toBe(true);
        expect(built?.location.map?.layers).toHaveLength(1);
        expect(layer?.rooms).toEqual([0, 1, 2]);
        expect(layer?.svg).toBe('maps/link-s-house.svg');
        /* the ground spans x 0..2000, z 0..1000: centred on the 1000 × 950 canvas */
        expect(at(layer, 0, 0)[0]).toBeLessThan(at(layer, 2000, 0)[0] ?? 0);
        expect(at(layer, 1000, 500)).toEqual([500, 475]);
    });

    it('draws each room with ground as its own outlined shape', () => {
        const fills = built?.floorplans[0]?.drawing.layers.filter(l => l.fill) ?? [];
        expect(fills).toHaveLength(1);
        expect(fills[0]?.paths).toHaveLength(2);
        expect(built?.floorplans.every(f => isValidAssetOutput({ kind: 'floorplan', id: f.id, drawing: f.drawing }))).toBe(true);
    });

    it('TWW-08: pins each exit where its triangles are, named for where it leads', () => {
        const exits = layer?.landmarks.filter(l => l.kind === 'exit');
        expect(exits).toEqual([
            { id: 'exit_0_0', label: 'To sea#44', world: [1000, 33.3, 433.3], kind: 'exit' },
        ]);
        expect(layer?.landmarks.filter(l => l.kind === 'calibration')).toHaveLength(3);
    });

    it('fails on an exit its room lists no destination for', () => {
        expect(() => exitPins(room(2, [wall(0, 0, 3)]), placeOf)).toThrow(/exit 3 has no destination/);
    });

    it("pins no special exit (0x3b up: a shop's or a submarine's), and still fails on 0x3a", () => {
        expect(exitPins(room(2, [wall(0, 0, 0x3b), wall(10, 0, 0x3e)]), placeOf)).toEqual([]);
        expect(() => exitPins(room(2, [wall(0, 0, 0x3a)]), placeOf)).toThrow(/exit 58 has no destination/);
    });

    it('draws water apart from ground, and nothing for rooms without ground', () => {
        const wet = stageMap('w', 'W', [room(0, [...square(0, 0, 100, 100), ...square(100, 0, 200, 100, -50, { attribute: ATTRIBUTE.WATER })])], placeOf);
        expect(wet?.floorplans[0]?.drawing.layers.filter(l => l.fill)).toHaveLength(2);
        expect(stageMap('x', 'X', [room(0, [wall(0, 0, NO_EXIT)])], placeOf)).toBeUndefined();
    });

    it('draws lava apart from ground, never as ground', () => {
        const hot = stageMap('l', 'L', [room(0, [...square(0, 0, 100, 100), ...square(100, 0, 200, 100, 0, { attribute: ATTRIBUTE.LAVA })])], placeOf);
        expect(hot?.floorplans[0]?.drawing.layers.filter(l => l.fill)).toHaveLength(2);
        /* framed and drawn as the ground alone would be: the lava takes no part in the ground */
        const dry = stageMap('l', 'L', [room(0, square(0, 0, 100, 100))], placeOf);
        expect(hot?.location.map?.layers[0]?.affine).toEqual(dry?.location.map?.layers[0]?.affine);
        const groundOf = (b: typeof hot) => b?.floorplans[0]?.drawing.layers.find(l => l.fill === COLOURS.floor)?.paths;
        expect(groundOf(hot)).toEqual(groundOf(dry));
    });
});

describe('the Great Sea', () => {
    it('numbers its sectors row by row from the top left', () => {
        expect(sectorSquare(1)).toEqual({ xMin: -350000, xMax: -250000, zMin: -350000, zMax: -250000 });
        expect(sectorSquare(11)).toEqual({ xMin: -50000, xMax: 50000, zMin: -250000, zMax: -150000 });
        expect(sectorSquare(49)).toEqual({ xMin: 250000, xMax: 350000, zMin: 250000, zMax: 350000 });
        expect(() => sectorSquare(0)).toThrow(/no sector 0/);
        expect(() => sectorSquare(50)).toThrow(/no sector 50/);
    });

    it("gives a sector its island first and the chart second, the sector marked on it", () => {
        const built = sectorMap('outset-island', 'Outset Island', room(44, square(-205000, 295000, -195000, 305000, ISLAND_Y)), placeOf);
        const [island, chart] = built.location.map?.layers ?? [];
        expect(island).toMatchObject({ id: 'outset-island', rooms: [44], priority: 1 });
        expect(chart).toMatchObject({ id: 'outset-island.chart', rooms: [], priority: 2, name: 'Sea chart' });
        expect(built.floorplans.map(f => f.id)).toEqual(['outset-island', 'outset-island.chart']);
        /* on the chart the sea's corners are the canvas's framed corners, and Outset's sector second from the left on the bottom row */
        expect(at(chart, -350000, -350000)).toEqual([105, 80]);
        expect(at(chart, 350000, 350000)).toEqual([895, 870]);
        expect(at(chart, -200000, 300000)).toEqual([274, 814]);
        const marked = built.floorplans[1]?.drawing.layers.find(l => l.fill);
        expect(marked?.paths).toEqual(['M217.9,757.2L330.7,757.2L330.7,870L217.9,870Z']);
    });

    it("TWW-09: puts Link on his sector's island, facing his way", () => {
        const built = sectorMap('outset-island', 'Outset Island', room(44, square(-205000, 295000, -195000, 305000, ISLAND_Y)), placeOf);
        const map = built.location.map;
        if (!map) throw new Error('no map');
        /* yaw 0x4000 faces +x: right on the page */
        const link = { x: -200000, y: ISLAND_Y, z: 300000, headingDeg: 90, roomId: 44 };
        const layer = map.layers.find(l => l.id === selectMapLayer(map, link, null, 0).layerId);
        expect(layer?.id).toBe('outset-island');
        if (!layer) throw new Error('no layer');
        const pin = worldToMapPoint(layer, link);
        expect([Math.round(pin.u), Math.round(pin.v), pin.screenHeadingDeg]).toEqual([500, 475, 90]);
        /* yaw 0 faces +z: down the page */
        expect(worldToMapPoint(layer, { ...link, headingDeg: 0 }).screenHeadingDeg).toBe(180);
    });

    it("leaves as sea the ground at or under the sea's surface: its own plane, shallows and seabed", () => {
        const built = sectorMap(
            'outset-island',
            'Outset Island',
            room(44, [
                ...square(-250000, 250000, -150000, 350000, 0),
                ...square(-240000, 260000, -239000, 261000, -2000),
                ...square(-205000, 295000, -195000, 305000, ISLAND_Y),
            ]),
            placeOf,
        );
        const [island] = built.location.map?.layers ?? [];
        /* framed on the island alone: its 10000 units fill the canvas's 790 of height */
        expect(island?.affine[0]).toBeCloseTo(790 / 10000, 6);
    });

    it("drops ground lying at the surface's own height, keeps a slope rising from it", () => {
        const flat = withoutSea(room(44, square(0, 0, 100, 100, 1)));
        expect(flat.tris).toEqual([]);
        const slope = withoutSea(room(44, [{ points: [[0, 0, 0], [0, 0, 100], [100, 50, 100]] }]));
        expect(slope.tris).toHaveLength(1);
    });

    it('keeps the chart for a sector with no ground', () => {
        const built = sectorMap('open', 'Open', room(25, [wall(0, 0, 0)], [{ stage: 'x', room: 0 }]), placeOf);
        expect(built.location.map?.layers.map(l => [l.id, l.priority])).toEqual([['open.chart', 1]]);
    });

    it('draws every island on the whole chart, with a pin naming each sector', () => {
        const built = greatSeaMap('the-great-sea', 'The Great Sea', [
            { room: room(11, square(-1000, -201000, 1000, -199000, ISLAND_Y)), name: 'Windfall Island' },
            { room: room(44, square(-205000, 295000, -195000, 305000, ISLAND_Y)), name: 'Outset Island' },
            { room: room(25, [wall(0, 0, NO_EXIT)]), name: 'Six-Eye Reef' },
        ]);
        const layer = built.location.map?.layers[0];
        expect(layer?.landmarks.filter(l => l.kind === 'poi')).toEqual([
            { id: 'sector_11', label: 'Windfall Island', world: [0, ISLAND_Y, -200000], kind: 'poi' },
            { id: 'sector_44', label: 'Outset Island', world: [-200000, ISLAND_Y, 300000], kind: 'poi' },
        ]);
        expect(built.floorplans[0]?.drawing.layers.find(l => l.fill)?.paths).toHaveLength(2);
    });
});
