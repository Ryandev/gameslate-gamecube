import { decodeHeights, evaluate, guardNotNull, isValidAssetOutput, LandmarkSchema, reachedAreas, type GameState, type MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { inputFile } from '../../gamecube/fixtures/fake-disc.js';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import { buildJ3d, type FakeModel } from '../../gamecube/fixtures/fake-j3d.js';
import { square } from '../../super-mario-sunshine/fixtures/fake-stage.js';
import { drawModel, drawnTwice } from '../../wind-waker/tools/model-scenery.js';
import { buildCodes, buildGrid, creature, item, pellet, pikmin2Disc, placesText, type FakePlaced } from '../fixtures/fake-files-2.js';
import { fakePikmin2Mem1, fakePikmin2Memory } from '../fixtures/fake-pikmin-2.js';
import { readPikmin2Raw } from '../read.js';
import { pikmin2State } from '../source.js';
import { AREAS } from '../stages.js';
import { TREASURE_LISTS } from '../treasures.js';
import { pikmin2Extractor } from './assets.js';
import { readGrid } from './collision.js';
import { canvasOf, outline, pageOf } from '../../pikmin/tools/maps.js';
import { groundOf } from './maps.js';
import { areaPins, type Loads } from './pins.js';
import { readPlaces, type Load, type Vec } from './places.js';

const [area] = AREAS;
if (!area) throw new Error('no areas');
const LOAD: Load = { least: 5, most: 10, pokos: 50, buried: 'no' };
const loads = (more: Partial<Load> = {}): Loads => ({ treasure: Array.from({ length: TREASURE_LISTS.treasure }, () => ({ ...LOAD, ...more })), kit: Array.from({ length: TREASURE_LISTS.kit }, () => LOAD) });
const pinsFor = (things: readonly FakePlaced[], own = loads()): MapLandmark[] => {
    const pins = areaPins(area, readPlaces(placesText(things)), own);
    for (const p of pins) LandmarkSchema.parse(p);
    return pins;
};
const one = (thing: string, own?: Loads): MapLandmark[] => pinsFor([{ thing, at: [1, 2, 3] }], own);
const state = (flags: Record<string, boolean>, counters: Record<string, number> = {}): GameState => ({ phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: area.id, position: null, objectives: {}, counters, flags });
const holds = (c: MapLandmark['hiddenWhen'], s: GameState): boolean => c !== undefined && evaluate(c, s) === 'met';
const shown = (pins: readonly MapLandmark[], s: GameState): MapLandmark[] => pins.filter(p => !holds(p.hiddenWhen, s));

describe('pins', () => {
    it('PIKTWO-20: a treasure is "A treasure" until the ship has it, then ticked and by its name, one pin at a time', () => {
        const pins = one(pellet(3, 47));
        const [before, after] = [state({ [`been-${area.id}`]: true, 'got-treasure-47': false }), state({ [`been-${area.id}`]: true, 'got-treasure-47': true })];
        const see = (s: GameState) => shown(pins, s).map(p => [p.label, holds(p.revealWhen, s), holds(p.collectedBy, s)]);
        expect(see(before)).toEqual([['A treasure', true, false]]);
        expect(see(after)).toEqual([['Fossilized Ursidae', true, true]]);
        expect(JSON.stringify(shown(pins, before))).not.toContain('Ursidae');
        expect(pins.map(p => p.world)).toEqual([[1, 2, 3], [1, 2, 3]]);
    });

    it('PIKTWO-18: it says how many carry it, and who can dig it out', () => {
        const words = (more: Partial<Load>, thing = pellet(3, 47)) => one(thing, loads(more))[0]?.context;
        expect(words({})).toBe('It takes 5 Pikmin to carry it; there is room for 10.');
        expect(words({ buried: 'partly' })).toContain('any Pikmin dig it out');
        expect(words({ buried: 'whole' })).toContain('most Pikmin walk right over it');
        expect(words({ least: 1000 })).toBe('It takes the strength of 1,000 to carry it. No more than 100 can be out at once, so it needs stronger ones.');
        expect(words({ buried: 'whole' }, creature(0x032f))).toBe('A creature here has it: beat it first. It takes 5 Pikmin to carry it.');
    });

    it('PIKTWO-47: the two big ones above ground have a mark, "?" until he has met it, and done only by what that very one held', () => {
        const see = (pins: readonly MapLandmark[], flags: Record<string, boolean>) => pins.filter(p => p.category === 'bosses').map(p => [p.id, p.label, holds(p.revealWhen, state({ [`been-${area.id}`]: true, ...flags })), holds(p.collectedBy, state(flags))]);
        const snagret = one(creature(0, '{0005}', 34));
        expect(see(snagret, { 'seen-burrowing-snagret': false, 'beaten-burrowing-snagret': true })).toEqual([['boss-burrowing-snagret', 'Burrowing Snagret', false, false]]);
        expect(see(snagret, { 'seen-burrowing-snagret': true })).toEqual([['boss-burrowing-snagret', 'Burrowing Snagret', true, false]]);
        const toady = one(creature(0x032f, '{0005}', 101));
        expect(toady.map(p => p.id)).toEqual(['treasure-47-unknown', 'treasure-47', 'boss-toady-bloyster']);
        expect(see(toady, { 'seen-toady-bloyster': false, 'got-treasure-47': false })).toEqual([['boss-toady-bloyster', 'Toady Bloyster', false, false]]);
        expect(see(toady, { 'seen-toady-bloyster': true, 'got-treasure-47': true })).toEqual([['boss-toady-bloyster', 'Toady Bloyster', true, true]]);
        /* the ordinary ones are where the running game has them */
        expect(one(creature(0, '{0005}', 2))).toEqual([]);
    });

    it('PIKTWO-20: a treasure the pack has no name for stops the build', () => {
        expect(() => one(pellet(3, 1))).toThrow('treasure-1');
    });

    it('PIKTWO-21: a cave has its name once he has been down it, and ticks when all its treasures are found', () => {
        const pins = one(item('cave', 'a', 'b', '{t_01}'));
        const see = (been: boolean, found: number) => {
            const s = state({ [`been-${area.id}`]: true, 'been-emergence-cave': been }, { 'cave-emergence-cave': found });
            return shown(pins, s).map(p => [p.label, holds(p.revealWhen, s), holds(p.collectedBy, s)]);
        };
        expect(see(false, 0)).toEqual([['A cave', true, false]]);
        expect(see(true, 2)).toEqual([['Emergence Cave', true, false]]);
        expect(see(true, 3)).toEqual([['Emergence Cave', true, true]]);
        /* one the game kept from its making leads nowhere */
        expect(one(item('cave', 'a', 'b', '{test}'))).toEqual([]);
    });

    it('PIKTWO-22: an Onion is marked where it waits until he has it, and where it lands from then on; the ship always', () => {
        const pins = pinsFor([{ thing: item('onyn', 2, 0), at: [1, 0, 1] }, { thing: item('onyn', 2, 1), at: [2, 0, 2] }, { thing: item('onyn', 4, 1), at: [3, 0, 3] }]);
        const see = (has: boolean) => shown(pins, state({ 'onion-yellow': has })).map(p => [p.id, p.label]);
        expect(see(false)).toEqual([['yellow-onion-waiting', 'Yellow Onion'], ['ship', 'The ship']]);
        expect(see(true)).toEqual([['yellow-onion', 'Yellow Onion'], ['ship', 'The ship']]);
        /* each kind of pin in a colour of its own */
        const tints = pinsFor([0, 1, 2, 4].map((which, i) => ({ thing: item('onyn', which, 1), at: [i, 0, 0] as const })).concat([{ thing: pellet(3, 47), at: [9, 0, 0] }, { thing: item('cave', 'a', 'b', '{t_01}'), at: [8, 0, 0] }])).map(p => p.tint);
        expect(new Set(tints).size).toBe(6);
    });

    it('PIKTWO-23: gates, bridges, weights and clogs say what they take', () => {
        const words = [item('gate', 1, 0), item('gate', 1, 1), item('dgat', 1), item('brdg', 1), item('dwfl', 30, 1, 0), item('dwfl', 1, 1, 1), item('barl')].map(t => one(t)[0]);
        expect(words.map(p => p?.label)).toEqual(['White gate', 'Black gate', 'Electric gate', 'Ramp', 'Paper bag', 'Seesaw block', 'Clog']);
        expect(words[2]?.context).toContain('Only yellow');
        expect(words[4]?.context).toBe('The weight of 30 Pikmin on top flattens it.');
        expect(one(item('dwfl', 200, 1, 0))[0]?.context).toContain('it needs stronger ones');
        /* the game keeps nothing of these: they have no tick to be wrong */
        expect(words.every(p => p?.collectedBy === undefined)).toBe(true);
    });

    it('PIKTWO-66: a clog on a cave’s mouth has no mark of its own, and the cave’s says so until he has been down; one beside it has', () => {
        const cave = item('cave', 'a', 'b', '{t_01}');
        const see = (x: number, mouth = cave) => pinsFor([{ thing: mouth, at: [100, 0, 100] }, { thing: item('barl'), at: [x, 0, 100] }]).map(p => [p.id, p.context?.includes('A clog under water lies on its mouth') ?? false]);
        expect(see(100)).toEqual([['emergence-cave-unknown', true], ['emergence-cave', false]]);
        expect(see(400)).toEqual([['emergence-cave-unknown', false], ['emergence-cave', false], ['clog_400_100', false]]);
        /* over a mouth that leads nowhere, which has no mark, the clog keeps its own */
        expect(see(100, item('cave', 'a', 'b', '{test}'))).toEqual([['clog_100_100', false]]);
    });

    it('PIKTWO-30: one the game keeps ticks by its area and where the game says it stands', () => {
        const [gate] = pinsFor([{ thing: item('gate', 1, 0), at: [10.7, 0, -5.5], off: [0.6, 0, 1.25], keeps: 3 }]);
        expect(gate?.collectedBy).toEqual({ flag: `done-${area.id}_10_-3` });
    });

    it('PIKTWO-20: two pins of one name stop the build', () => {
        expect(() => pinsFor([{ thing: pellet(3, 47), at: [0, 0, 0] }, { thing: pellet(3, 47), at: [9, 0, 0] }])).toThrow('two pins');
    });
});

describe('the ground', () => {
    it('PIKTWO-24: water is told from dry ground, steep sides and what he slides off are left out, and the very lowest ground is ground too', () => {
        const flat = (x: number, y: number, more: { up?: number; slip?: number } = {}) => ({ from: [x, 0], to: [x + 10, 10], y, ...more }) as const;
        const made = [flat(0, 0), flat(20, 0), flat(40, 8), flat(60, 30, { up: 0.2 }), flat(80, 30, { slip: 2 })];
        const spots = made.map(({ from: [x], y }): Vec => [x + 2, y, 5]);
        const ground = groundOf({ collision: readGrid(buildGrid(made), buildCodes(made)), waters: [{ min: { x: 15, y: -50, z: -5 }, max: { x: 55, y: 10, z: 20 } }], spots });
        expect(ground.dry.map(t => t[0].x)).toEqual([0, 0, 40, 40]);
        expect(ground.wet.map(t => t[0].x)).toEqual([20, 20]);
        expect(ground.floor).toBeLessThan(0);
    });

    it('PIKTWO-24: flat ground nobody gets to, a cliff’s top, is none of it, though it lies over a way', () => {
        const flat = (x: number, y: number) => ({ from: [x, 0], to: [x + 10, 10], y }) as const;
        /* two that hang together, one apart, and one high over the first */
        const made = [flat(0, 0), flat(10, 0), flat(40, 0), flat(0, 60)];
        const ground = groundOf({ collision: readGrid(buildGrid(made), buildCodes(made)), waters: [], spots: [[2, 5, 5]] });
        expect(ground.dry.map(t => [t[0].x, t[0].y])).toEqual([[0, 0], [0, 0], [10, 0], [10, 0]]);
    });
});

describe('the heights the outline is shaded by', () => {
    it('PIKTWO-62: of two pieces of ground side by side, the higher reads back higher, each where it lies', () => {
        const flat = (x: number, y: number) => ({ from: [x, 0], to: [x + 100, 100], y }) as const;
        const made = [flat(0, 10), flat(300, 70)];
        const spots: Vec[] = [[50, 10, 50], [350, 70, 50]];
        const canvas = canvasOf(pageOf(spots.map(([x, , z]) => [x, z])));
        const { heights } = outline(canvas, groundOf({ collision: readGrid(buildGrid(made), buildCodes(made)), waters: [], spots }));
        guardNotNull(heights, 'the outline has heights');
        const { triangles } = decodeHeights(heights.data);
        const corners = Array.from({ length: triangles.length / 3 }, (_, i) => [...triangles.slice(i * 3, i * 3 + 3)]);
        const heightsFrom = (from: number, to: number) => {
            const [a, b] = [from, to].map(x => canvas.affine.scale * x + canvas.affine.tx);
            return [...new Set(corners.filter(([x = 0]) => x >= (a ?? 0) - 1 && x <= (b ?? 0) + 1).map(([, , y]) => y))];
        };
        expect(heightsFrom(0, 100)).toEqual([10]);
        expect(heightsFrom(300, 400)).toEqual([70]);
    });

    it('PIKTWO-62: every area’s outline has them', () => {
        const made = AREAS.flatMap(a => pikmin2Extractor().buildAsset(`map.${a.id}`, [inputFile('mine.iso', pikmin2Disc())])).flatMap(o => (o.kind === 'floorplan' ? [o] : []));
        expect(made).toHaveLength(AREAS.length);
        expect(made.filter(o => !o.drawing.heights).map(o => o.id)).toEqual([]);
    });
});

describe('ground without an end', () => {
    it('PIKTWO-31: of a piece that runs on over the cliffs, only what lies about the ways is ground; open ground between two ways stays whole', () => {
        const flat = (from: number, to: number) => [{ from: [from, 0], to: [to, 200], y: 0 }] as const;
        const reach = (made: ReturnType<typeof flat>, spots: readonly Vec[]) => {
            const all = groundOf({ collision: readGrid(buildGrid(made), buildCodes(made)), waters: [], spots }).dry;
            const [xs, size] = [all.flatMap(t => t.map(p => p.x)), all.reduce((sum, [a, b, c]) => sum + Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / 2, 0)];
            return { from: Math.min(...xs), to: Math.max(...xs), size, pieces: all.length };
        };
        const cut = reach(flat(0, 4000), [[0, 0, 100]]);
        expect(cut.to).toBeGreaterThan(500);
        expect(cut.to).toBeLessThan(600);
        expect(cut.size).toBeGreaterThan(500 * 200);
        expect(reach(flat(0, 1000), [[0, 0, 100], [1000, 0, 100]])).toMatchObject({ from: 0, to: 1000, size: expect.closeTo(1000 * 200, 0) });
        expect(reach(flat(0, 400), [[0, 0, 100]]).pieces).toBe(2);
    });
});

/* ground of two textures: red in the first map; in the second blue and green side by side, showing where the corners are see-through */
const texture = (left: number, right: number) => ({ format: 5, width: 4, height: 4, data: Array.from({ length: 16 }, (_, i) => (i % 4 < 2 ? left : right)).flatMap(v => [v >> 8, v & 0xff]) });
const RED = 0xfc00;
const twoGrounds = (alpha: number): FakeModel => ({
    positions: square(0, 0, 100, 100, 0),
    colours: Array.from({ length: 4 }, () => [255, 255, 255, alpha] as const),
    uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
    uvs2: [[0, 0], [0, 3], [3, 3], [3, 0]],
    shapes: [{ material: 0, corners: [0, 2, 1, 0, 3, 2] }],
    materials: [{ name: 'ground', cull: 0, maps: [0, 1], texGens: [4, 5], stages: [{ texMap: 0, texCoord: 0, colorIn: [15, 15, 15, 8], alphaIn: [7, 7, 7, 6] }, { texMap: 1, texCoord: 1, colorIn: [8, 0, 11, 15], alphaIn: [7, 7, 7, 0] }] }],
    textures: [texture(RED, RED), texture(0x801f, 0x83e0)],
});

describe('ground of two textures', () => {
    it.each([['the first', 255, 1, ['248,0,0']], ['the second', 0, 3, ['0,0,248', '0,248,0']]] as const)('PIKTWO-25: is drawn as the one that covers most lies: %s', (_, alpha, across, colours) => {
        const to: Parameters<typeof drawModel>[0] = { triangles: [], textures: new Map<string, () => TimgTexture>() };
        drawModel(to, 'ground', drawnTwice(buildJ3d(twoGrounds(alpha))));
        expect(Math.max(...to.triangles.flatMap(t => t.v.map(c => c.u)))).toBe(across);
        const [made] = [...to.textures.values()].map(t => t());
        if (!made) throw new Error('no texture');
        const seen = new Set(Array.from({ length: made.image.width * made.image.height }, (_p, i) => [...made.image.pixels.subarray(i * 4, i * 4 + 3)].map(n => n & 0xf8).join()));
        expect([...seen].sort()).toEqual(colours);
    });
});

describe('Build', () => {
    const disc = inputFile('mine.iso', pikmin2Disc());

    it('PIKTWO-26: a map for each area from the player’s disc, and a word where there is none', () => {
        const x = pikmin2Extractor();
        expect(x.listAssets([disc]).assets.map(a => a.locations)).toEqual([...AREAS.map(a => [a.id, ...a.caves.map(c => c.id)]), undefined, undefined]);
        expect(x.listAssets([])).toMatchObject({ assets: [], notes: [expect.stringContaining('No Pikmin 2 disc')] });
        expect(() => x.buildAsset('map.moon', [disc])).toThrow('no part');
    });

    it('PIKTWO-26: every part names all the places it makes, so the one a player is in comes first, down a cave too', () => {
        const x = pikmin2Extractor();
        /* the pictures and the creatures' pages name none, and make none (pictures.test.ts) */
        const made = (id: string) => (id.startsWith('map.') ? x.buildAsset(id, [disc]) : []);
        const parts = x.listAssets([disc]).assets.map(({ id, locations = [] }) => ({ id, names: [...locations].sort(), makes: made(id).flatMap(o => (o.kind === 'location' ? [o.id] : [])).sort() }));
        expect(parts.flatMap(p => p.makes)).toHaveLength(AREAS.length + AREAS.flatMap(a => a.caves).length);
        for (const { id, names, makes } of parts) expect({ id, names }).toEqual({ id, names: makes });
    });

    it('PIKTWO-26: each map is a picture, a mesh and an outline in one frame, with the pins', () => {
        const made = pikmin2Extractor().buildAsset('map.valley-of-repose', [disc]);
        expect(made.every(isValidAssetOutput)).toBe(true);
        expect(made.map(o => (o.kind === 'image' ? `${o.kind} ${o.purpose}` : o.kind))).toEqual(['location', 'image atlas', 'mesh', 'image map', 'floorplan', 'location', 'location', 'location']);
        const [location] = made;
        if (location?.kind !== 'location') throw new Error('no location');
        expect(location.location.map?.layers[0]?.landmarks.filter(p => p.kind !== 'calibration').map(p => p.id)).toEqual(['ship', 'emergence-cave-unknown', 'emergence-cave', 'treasure-47-unknown', 'treasure-47']);
        expect(location.location.reachedWhen).toEqual({ flag: 'been-valley-of-repose' });
    });

    it('PIKTWO-46: a cave he has been down is a place he has reached, as an area is, and no other is', () => {
        const places = Object.fromEntries(AREAS.flatMap(a => pikmin2Extractor().buildAsset(`map.${a.id}`, [disc])).flatMap(o => (o.kind === 'location' ? [[o.id, o.location]] : [])));
        const raw = readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1({ areas: [{ open: true, visited: true, caves: [[0, 0], [2, 0], [0, 0]] }, {}, {}, {}] })));
        if (!raw) throw new Error('no read');
        expect(reachedAreas(places, pikmin2State(raw, 1), {})).toEqual(['valley-of-repose', 'subterranean-complex']);
        expect(places['subterranean-complex']?.name).toBe('Subterranean Complex');
        expect(Object.keys(places)).toHaveLength(AREAS.flatMap(a => [a, ...a.caves]).length);
    });

    it('PIKTWO-26: a disc without its levels fails loud', () => {
        const broken = inputFile('mine.iso', pikmin2Disc({ without: 'user/Kando/map/tutorial/arc.szs' }));
        expect(() => pikmin2Extractor().buildAsset('map.valley-of-repose', [broken])).toThrow();
    });
});
