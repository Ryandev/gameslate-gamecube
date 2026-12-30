import { decodeHeights, isValidAssetOutput, LocationMetaSchema, selectMapLayer, worldToMapPoint, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { buildDzb, square, wall, type FakeTri } from '../fixtures/fake-stage.js';
import { COLOURS } from './drawing.js';
import { ATTRIBUTE, parseDzb } from './dzb.js';
import type { ActorEntry } from './actors.js';
import { actorPins } from './pins.js';
import { salvageCollectedBy } from '../save-flags.js';
import { floorAt, floorLabel, greatSeaMaps, islandMap, pinsInArea, sectorSquare, stageMap, exitPins, withoutSea, type Floorplan, type RoomData, type SeaSector } from './maps.js';

/* islands stand above the sea's surface (y = 1), which the maps leave as sea */
const ISLAND_Y = 200;

const room = (n: number, tris: FakeTri[], exits: RoomData['exits'] = [], pins: RoomData['pins'] = []): RoomData => ({
    room: n,
    tris: parseDzb(buildDzb(tris)),
    exits,
    pins,
});
const NO_EXIT = 0x3f;
/* a stage of no floors, of the type most interiors are (MISC) */
const NO_FLOORS = { floors: [], type: 2 };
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
    const built = stageMap('link-s-house', "Link's House", rooms, NO_FLOORS, placeOf);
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
        const fills = built?.floorplans[0]?.draw().layers.filter(l => l.fill) ?? [];
        expect(fills).toHaveLength(1);
        expect(fills[0]?.paths).toHaveLength(2);
        expect(built?.floorplans.every(f => isValidAssetOutput({ kind: 'floorplan', id: f.id, drawing: f.draw() }))).toBe(true);
    });

    it('TWW-08: pins each exit where its triangles are, named for where it leads', () => {
        const exits = layer?.landmarks.filter(l => l.kind === 'exit');
        expect(exits).toEqual([
            { id: 'exit_0_0', label: 'To sea#44', world: [1000, 33.3, 433.3], kind: 'exit' },
        ]);
        expect(layer?.landmarks.filter(l => l.kind === 'calibration')).toHaveLength(3);
    });

    it('TWW-12: pins each doorway of an exit drawn in two places, numbered from the left; one doorway in pieces is one pin', () => {
        /* two doorways out to one place, far apart, each two walls sharing an edge */
        const twoDoors = room(3, [wall(900, 0, 0), wall(900, 100, 0), wall(0, 0, 0), wall(0, 100, 0)], [{ stage: 'sea', room: 44 }]);
        expect(exitPins(twoDoors, placeOf)).toEqual([
            { id: 'exit_3_0', label: 'To sea#44', world: [0, 33.3, 83.3], kind: 'exit' },
            { id: 'exit_3_0_2', label: 'To sea#44', world: [900, 33.3, 83.3], kind: 'exit' },
        ]);
        const oneDoor = room(3, [wall(0, 0, 0), wall(0, 100, 0)], [{ stage: 'sea', room: 44 }]);
        expect(exitPins(oneDoor, placeOf).map(p => p.id)).toEqual(['exit_3_0']);
        /* side by side along z at one x: numbered down the page, whatever order the triangles come in */
        const column = room(3, [wall(0, 900, 0), wall(0, 0, 0)], [{ stage: 'sea', room: 44 }]);
        expect(exitPins(column, placeOf).map(p => [p.id, p.world[2]])).toEqual([['exit_3_0', 33.3], ['exit_3_0_2', 933.3]]);
    });

    it('fails on an exit its room lists no destination for', () => {
        expect(() => exitPins(room(2, [wall(0, 0, 3)]), placeOf)).toThrow(/exit 3 has no destination/);
    });

    it("pins no special exit (0x3b up: a shop's or a submarine's), and still fails on 0x3a", () => {
        expect(exitPins(room(2, [wall(0, 0, 0x3b), wall(10, 0, 0x3e)]), placeOf)).toEqual([]);
        expect(() => exitPins(room(2, [wall(0, 0, 0x3a)]), placeOf)).toThrow(/exit 58 has no destination/);
    });

    it('draws water apart from ground, and nothing for rooms without ground', () => {
        const wet = stageMap('w', 'W', [room(0, [...square(0, 0, 100, 100), ...square(100, 0, 200, 100, -50, { attribute: ATTRIBUTE.WATER })])], NO_FLOORS, placeOf);
        expect(wet?.floorplans[0]?.draw().layers.filter(l => l.fill)).toHaveLength(2);
        expect(stageMap('x', 'X', [room(0, [wall(0, 0, NO_EXIT)])], NO_FLOORS, placeOf)).toBeUndefined();
    });

    it('draws lava apart from ground, never as ground', () => {
        const hot = stageMap('l', 'L', [room(0, [...square(0, 0, 100, 100), ...square(100, 0, 200, 100, 0, { attribute: ATTRIBUTE.LAVA })])], NO_FLOORS, placeOf);
        expect(hot?.floorplans[0]?.draw().layers.filter(l => l.fill)).toHaveLength(2);
        /* framed and drawn as the ground alone would be: the lava takes no part in the ground */
        const dry = stageMap('l', 'L', [room(0, square(0, 0, 100, 100))], NO_FLOORS, placeOf);
        expect(hot?.location.map?.layers[0]?.affine).toEqual(dry?.location.map?.layers[0]?.affine);
        const groundOf = (b: typeof hot) => b?.floorplans[0]?.draw().layers.find(l => l.fill === COLOURS.floor)?.paths;
        expect(groundOf(hot)).toEqual(groundOf(dry));
    });
});

describe("the pins a room's actors place", () => {
    const pin = (id: string, x: number, y: number, z: number): MapLandmark => ({ id, label: id, world: [x, y, z], kind: 'poi', category: 'chests' });

    it('TWW-25: puts each room\'s pins on its layer, beside its exits', () => {
        const built = stageMap('x', 'X', [room(0, square(0, 0, 1000, 1000), [], [pin('chest_2_1', 500, 0, 500)]), room(1, square(1000, 0, 2000, 1000), [], [pin('chest_2_2', 1500, 0, 500)])], NO_FLOORS, placeOf);
        expect(built?.location.map?.layers[0]?.landmarks.filter(l => l.kind === 'poi').map(l => l.id)).toEqual(['chest_2_1', 'chest_2_2']);
    });

    it("TWW-25: leaves off a pin that would fall outside the canvas (a ship out at sea round an island's map)", () => {
        const built = islandMap('outset-island', 'Outset Island', room(44, square(-205000, 295000, -195000, 305000, ISLAND_Y), [], [pin('on', -200000, 0, 300000), pin('off', -150000, 0, 300000)]), placeOf);
        expect(built?.location.map?.layers[0]?.landmarks.filter(l => l.kind === 'poi').map(l => l.id)).toEqual(['on']);
    });

    it("TWW-25: puts a pin on a dungeon's floor by its height", () => {
        const fl = [
            { lowerY: -1000, floorNo: 128, rooms: [0] },
            { lowerY: 500, floorNo: 129, rooms: [0] },
        ];
        const tower = room(0, [...square(0, 0, 1000, 1000, 0), ...square(0, 0, 1000, 1000, 1000)], [], [pin('low', 100, 10, 100), pin('high', 100, 1010, 100)]);
        const layers = stageMap('t', 'T', [tower], { floors: fl, type: 1 }, placeOf)?.location.map?.layers ?? [];
        expect(layers.map(l => [l.id, l.landmarks.filter(p => p.kind === 'poi').map(p => p.id)])).toEqual([
            ['t.2f', ['high']],
            ['t.1f', ['low']],
        ]);
    });
});

describe("a dungeon's floors", () => {
    /* a 1F and a 2F over it: room 0 on the ground, room 1 up on the 2F over half of it, room 2 a
     * hall with ground on both and a door out from each; FLOR starts the 2F at 500 */
    const hallExits = [{ stage: 'sea', room: 44 }, { stage: 'sea', room: 11 }];
    const hallLow = [...square(1000, 0, 2000, 1000, 0), wall(2000, 0, 0)];
    /* a door whose sill is the 2F's ground, its middle well up it */
    const hallHigh: FakeTri[] = [...square(1000, 0, 2000, 1000, 1000), { points: [[2000, 1000, 500], [2000, 1300, 500], [2000, 1000, 600]], exitId: 1 }];
    const rooms = [
        room(0, square(0, 0, 1000, 1000, 0)),
        room(1, square(0, 0, 500, 1000, 1000)),
        room(2, [...hallLow, ...hallHigh], hallExits),
    ];
    const floor1 = { lowerY: -1000, floorNo: 128, rooms: [0, 2] };
    const floors = [floor1, { lowerY: 500, floorNo: 129, rooms: [1, 2] }];
    const dungeon = (fl: typeof floors, type = 1) => ({ floors: fl, type });
    const built = stageMap('dragon-roost-cavern', 'Dragon Roost Cavern', rooms, dungeon(floors), placeOf);
    const map = built?.location.map;
    const layers = map?.layers ?? [];
    const layerIn = (m: typeof map, p: { x: number; y: number; z: number; roomId: number }) =>
        m ? selectMapLayer(m, { ...p, headingDeg: 0 }, null, 0).layerId : undefined;
    const layerFor = (p: { x: number; y: number; z: number; roomId: number }) => layerIn(map, p);

    it('TWW-11: gives each floor its layer, top first, named as the game numbers floors, each with the rooms that have ground on it', () => {
        expect(LocationMetaSchema.safeParse(built?.location).success).toBe(true);
        expect(layers.map(l => [l.id, l.name, l.priority, l.rooms])).toEqual([
            ['dragon-roost-cavern.2f', 'Dragon Roost Cavern - 2F', 1, [1, 2]],
            ['dragon-roost-cavern.1f', 'Dragon Roost Cavern - 1F', 2, [0, 2]],
        ]);
        expect(built?.floorplans.map(f => f.id)).toEqual(['dragon-roost-cavern.2f', 'dragon-roost-cavern.1f']);
        /* each floor its band, the lowest with no bottom and the highest no top */
        expect(layers.map(l => l.yRange)).toEqual([[500, 1_000_000], [-1_000_000, 500]]);
        /* framed as the whole stage, so the map holds still between floors */
        expect(layers[0]?.affine).toEqual(layers[1]?.affine);
    });

    it('draws on each floor only the ground in its band', () => {
        /* each floor as a one-floor stage of just its ground would draw it: the frames match, as both
         * span the whole stage's 2000 × 1000 */
        const alone = (tris: RoomData[]) => stageMap('x', 'X', tris, NO_FLOORS, placeOf)?.floorplans[0]?.draw();
        expect(built?.floorplans[0]?.draw()).toEqual(alone([room(1, square(0, 0, 500, 1000, 1000)), room(2, hallHigh, hallExits)]));
        expect(built?.floorplans[1]?.draw()).toEqual(alone([room(0, square(0, 0, 1000, 1000, 0)), room(2, hallLow, hallExits)]));
    });

    it('pins each door on the floor of its sill', () => {
        expect(layers.map(l => l.landmarks.filter(p => p.kind === 'exit').map(p => p.label))).toEqual([['To sea#11'], ['To sea#44']]);
        /* a door on the 1F whose middle is past the 2F's start stays on the 1F */
        const tall = room(2, [...hallLow.slice(0, 2), { points: [[2000, 0, 0], [2000, 900, 0], [2000, 900, 100]], exitId: 0 }, ...hallHigh], hallExits);
        const b = stageMap('d', 'D', [rooms[0] ?? room(0, []), rooms[1] ?? room(1, []), tall], dungeon(floors), placeOf);
        expect(b?.location.map?.layers.map(l => l.landmarks.filter(p => p.kind === 'exit').map(p => p.label))).toEqual([['To sea#11'], ['To sea#44']]);
    });

    it("TWW-11: picks Link's floor by his room, and in a room on both floors by his height, the floor above at its very start", () => {
        expect(layerFor({ x: 500, y: 0, z: 500, roomId: 0 })).toBe('dragon-roost-cavern.1f');
        expect(layerFor({ x: 500, y: 1000, z: 500, roomId: 1 })).toBe('dragon-roost-cavern.2f');
        expect(layerFor({ x: 1500, y: 0, z: 500, roomId: 2 })).toBe('dragon-roost-cavern.1f');
        expect(layerFor({ x: 1500, y: 1000, z: 500, roomId: 2 })).toBe('dragon-roost-cavern.2f');
        expect(layerFor({ x: 1500, y: 500, z: 500, roomId: 2 })).toBe('dragon-roost-cavern.2f');
        expect(layerFor({ x: 1500, y: 499.9, z: 500, roomId: 2 })).toBe('dragon-roost-cavern.1f');
        /* far under the 1F (a pit, a fall) and far over the 2F, as the game's open-ended bands */
        expect(layerFor({ x: 1500, y: -50_000, z: 500, roomId: 2 })).toBe('dragon-roost-cavern.1f');
        expect(layerFor({ x: 1500, y: 50_000, z: 500, roomId: 2 })).toBe('dragon-roost-cavern.2f');
    });

    it('puts a room with ground on floors apart on the floors between, and gives a floor with no ground to the floor under it', () => {
        /* a 3F with no ground of its own between a 2F and a 4F, and a shaft with ground on 2F and 4F */
        const fl = [
            { lowerY: -1000, floorNo: 129, rooms: [0] },
            { lowerY: 500, floorNo: 130, rooms: [] },
            { lowerY: 1500, floorNo: 131, rooms: [0, 1] },
        ];
        const shaft = [room(0, [...square(0, 0, 100, 100, 0), ...square(0, 0, 100, 100, 2000)]), room(1, square(100, 0, 200, 100, 2000))];
        const m = stageMap('s', 'S', shaft, dungeon(fl), placeOf)?.location.map;
        expect(m?.layers.map(l => [l.id, l.rooms, l.yRange])).toEqual([
            ['s.4f', [0, 1], [1500, 1_000_000]],
            ['s.2f', [0], [-1_000_000, 1500]],
        ]);
        /* at the 3F's height in the shaft: the 2F, whose band now reaches the 4F's start */
        expect(layerIn(m, { x: 50, y: 1000, z: 50, roomId: 0 })).toBe('s.2f');
        /* and a door at the 3F's height goes on the 2F */
        const door = room(0, [...square(0, 0, 100, 100, 0), ...square(0, 0, 100, 100, 2000), { ...wall(0, 0, 0), points: [[0, 1000, 0], [0, 1100, 0], [0, 1000, 100]] }], [{ stage: 'sea', room: 44 }]);
        const withDoor = stageMap('s', 'S', [door, shaft[1] ?? room(1, [])], dungeon(fl), placeOf);
        expect(withDoor?.location.map?.layers.map(l => l.landmarks.filter(p => p.kind === 'exit').length)).toEqual([0, 1]);
        /* with a room's ground on the 3F, the shaft is on it too, though it has no ground there */
        const middle = stageMap('s', 'S', [...shaft, room(2, square(300, 0, 400, 100, 1000))], dungeon(fl), placeOf)?.location.map;
        expect(middle?.layers.map(l => [l.id, l.rooms])).toEqual([['s.4f', [0, 1]], ['s.3f', [0, 2]], ['s.2f', [0]]]);
        expect(layerIn(middle, { x: 50, y: 1000, z: 50, roomId: 0 })).toBe('s.3f');
    });

    it('banding as dMap_GetFloorInfoDtP: the lowest floor holds anything under every start, each later one from its start up', () => {
        const three = [{ lowerY: -100, floorNo: 127, rooms: [] }, { lowerY: 0, floorNo: 128, rooms: [] }, { lowerY: 300, floorNo: 129, rooms: [] }];
        expect([-5000, -100, -0.5, 0, 299, 300, 9000].map(y => floorAt(three, y))).toEqual([0, 0, 0, 1, 1, 2, 2]);
    });

    it('names floors 1F up and B1F down', () =>
        expect([123, 127, 128, 129, 132].map(floorLabel)).toEqual(['B5F', 'B1F', '1F', '2F', '5F']));

    it("draws one layer for a boss's or a miniboss's stage (it carries its dungeon's floors), or when one floor has ground", () => {
        for (const type of [3, 6]) {
            const boss = stageMap('b', 'B', rooms, dungeon([floor1, { lowerY: 500, floorNo: 129, rooms: [1, 2, 9] }], type), placeOf);
            expect(boss?.location.map?.layers.map(l => [l.id, l.yRange])).toEqual([['b', undefined]]);
        }
        const low = stageMap('l', 'L', [rooms[0] ?? room(0, [])], dungeon([{ ...floor1, rooms: [0] }, { lowerY: 500, floorNo: 129, rooms: [] }]), placeOf);
        expect(low?.location.map?.layers.map(l => l.id)).toEqual(['l']);
        expect(stageMap('o', 'O', rooms, dungeon(floors.slice(0, 1)), placeOf)?.location.map?.layers).toHaveLength(1);
    });

    it("refuses another stage's floors that list a room it doesn't have", () =>
        expect(() => stageMap('d', 'D', rooms, dungeon([floor1, { lowerY: 500, floorNo: 129, rooms: [1, 9] }]), placeOf)).toThrow(
            /the stage's floors list room 9, which it doesn't have/,
        ));
});

describe('ground shaded by height', () => {
    const heightsOf = (plan: Floorplan | undefined) => {
        const data = plan?.draw().heights?.data;
        if (!data) throw new Error('the map hands over no heights');
        const { triangles } = decodeHeights(data);
        return Array.from({ length: triangles.length / 3 }, (_, i) => triangles[i * 3 + 2] ?? NaN);
    };

    it('TWW-57: a house, a cave and an island hand over their ground, in the height Link is read in', () => {
        const raised = [...square(0, 0, 1000, 1000, -300), ...square(1000, 0, 2000, 1000, 700)];
        const house = stageMap('h', 'H', [room(0, raised), room(1, square(2000, 0, 3000, 1000, 40))], NO_FLOORS, placeOf);
        expect(new Set(heightsOf(house?.floorplans[0]))).toEqual(new Set([-300, 700, 40]));
        const island = islandMap('i', 'I', room(44, square(-205000, 295000, -195000, 305000, ISLAND_Y)), placeOf);
        expect(new Set(heightsOf(island?.floorplans[0]))).toEqual(new Set([ISLAND_Y]));
    });

    it("TWW-57: a dungeon's floor hands over the ground in its own band alone", () => {
        const tower = room(0, [...square(0, 0, 1000, 1000, 0), ...square(0, 0, 1000, 1000, 1000)]);
        const floors = [{ lowerY: -1000, floorNo: 128, rooms: [0] }, { lowerY: 500, floorNo: 129, rooms: [0] }];
        const built = stageMap('t', 'T', [tower], { floors, type: 1 }, placeOf);
        expect(built?.floorplans.map(f => [f.id, [...new Set(heightsOf(f))]])).toEqual([['t.2f', [1000]], ['t.1f', [0]]]);
    });

    it('TWW-58: water and lava stay as they were drawn, under the ground, and only the ground is marked', () => {
        const wet = room(0, [
            ...square(0, 0, 100, 100),
            ...square(100, 0, 200, 100, -50, { attribute: ATTRIBUTE.WATER }),
            ...square(200, 0, 300, 100, -90, { attribute: ATTRIBUTE.LAVA }),
        ]);
        const plan = stageMap('w', 'W', [wet], NO_FLOORS, placeOf)?.floorplans[0];
        const fills = plan?.draw().layers.filter(l => l.fill).map(l => [l.fill, l.ground]);
        expect(fills).toEqual([[COLOURS.water, undefined], [COLOURS.lava, undefined], [COLOURS.floor, true]]);
        expect(new Set(heightsOf(plan))).toEqual(new Set([0]));
    });

    /* two rooms along x */
    const moved = (points: FakeTri['points']): FakeTri['points'] => {
        const [a, b, c] = points;
        return [[a[0] + 2000, a[1], a[2]], [b[0] + 2000, b[1], b[2]], [c[0] + 2000, c[1], c[2]]];
    };

    it('TWW-60: a creature in the air is pinned on the ground of its own floor, in a dungeon and out of one', () => {
        const bat = (id: string, y: number): MapLandmark => ({ id, label: 'Keese', world: [500, y, 500], kind: 'enemy', category: 'enemies' });
        const pins = (b: ReturnType<typeof stageMap>) => b?.location.map?.layers.map(l => l.landmarks.filter(p => p.kind === 'enemy').map(p => [p.id, p.world[1]]));
        const cave = room(0, square(0, 0, 1000, 1000, 20), [], [bat('a', 800)]);
        /* the second room's flies over water, whose bed is the ground */
        const pool = room(1, [...square(0, 0, 1000, 1000, -80), ...square(0, 0, 1000, 1000, 100, { attribute: ATTRIBUTE.WATER })].map(t => ({ ...t, points: moved(t.points) })), [], [{ ...bat('b', 800), world: [2500, 800, 500] }]);
        expect(pins(stageMap('c', 'C', [cave, pool], NO_FLOORS, placeOf))).toEqual([[['a', 20], ['b', -80]]]);
        const tower = room(0, [...square(0, 0, 1000, 1000, 0), ...square(0, 0, 1000, 1000, 1000)], [], [bat('low', 400), bat('high', 1400)]);
        const floors = [{ lowerY: -1000, floorNo: 128, rooms: [0] }, { lowerY: 500, floorNo: 129, rooms: [0] }];
        expect(pins(stageMap('t', 'T', [tower], { floors, type: 1 }, placeOf))).toEqual([[['high', 1000]], [['low', 0]]]);
        /* flying at the 2F's height where only the 1F has ground, and in the 1F's ceiling close under the 2F */
        const hall = room(0, [...square(0, 0, 1000, 1000, 0), ...square(2000, 0, 3000, 1000, 1000)], [], [bat('over', 700)]);
        expect(pins(stageMap('t', 'T', [hall], { floors, type: 1 }, placeOf))).toEqual([[], [['over', 0]]]);
        const ceiling = room(0, [...square(0, 0, 1000, 1000, 0), ...square(0, 0, 1000, 1000, 700)], [], [bat('under', 600)]);
        const balcony = square(0, 0, 1000, 1000, 1800);
        expect(pins(stageMap('t', 'T', [room(0, balcony, [], [bat('below', 1100)]), room(1, square(0, 0, 1000, 1000, 0))], { floors, type: 1 }, placeOf))).toEqual([[], [['below', 0]]]);
        expect(pins(stageMap('t', 'T', [ceiling], { floors, type: 1 }, placeOf))).toEqual([[], [['under', 0]]]);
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

    const SEA = { locationId: 'the-great-sea', name: 'The Great Sea' };
    const sector = (n: number, name: string, tris: FakeTri[], pins: RoomData['pins'] = []): SeaSector => ({
        room: room(n, tris, [], pins),
        name,
        locationId: name.toLowerCase().replace(/ /g, '-'),
        actors: [],
    });
    const outset = sector(44, 'Outset Island', square(-205000, 295000, -195000, 305000, ISLAND_Y));
    const windfall = sector(11, 'Windfall Island', square(-1000, -201000, 1000, -199000, ISLAND_Y));
    const locationOf = (built: ReturnType<typeof greatSeaMaps>, id: string) => built.locations.find(l => l.id === id)?.location;

    it('TWW-70: a goal on the whole sea takes an id of its own where a close-up holds its pin, and waits for no visit', () => {
        const goal = { id: 'next_x', label: 'X', world: [-200000, 200, 300000] as [number, number, number], kind: 'poi' as const, goal: { locationId: 'outset-island', pinId: 'next_x' } };
        const offshore = { ...goal, id: 'next_y', world: [-240000, 0, 300000] as [number, number, number], goal: { locationId: 'outset-island', pinId: 'next_y' } };
        const holding = { ...outset, room: { ...outset.room, pins: [goal, offshore] } };
        const built = greatSeaMaps(SEA, [holding, windfall], [], placeOf, [goal, offshore]);
        const goals = (id: string) => locationOf(built, id)?.map?.layers.map(l => l.landmarks.filter(p => p.goal).map(p => [p.id, p.area]));
        /* off the close-up's edge, the spot is on the whole sea alone, under its own id */
        expect(goals('outset-island')).toEqual([[['next_x_sea', undefined], ['next_y', undefined]], [['next_x', undefined]]]);
        expect(goals('windfall-island')).toEqual([[['next_x_sea', undefined], ['next_y', undefined]], []]);
    });

    it('TWW-44: opens each sector on the whole sea, the one drawing every sector shares, its island second', () => {
        const built = greatSeaMaps(SEA, [outset, windfall], [], placeOf);
        const map = locationOf(built, 'outset-island')?.map;
        expect(LocationMetaSchema.safeParse(locationOf(built, 'outset-island')).success).toBe(true);
        const [sea, island] = map?.layers ?? [];
        expect(sea).toMatchObject({ id: 'outset-island.sea', name: 'Great Sea', rooms: [44], priority: 1, svg: 'maps/the-great-sea.svg' });
        expect(island).toMatchObject({ id: 'outset-island', name: 'Outset Island', rooms: [44], priority: 2, svg: 'maps/outset-island.svg' });
        expect(locationOf(built, 'windfall-island')?.map?.layers[0]?.svg).toBe('maps/the-great-sea.svg');
        /* one drawing of the sea, and one of each island: what the core's writer asks of one asset */
        expect(built.floorplans.map(f => f.id)).toEqual(['the-great-sea', 'outset-island', 'windfall-island']);
        for (const layer of built.locations.flatMap(l => l.location.map?.layers ?? []))
            expect(built.floorplans.some(f => layer.svg === `maps/${f.id}.svg`)).toBe(true);
        /* on the sea the sea's corners are the canvas's framed corners, and Outset's sector second from the left on the bottom row */
        expect(at(sea, -350000, -350000)).toEqual([105, 80]);
        expect(at(sea, 350000, 350000)).toEqual([895, 870]);
        expect(at(sea, -200000, 300000)).toEqual([274, 814]);
    });

    it('TWW-57: leaves the whole sea flat, and gives a picked island a height range round its own ground, which any height is in', () => {
        const hill = sector(44, 'Outset Island', [...square(-205000, 295000, -200000, 305000, 900), ...square(-200000, 295000, -195000, 305000, 900), ...square(-205000, 295000, -204000, 296000, 4000), ...[1, 2, 3, 4].flatMap(() => square(-205000, 295000, -204000, 296000, 50, { attribute: ATTRIBUTE.WATER }))]);
        const built = greatSeaMaps(SEA, [hill], [], placeOf);
        expect(built.floorplans.map(f => [f.id, f.draw().heights !== undefined])).toEqual([['the-great-sea', false], ['outset-island', true]]);
        const [sea, island] = locationOf(built, 'outset-island')?.map?.layers ?? [];
        expect(sea?.yRange).toBeUndefined();
        const [low, high] = island?.yRange ?? [NaN, NaN];
        expect((low + high) / 2).toBe(900);
        expect(low).toBeLessThan(-100_000);
        expect(high).toBeGreaterThan(100_000);
    });

    it("TWW-44: shows Link on the whole sea by default, and on his island once the player picks it", () => {
        const map = locationOf(greatSeaMaps(SEA, [outset], [], placeOf), 'outset-island')?.map;
        if (!map) throw new Error('no map');
        const link = { x: -200000, y: ISLAND_Y, z: 300000, headingDeg: 90, roomId: 44 };
        expect(selectMapLayer(map, link, null, 0).layerId).toBe('outset-island.sea');
        expect(selectMapLayer(map, null, null, 0).layerId).toBe('outset-island.sea');
        const sea = map.layers[0];
        const island = map.layers[1];
        if (!sea || !island) throw new Error('no layers');
        /* in his sector's square on the sea, and in the middle of his island's close-up */
        const onSea = worldToMapPoint(sea, link);
        expect([Math.round(onSea.u), Math.round(onSea.v), onSea.screenHeadingDeg]).toEqual([274, 814, 90]);
        const onIsland = worldToMapPoint(island, link);
        expect([Math.round(onIsland.u), Math.round(onIsland.v)]).toEqual([500, 475]);
    });

    it("TWW-09: puts Link on his sector's island, facing his way", () => {
        const built = islandMap('outset-island', 'Outset Island', room(44, square(-205000, 295000, -195000, 305000, ISLAND_Y)), placeOf);
        const layer = built?.location.map?.layers[0];
        if (!layer) throw new Error('no layer');
        /* yaw 0x4000 faces +x: right on the page */
        const link = { x: -200000, y: ISLAND_Y, z: 300000, headingDeg: 90, roomId: 44 };
        const pin = worldToMapPoint(layer, link);
        expect([Math.round(pin.u), Math.round(pin.v), pin.screenHeadingDeg]).toEqual([500, 475, 90]);
        /* yaw 0 faces +z: down the page */
        expect(worldToMapPoint(layer, { ...link, headingDeg: 0 }).screenHeadingDeg).toBe(180);
    });

    it('TWW-44: pins on the whole sea what lies out there and on its islands, from every sector, and nothing else', () => {
        const p = (id: string, category: string, x: number, z: number): MapLandmark => ({ id, label: id, world: [x, 0, z], kind: 'poi', category });
        const withPins = sector(44, 'Outset Island', square(-205000, 295000, -195000, 305000, ISLAND_Y), [
            p('chart_44_9_0', 'treasure-charts', -230000, 280000),
            p('chart_44_1_0', 'triforce-charts', -220000, 280000),
            p('chest_0_3', 'heart-pieces', -200000, 300000),
            p('enemy_44_1', 'big-octos', -210000, 310000),
            p('submarine_44_1_1', 'submarines', -260000, 260000),
            p('platform_44_2_2', 'platforms', -240000, 260000),
            p('chest_0_4', 'chests', -201000, 300000),
            p('enemy_44_2', 'enemies', -202000, 300000),
            { id: 'npc_44_3', label: 'Orca', world: [-203000, 0, 300000], kind: 'npc', category: 'npcs' },
        ]);
        const extra = [p('great_fairy_fairy-outset-island', 'great-fairies', -199000, 301000), p('tingle_statue_1', 'tingle-statues', 0, 0), p('enemy_0_7', 'enemies', 0, 0)];
        const built = greatSeaMaps(SEA, [withPins, windfall], extra, placeOf);
        const ids = (id: string) => locationOf(built, id)?.map?.layers[0]?.landmarks.filter(l => l.kind !== 'calibration').map(l => l.id);
        const expected = ['chart_44_9_0', 'chart_44_1_0', 'chest_0_3', 'enemy_44_1', 'submarine_44_1_1', 'platform_44_2_2', 'great_fairy_fairy-outset-island', 'tingle_statue_1'];
        expect(ids('outset-island')).toEqual(expected);
        expect(ids('windfall-island')).toEqual(expected);
        expect(ids('the-great-sea')).toEqual(expected);
        /* the island's own close-up keeps its own pins */
        expect(locationOf(built, 'outset-island')?.map?.layers[1]?.landmarks.map(l => l.id)).toContain('chest_0_4');
    });

    it("TWW-49: puts each sector's pins, on the whole sea and on its island, in the sector's area, leaving a pin's own area and the calibration be", () => {
        const pin = (id: string, category: string, area?: string): MapLandmark => ({ id, label: id, world: [-200000, 0, 300000], kind: 'poi', category, ...(area ? { area } : {}) });
        const withPins = sector(44, 'Outset Island', square(-205000, 295000, -195000, 305000, ISLAND_Y), [pin('chart_44_9_0', 'treasure-charts'), pin('chest_0_4', 'chests'), pin('chest_0_5', 'chests', 'elsewhere')]);
        const built = greatSeaMaps(SEA, [withPins, windfall], [pin('great_fairy_x', 'great-fairies', 'outset-island')], placeOf);
        const areas = (layer: MapLayer | undefined) => Object.fromEntries((layer?.landmarks ?? []).filter(l => !l.id.startsWith('ref_')).map(l => [l.id, l.area]));
        expect(areas(locationOf(built, 'the-great-sea')?.map?.layers[0])).toEqual({
            chart_44_9_0: 'outset-island',
            great_fairy_x: 'outset-island',
        });
        const island = locationOf(built, 'outset-island')?.map?.layers[1];
        expect(areas(island)).toMatchObject({ chest_0_4: 'outset-island', chest_0_5: 'elsewhere' });
        expect(island?.landmarks.filter(l => l.id.startsWith('ref_')).every(l => l.area === undefined)).toBe(true);
    });

    it('TWW-49: puts every pin of a place in the place, but for the calibration', () => {
        const built = stageMap('dragon-roost-cavern', 'Dragon Roost Cavern', [room(0, square(0, 0, 1000, 1000), [], [{ id: 'chest_9_1', label: 'Chest', world: [500, 0, 500], kind: 'poi', category: 'chests' }])], NO_FLOORS, placeOf);
        if (!built) throw new Error('no map');
        const landmarks = pinsInArea(built.location, 'dragon-roost-cavern').map?.layers.flatMap(l => l.landmarks) ?? [];
        expect(landmarks.find(l => l.id === 'chest_9_1')?.area).toBe('dragon-roost-cavern');
        expect(landmarks.filter(l => l.id.startsWith('ref_')).map(l => l.area)).toEqual(landmarks.filter(l => l.id.startsWith('ref_')).map(() => undefined));
        expect(landmarks.some(l => l.id.startsWith('ref_'))).toBe(true);
    });

    it("TWW-44: pins on the whole sea every sunken-treasure spot, each ticking by its sector's salvage bit, though its island's close-up leaves it off", () => {
        /* daSalvage_prm, as tools/pins.ts reads it: kind, save number, sector (for the sea's own file) and item */
        const salvage = (kind: number, saveNo: number, sectorNo: number, x: number, z: number): ActorEntry => ({
            name: 'Salvag2',
            chunk: 'ACTR',
            /* a Red Rupee: a heart would be filed with the hearts (TWW-49) */
            params: ((kind << 28) | (saveNo << 20) | (sectorNo << 12) | (0x04 << 4)) >>> 0,
            x,
            y: 0,
            z,
            angleX: 0,
            angleY: 0,
            angleZ: 0,
        });
        /* one by the island, one far out in Outset's square (past the close-up's frame), and one the sea's own file places */
        const outsetPins = actorPins([salvage(2, 3, 0, -200000, 300000), salvage(3, 9, 0, -290000, 340000)], { saveTable: 0, room: 44 });
        const openSea = actorPins([salvage(4, 5, 17, 40000, 10000)], { saveTable: 0, room: 0 });
        const withSalvage = sector(44, 'Outset Island', square(-205000, 295000, -195000, 305000, ISLAND_Y), outsetPins);
        const built = greatSeaMaps(SEA, [withSalvage, windfall], openSea, placeOf);
        const [sea, island] = locationOf(built, 'outset-island')?.map?.layers ?? [];
        const sunken = sea?.landmarks.filter(l => l.category === 'sunken-treasure').map(l => [l.id, l.collectedBy]);
        expect(sunken).toEqual([
            ['salvage_44_3_-200000_300000', salvageCollectedBy(44, 3)],
            ['salvage_44_9_-290000_340000', salvageCollectedBy(44, 9)],
            ['salvage_17_5_40000_10000', salvageCollectedBy(17, 5)],
        ]);
        expect(locationOf(built, 'the-great-sea')?.map?.layers[0]?.landmarks.filter(l => l.category === 'sunken-treasure')).toHaveLength(3);
        /* the close-up keeps the one on its ground and leaves off the one past its frame, as before */
        expect(island?.landmarks.filter(l => l.category === 'sunken-treasure').map(l => l.id)).toEqual(['salvage_44_3_-200000_300000']);
    });

    it("refuses two sectors' pins of one id: one id is one save bit", () => {
        const twin = (n: number, name: string) => sector(n, name, [], [{ id: 'chest_0_3', label: 'Piece of Heart Chest', world: [n, 0, 0], kind: 'poi', category: 'heart-pieces' }]);
        expect(() => greatSeaMaps(SEA, [twin(1, 'A'), twin(2, 'B')], [], placeOf)).toThrow(/chest_0_3 twice/);
    });

    it("leaves as sea the ground at or under the sea's surface: its own plane, shallows and seabed", () => {
        const built = islandMap(
            'outset-island',
            'Outset Island',
            room(44, [
                ...square(-250000, 250000, -150000, 350000, 0),
                ...square(-240000, 260000, -239000, 261000, -2000),
                ...square(-205000, 295000, -195000, 305000, ISLAND_Y),
            ]),
            placeOf,
        );
        const [island] = built?.location.map?.layers ?? [];
        /* framed on the island alone: its 10000 units fill the canvas's 790 of height */
        expect(island?.affine[0]).toBeCloseTo(790 / 10000, 6);
    });

    it("drops ground lying at the surface's own height, keeps a slope rising from it", () => {
        const flat = withoutSea(room(44, square(0, 0, 100, 100, 1)));
        expect(flat.tris).toEqual([]);
        const slope = withoutSea(room(44, [{ points: [[0, 0, 0], [0, 0, 100], [100, 50, 100]] }]));
        expect(slope.tris).toHaveLength(1);
    });

    it('keeps the whole sea for a sector with no ground, and no island layer', () => {
        const reef = sector(25, 'Six-Eye Reef', [wall(0, 0, NO_EXIT)]);
        const built = greatSeaMaps(SEA, [reef], [], placeOf);
        expect(locationOf(built, 'six-eye-reef')?.map?.layers.map(l => [l.id, l.priority])).toEqual([['six-eye-reef.sea', 1]]);
        expect(islandMap('six-eye-reef', 'Six-Eye Reef', reef.room, placeOf)).toBeUndefined();
    });

    it('draws every island on the whole chart, each sector named over it, unseen until the sector is sailed into (TWW-49, MAP-31)', () => {
        const built = greatSeaMaps(SEA, [windfall, outset, sector(25, 'Six-Eye Reef', [wall(0, 0, NO_EXIT)])], [], placeOf);
        const layer = locationOf(built, 'the-great-sea')?.map?.layers[0];
        expect(layer).toMatchObject({ id: 'the-great-sea', rooms: [], priority: 1 });
        expect(layer?.placeNames).toEqual([
            { label: 'Windfall Island', world: [0, ISLAND_Y, -200000], area: 'windfall-island' },
            { label: 'Outset Island', world: [-200000, ISLAND_Y, 300000], area: 'outset-island' },
        ]);
        /* a name, never a pin the core would fold into a count */
        expect(layer?.landmarks.filter(l => l.kind === 'poi')).toEqual([]);
        expect(locationOf(built, 'outset-island')?.map?.layers[0]?.placeNames).toEqual(layer?.placeNames);
        expect(built.floorplans[0]?.draw().layers.find(l => l.fill === COLOURS.floor)?.paths).toHaveLength(2);
    });

    it('draws the whole sea in sea blue under the grid and the islands, not the page behind it', () => {
        const built = greatSeaMaps(SEA, [windfall, outset], [], placeOf);
        const layers = built.floorplans[0]?.draw().layers ?? [];
        expect(layers[0]).toMatchObject({ fill: COLOURS.sea });
        expect(layers[0]?.paths).toHaveLength(1);
        expect(layers.findIndex(l => l.fill === COLOURS.floor)).toBeGreaterThan(0);
    });
});
