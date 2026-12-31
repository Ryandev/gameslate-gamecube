import { evaluate, isValidAssetOutput, LandmarkSchema, type GameState, type MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { inputFile } from '../../gamecube/fixtures/fake-disc.js';
import type { Rgba, TevSetup } from '../../gamecube/tev.js';
import { bakeTev, evaluateTev } from '../../gamecube/tev.js';
import { buildGen, buildMod, pikminDisc, type FakeGenerator } from '../fixtures/fake-files.js';
import { workFlag } from '../flags.js';
import { AREAS } from '../stages.js';
import { pikminExtractor } from './assets.js';
import { readGen } from './gen.js';
import { canvasOf, fromAbove, groundOf, onPageOnly, pageOf } from './maps.js';
import { readMod, SURFACE } from './mod.js';
import { areaPins, type PlacedOn } from './pins.js';
import { modScenery, straightMix } from './scenery.js';

const [area] = AREAS;
if (!area) throw new Error('no areas');
const LOADS = [{ id: 'xxxx', least: 1, most: 1 }, { id: 'uf03', least: 20, most: 35 }];
const things = (list: readonly FakeGenerator[]) => readGen(buildGen(list)).generators;
const pinsFor = (list: readonly FakeGenerator[], days?: PlacedOn['days']): MapLandmark[] => {
    const pins = areaPins(area, [{ things: things(list), days }], LOADS);
    for (const p of pins) LandmarkSchema.parse(p);
    return pins;
};
const state = (counters: Record<string, number>, flags: Record<string, boolean> = {}): GameState => ({ phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: area.id, position: null, objectives: {}, counters, flags });
const holds = (c: MapLandmark['hiddenWhen'], s: GameState): boolean => c !== undefined && evaluate(c, s) === 'met';

describe('pins', () => {
    it('PIKMIN-18: a ship part ticks once it is on the ship, and says how many carry it', () => {
        const [pin] = pinsFor([{ thing: { pellet: 'uf03' }, at: [1, 2, 3] }]);
        expect(pin).toMatchObject({ id: 'uf03', label: 'Guard Satellite', category: 'parts', world: [1, 2, 3], context: 'It takes 20 Pikmin to carry it; there is room for 35.' });
        expect(holds(pin?.collectedBy, state({}, { 'part-uf03': true }))).toBe(true);
        expect(holds(pin?.collectedBy, state({}, { 'part-uf02': true }))).toBe(false);
    });

    it('PIKMIN-19: a part a creature holds is marked where the creature is', () => {
        const pins = pinsFor([{ thing: { creature: 3, holds: 'un04' }, at: [1, 0, 1] }, { thing: { boss: 1, carries: 1 }, at: [2, 0, 2] }, { thing: { creature: 3, holds: 'none' }, at: [3, 0, 3] }]);
        expect(pins.map(p => [p.id, p.context])).toEqual([
            ['un04', 'A creature here holds it: beat it first. The ship can fly home without it.'],
            ['uf03', 'A creature here holds it: beat it first. It takes 20 Pikmin to carry it; there is room for 35.'],
        ]);
    });

    it('PIKMIN-20: an Onion waits in one spot until it is found, and lands in its own after', () => {
        const pins = pinsFor([{ name: 'next', thing: { item: 'goal', colour: 0 }, at: [1, 0, 1] }, { thing: { item: 'goal', colour: 0 }, at: [2, 0, 2] }]);
        const shown = (s: GameState) => pins.filter(p => !holds(p.hiddenWhen, s)).map(p => p.id);
        expect(shown(state({}, { 'onion-blue': false }))).toEqual(['blue-onion-waiting']);
        expect(shown(state({}, { 'onion-blue': true }))).toEqual(['blue-onion']);
        expect(shown(state({}, { 'onion-red': true, 'onion-blue': false }))).toEqual(['blue-onion-waiting']);
    });

    it('PIKMIN-29: parts, the ship, bomb rocks and each Onion have a colour of their own', () => {
        const pins = pinsFor([{ thing: { pellet: 'uf03' }, at: [1, 0, 1] }, { thing: { item: 'ufo' }, at: [2, 0, 2] }, { thing: { item: 'bomb' }, at: [3, 0, 3] }, ...[0, 1, 2].map((colour): FakeGenerator => ({ thing: { item: 'goal', colour }, at: [4, 0, colour] }))]);
        const tints = pins.map(p => p.tint);
        expect(tints).not.toContain(undefined);
        expect(new Set(tints).size).toBe(6);
    });

    it('PIKMIN-21: walls say what breaks them; bridges, ramps and boxes what they take; each ticks by its spot', () => {
        const pins = pinsFor([
            { thing: { item: 'sluice bomb' }, at: [-5.5, 0, 6] },
            { thing: { work: 'bridge', shape: 'slope up 4' }, at: [7, 0, 8] },
            { thing: { work: 'move stone', shape: '', to: [90.5, 0, -91.5], pushers: 25 }, at: [9, 0, 9] },
        ]);
        expect(pins.map(p => p.label)).toEqual(['Stone wall', 'Ramp up', 'Box to push']);
        expect(pins[0]?.context).toContain('Only bomb rocks');
        expect(pins[2]?.context).toContain('25 Pikmin');
        expect(pins.map(p => p.collectedBy)).toEqual([[-5.5, 6], [7, 8], [90.5, -91.5]].map(([x = 0, z = 0]) => ({ flag: workFlag(0, x, z) })));
    });

    it('PIKMIN-22: what is there on some days only shows on those days', () => {
        /* the file counts the first day as 0, the player as 1 */
        const [pin] = pinsFor([{ thing: { item: 'bomb' }, at: [1, 0, 1] }], [1, 3]);
        expect([1, 2, 3, 4, 5].filter(day => !holds(pin?.hiddenWhen, state({ day })))).toEqual([2, 3, 4]);
        expect(holds(pin?.hiddenWhen, state({}))).toBe(false);
    });

    it('things on one spot have ids of their own, and what no pin is for has none', () => {
        const one: FakeGenerator = { thing: { item: 'bomb' }, at: [1, 0, 1] };
        expect(new Set(pinsFor([one, one]).map(p => p.id)).size).toBe(2);
        expect(pinsFor([{ thing: { item: 'gate' }, at: [0, 0, 0] }, { thing: { unknown: 'zzzz' }, at: [0, 0, 0] }])).toEqual([]);
    });
});

describe('the ground', () => {
    const at = (y: number, more: { surface?: number; steep?: boolean } = {}) => ({ from: [0, 0], to: [10, 10], y, ...more }) as const;

    it('PIKMIN-23: water is told from land, and walls and pits are neither', () => {
        const { collision } = readMod(buildMod({ squares: [at(0), at(1, { surface: SURFACE.WATER }), at(2, { surface: SURFACE.HOLE }), at(3, { steep: true })] }));
        const { dry, wet } = groundOf(collision);
        expect([dry, wet].map(l => l.map(t => t[0].y))).toEqual([[0, 0], [1, 1]]);
    });

    it('PIKMIN-23: what lies far under the ground is no part of the area', () => {
        const model = readMod(buildMod({ squares: [at(-3000), ...Array.from({ length: 150 }, (_, i) => at(i))] }));
        const ground = groundOf(model.collision);
        expect(Math.min(...ground.dry.map(t => t[0].y))).toBe(0);
        const { triangles } = fromAbove(modScenery('x', model), ground);
        expect(triangles[0]?.v[0].y).toBe(149);
        expect(triangles.at(-1)?.v[0].y).toBe(0);
    });

    it('a page takes in every spot with room round it, and is never a strip', () => {
        const page = pageOf([[0, 0], [100, 1000]]);
        expect(page).toEqual({ xMin: -60, xMax: 160, zMin: -60, zMax: 1060 });
        const { viewBox, affine } = canvasOf(page);
        expect(viewBox).toEqual([1000, 1800]);
        expect(affine.scale * 50 + affine.tx).toBeCloseTo(500, 0);
    });

    it('a triangle over the page’s edge is cut at it', () => {
        const page = { xMin: 0, xMax: 10, zMin: 0, zMax: 10 };
        const corners = onPageOnly([{ x: -10, y: 0, z: 5 }, { x: 10, y: 20, z: 5 }, { x: 10, y: 20, z: 9 }], page).flat();
        expect(Math.min(...corners.map(c => c.x))).toBe(0);
        expect(corners.filter(c => c.x === 0).every(c => c.y === 10)).toBe(true);
        expect(onPageOnly([{ x: -3, y: 0, z: 0 }, { x: -2, y: 0, z: 0 }, { x: -2, y: 0, z: 5 }], page)).toEqual([]);
    });
});

describe('colours', () => {
    const [ZERO, TEXC, C0] = [15, 8, 2];
    const mix = (a: number, b: number, c: number, d: number): TevSetup => ({
        stages: [{ texMap: 0, texCoord: 0, colorIn: [a, b, c, d], colorOp: 0, colorBias: 0, colorScale: 0, colorReg: 0, alphaIn: [7, 7, 7, 4], alphaOp: 0, alphaBias: 0, alphaScale: 0, alphaReg: 0, kColorSel: 0, kAlphaSel: 0 }],
        registers: [[200, 100, 50, 255], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
        konst: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    });

    it('PIKMIN-24: a mix that runs straight is said by its ends, as the full sum has it', () => {
        const tev = mix(ZERO, C0, TEXC, ZERO);
        const curve = straightMix(tev, [undefined]);
        const texel: Rgba = [90, 180, 45, 255];
        const full = evaluateTev(tev, () => texel, [255, 255, 255, 255]);
        curve?.[0].forEach((from, k) => expect(Math.abs(from + (((curve[1][k] ?? 0) - from) * (texel[k] ?? 0)) / 255 - (full[k] ?? 0))).toBeLessThanOrEqual(1.5));
        expect(curve).toBeDefined();
        expect(bakeTev(tev, { width: 1, height: 1, pixels: Uint8Array.from(texel) }, [undefined]).pixels.length).toBe(4);
    });

    it('PIKMIN-24: one that bends (a texture times itself) is mixed in full', () => {
        expect(straightMix(mix(ZERO, TEXC, TEXC, ZERO), [undefined])).toBeUndefined();
    });

    it('PIKMIN-24: a register over 255 counts by its low eight bits, as on the chip', () => {
        const model = readMod(buildMod({ mixes: 'register', register: [345, 345, 345] }));
        const { textures } = modScenery('x', model);
        const pixels = [...textures.values()][0]?.().image.pixels ?? [];
        expect([...pixels].slice(0, 3)).toEqual([89, 89, 89]);
    });

    it('PIKMIN-24: what only adds light or shadow is left out', () => {
        expect(modScenery('x', readMod(buildMod({ flags: 1 | 0x8000 }))).triangles).toEqual([]);
        expect(modScenery('x', readMod(buildMod())).triangles).toHaveLength(2);
    });
});

describe('Build', () => {
    const disc = inputFile('mine.iso', pikminDisc());

    it('PIKMIN-25: a map for each area from the player’s disc, and a word where there is none', () => {
        const x = pikminExtractor();
        const list = x.listAssets([disc]);
        expect(list.assets.map(a => a.locations)).toEqual(AREAS.map(a => [a.id]));
        expect(x.listAssets([])).toMatchObject({ assets: [], notes: [expect.stringContaining('No Pikmin disc')] });
    });

    it('PIKMIN-25: each map is a picture, a mesh and an outline in one frame, with the pins', () => {
        const made = pikminExtractor().buildAsset('map.impact-site', [disc]);
        expect(made.every(isValidAssetOutput)).toBe(true);
        expect(made.map(o => (o.kind === 'image' ? `${o.kind} ${o.purpose}` : o.kind))).toEqual(['location', 'image atlas', 'mesh', 'image map', 'floorplan']);
        const [location] = made;
        if (location?.kind !== 'location') throw new Error('no location');
        const pins = location.location.map?.layers[0]?.landmarks.filter(p => p.kind !== 'calibration');
        expect(pins?.map(p => p.id)).toEqual(['ship', 'red-onion', 'ust5', 'bombs_20_20']);
        expect(pins?.[2]?.context).toBe('It takes 5 Pikmin to carry it; there is room for 10.');
    });

    it('PIKMIN-25: a disc without its levels fails loud', () => {
        const broken = inputFile('mine.iso', pikminDisc(['dataDir/courses/practice/practice.mod']));
        expect(() => pikminExtractor().buildAsset('map.impact-site', [broken])).toThrow();
    });
});
