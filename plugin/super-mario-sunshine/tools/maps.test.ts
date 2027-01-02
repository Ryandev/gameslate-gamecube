import { decodeHeights, guardNotNull, isValidAssetOutput, type AssetOutput, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { buildDisc, inputFile, writer } from '../../gamecube/fixtures/fake-disc.js';
import { buildJ3d } from '../../gamecube/fixtures/fake-j3d.js';
import { actor, fakeCol, fakeDol, fakeSceneList, flatModel, greyModel, square, squareTris, stageArchive, stageFiles } from '../fixtures/fake-stage.js';
import { flagSet, visitedFlag } from '../flags.js';
import { AREA, findPlace, SUNSHINE_US_BUILD, type Place } from '../stages.js';
import { sunshineExtractor } from './assets.js';
import { parseCol, type ColTriangle } from './col.js';
import { floorsOf } from './floors.js';
import { buildPlace, canvasOf, frameOf, holdingPins, onPageOnly, surfacesOf } from './maps.js';
import { outside, placedCollision, placedThings, stageScenery, type ModelTables } from './scenery.js';

const RED = [200, 0, 0, 255] as const;
const NO_TABLES: ModelTables = { objects: new Map(), parts: new Map() };
const placeAt = (stage: number, episode = 0): Place => {
    const place = findPlace(stage, episode);
    if (!place) throw new Error(`no stage ${stage}`);
    return place;
};
const sheet = (kind: number, y: number, [x0, z0, x1, z1] = [0, 0, 1000, 1000]): ColTriangle[] => parseCol(fakeCol(square(x0 ?? 0, z0 ?? 0, x1 ?? 0, z1 ?? 0, y), [{ kind, tris: squareTris(0) }]));
const count = (s: ReturnType<typeof surfacesOf>) => [s.ground.length, s.bed.length, s.water.length, s.harm.length];

describe('SUNSHINE-03: what is stood on, and what is water', () => {
    /* enough dry ground that none of these is a place under water all through */
    const land = sheet(0, 50, [5000, 0, 9000, 4000]);

    it.each([
        ['dry ground', sheet(0, 50), [4, 0, 0, 0]],
        ['a wall', parseCol(fakeCol([[0, 0, 0], [0, 100, 0], [100, 0, 0]], [{ kind: 0, tris: [[0, 1, 2]] }])), [2, 0, 0, 0]],
        ['the edge of the world', sheet(0x600, 50), [2, 0, 0, 0]],
        ['a way out, lit another way', sheet(0x202 | 0x4000, 50), [2, 0, 0, 0]],
        ['a pool', [...sheet(0, -200), ...sheet(0x100, 0)], [2, 2, 2, 0]],
        ['a puddle to wade in', [...sheet(0, -50), ...sheet(0x100, 0)], [4, 0, 2, 0]],
        ['a pool that hurts', [...sheet(0, -200), ...sheet(0x101, 0)], [2, 2, 0, 2]],
        ['ground under a fall that ends a life', [...sheet(0, -500), ...sheet(0x800, -300)], [2, 0, 0, 0]],
    ])('%s', (_, tris, counts) => {
        expect(count(surfacesOf([...land, ...tris], false))).toEqual(counts);
    });

    it('takes the sea, which nothing collides with, to lie at height 0 all round', () => {
        const s = surfacesOf([...land, ...sheet(0, -400), ...sheet(0, 0, [-3000, 0, -2000, 1000])], true);
        /* a flat sheet at the sea's own height is the sea */
        expect(count(s)).toEqual([2, 2, 2, 0]);
    });

    it('shows the bed of a place under water all through as its ground', () => {
        expect(count(surfacesOf([...sheet(0, -400), ...sheet(0x100, 0)], false))).toEqual([2, 0, 0, 0]);
    });
});

describe('the page', () => {
    const marks = (...at: [number, number, number][]) => placedThings(stageFiles({ things: at.map(a => actor('CoinRed', a, ['coin_red'])), col: new Uint8Array(), model: flatModel(0, 0, 1, 1, 0, [...RED]) }));
    const ground = surfacesOf(sheet(0, 5, [0, 0, 100000, 100000]), false);

    it('SUNSHINE-04: goes round what the place holds, not all the ground under it', () => {
        const page = frameOf(placeAt(2), marks([40000, 0, 40000], [50000, 0, 45000], [60000, 0, 60000]), ground);
        expect(page).toEqual({ xMin: 38900, xMax: 61100, zMin: 38900, zMax: 61100 });
    });

    it('SUNSHINE-04: reaches a coin a little off the ground, and shows a small place whole with a margin', () => {
        expect(frameOf(placeAt(2), marks([40000, 0, 40000], [50000, 0, 45000], [105000, 0, 60000]), ground).xMax).toBeGreaterThan(105000);
        expect(frameOf(placeAt(47), marks([40000, 0, 40000], [50000, 0, 45000], [60000, 0, 60000]), ground)).toEqual({ xMin: -4000, xMax: 104000, zMin: -4000, zMax: 104000 });
        expect(frameOf(placeAt(2), marks([40000, 0, 40000]), ground).xMax).toBe(104000);
    });

    it('SUNSHINE-13: fills its canvas edge to edge, whatever its shape', () => {
        const { affine, viewBox: [w, h] } = canvasOf({ xMin: -2000, xMax: 8000, zMin: 1000, zMax: 13000 });
        const at = (x: number, z: number) => [x * affine.scale + affine.tx, z * affine.scale + affine.ty].map(Math.round);
        expect([at(-2000, 1000), at(8000, 13000)]).toEqual([[0, 0], [w, h]]);
        expect(h / w).toBeCloseTo(1.2);
    });

    it('SUNSHINE-13: shows more of what is round a long strip or a tiny place, on both sides of it', () => {
        const strip = canvasOf({ xMin: 0, xMax: 1000, zMin: 0, zMax: 18000 });
        expect(strip.viewBox[1] / strip.viewBox[0]).toBeCloseTo(1.8);
        expect(strip.page).toEqual({ xMin: -4500, xMax: 5500, zMin: 0, zMax: 18000 });
        const tiny = canvasOf({ xMin: 0, xMax: 100, zMin: 0, zMax: 100 }).page;
        expect([tiny.xMax - tiny.xMin, tiny.zMax - tiny.zMin]).toEqual([3000, 3000]);
    });

    it('SUNSHINE-13: is let out for a pin past its edge, with room round it, and for no other', () => {
        const page = { xMin: 0, xMax: 1000, zMin: 0, zMax: 1000 };
        const pin = (x: number, z: number): MapLandmark => ({ id: 'p', label: 'p', kind: 'poi', world: [x, 0, z] });
        expect(holdingPins(page, [])).toEqual(page);
        expect(holdingPins(page, [pin(500, 500)])).toEqual(page);
        expect(holdingPins(page, [pin(500, 500), pin(1200, -300)])).toEqual({ xMin: 0, xMax: 1230, zMin: -330, zMax: 1000 });
    });

    it('cuts a triangle at its edges and keeps what is inside', () => {
        const page = { xMin: 0, xMax: 10, zMin: 0, zMax: 10 };
        const area = (ts: readonly (readonly { x: number; z: number }[])[]): number =>
            ts.reduce((n, [a, b, c]) => n + Math.abs(((b?.x ?? 0) - (a?.x ?? 0)) * ((c?.z ?? 0) - (a?.z ?? 0)) - ((c?.x ?? 0) - (a?.x ?? 0)) * ((b?.z ?? 0) - (a?.z ?? 0))) / 2, 0);
        const p = (x: number, z: number) => ({ x, y: x, z });
        expect(onPageOnly([p(1, 1), p(2, 1), p(1, 2)], page)).toHaveLength(1);
        expect(onPageOnly([p(20, 1), p(30, 1), p(20, 2)], page)).toEqual([]);
        const cut = onPageOnly([p(-100, -100), p(100, -100), p(0, 200)], page);
        expect(area(cut)).toBeCloseTo(100);
        /* the height goes with the cut */
        expect(cut.flat().every(v => Math.abs(v.y - v.x) < 1e-6)).toBe(true);
    });
});

describe('the scenery', () => {
    const files = stageFiles({
        things: [actor('MapObjBase', [500, 0, 0], ['crate'], { turn: [0, 90, 0] }), actor('MapObjBase', [0, 0, 0], ['coin']), actor('MapStaticObj', [0, 0, 700], ['river'])],
        col: new Uint8Array(),
        model: flatModel(0, 0, 100, 100, 0, [...RED]),
        more: {
            'mapobj/crate.bmd': buildJ3d(flatModel(0, 0, 10, 20, 30, [0, 200, 0, 255])),
            'mapobj/coin.bmd': buildJ3d(flatModel(0, 0, 10, 20, 30, [0, 0, 200, 255])),
            'mapobj/crate.col': fakeCol(square(0, 0, 10, 20, 30), [{ kind: 0, tris: squareTris(0) }]),
            'map/map/river.bmd': buildJ3d(flatModel(0, 0, 5, 5, 1, [0, 0, 100, 255])),
        },
    });
    const tables: ModelTables = { objects: new Map([['crate', { model: 'Crate.bmd', collision: 'crate.col' }], ['coin', { model: 'coin.bmd', collision: 'crate.col' }]]), parts: new Map([['river', 'map/map/river.bmd']]) };

    it('SUNSHINE-02: is the stage and each thing placed in it, turned where it stands, without what is picked up', () => {
        const { triangles } = stageScenery('s', files, tables);
        expect(triangles).toHaveLength(6);
        const crate = triangles.flatMap(t => t.v).filter(v => v.g === 200);
        /* a quarter turn takes its 20 deep to 20 along x, and its 10 wide to z */
        expect([Math.min(...crate.map(v => v.x)), Math.max(...crate.map(v => v.x))].map(Math.round)).toEqual([500, 520]);
        expect([Math.min(...crate.map(v => v.z)), Math.max(...crate.map(v => v.z))].map(Math.round)).toEqual([-10, 0]);
        expect(triangles.flatMap(t => t.v).some(v => v.b === 200)).toBe(false);
    });

    it('SUNSHINE-03: is stood on where a thing placed there has a shape', () => {
        const shape = placedCollision(placedThings(files), files, tables);
        expect(shape).toHaveLength(2);
        expect(Math.round(Math.max(...shape.map(t => t.a.x)))).toBeLessThanOrEqual(520);
        expect(placedCollision(placedThings(files), files, NO_TABLES)).toEqual([]);
    });

    it('SUNSHINE-57: lays a sculpture of sand flat, for it stands only once its bud is watered', () => {
        const highest = (type: string): number[] => {
            const stage = stageFiles({ things: [actor(type, [500, 7, 0], ['crate'])], col: new Uint8Array(), model: flatModel(0, 0, 100, 100, 0, [...RED]), more: Object.fromEntries(['mapobj/crate.bmd', 'mapobj/crate.col'].map(f => [f, files.get(f) ?? expect.fail(f)])) });
            const drawn = stageScenery('s', stage, tables).triangles.flatMap(t => t.v);
            return [Math.max(...drawn.map(v => v.y)), Math.max(...placedCollision(placedThings(stage), stage, tables).map(t => t.a.y))].map(Math.round);
        };
        expect(highest('MapObjBase')).toEqual([37, 37]);
        for (const type of ['SandBombBase', 'SandLeafBase', 'SandCastle']) expect(highest(type), type).toEqual([7, 7]);
    });

    it('SUNSHINE-58: dresses a crate in the looks the stage keeps for it, not in its own stand-in', () => {
        const crate = (more: Readonly<Record<string, Uint8Array>>): number | undefined => {
            const stage = stageFiles({ things: [actor('WoodBox', [500, 0, 0], ['box'])], col: new Uint8Array(), model: flatModel(0, 0, 100, 100, 0, [...RED]), more: { 'mapobj/kibako.bmd': buildJ3d(greyModel(255)), ...more } });
            const { triangles, textures } = stageScenery('s', stage, { objects: new Map([['box', { model: 'kibako.bmd', collision: undefined }]]), parts: new Map() });
            const key = triangles.find(t => t.texture?.includes('kibako'))?.texture ?? expect.fail('no crate');
            return textures.get(key)?.().image.pixels[0];
        };
        expect(crate({})).toBe(255);
        expect(crate({ 'mapobj/kibako.bmt': buildJ3d(greyModel(90)) })).toBe(90);
    });

    it('SUNSHINE-59: draws a sign in the colour the stage gives it, a star faintly and an M in full', () => {
        /* the register's colour on the picture's shape, as the signs' own models have it */
        const sign = buildJ3d({ ...greyModel(255), materials: [{ name: 'sign', cull: 0, maps: [0], texGens: [4], stages: [{ texMap: 0, texCoord: 0, colorIn: [15, 2, 10, 15], alphaIn: [7, 4, 1, 7] }] }] });
        const inks = (type: string, name: string): number[][] => {
            const placedSign = (x: number, colour: readonly number[]) => actor(type, [x, 0, 0], [name, 4, 0x42c80000, 0xbf800000, 120, ...colour]);
            const stage = stageFiles({ things: [placedSign(500, [198, 148, 118]), placedSign(900, [0, 0, 255])], col: new Uint8Array(), model: flatModel(0, 0, 100, 100, 0, [...RED]), more: { 'mapobj/sign.bmd': sign } });
            const { textures } = stageScenery('s', stage, { objects: new Map([[name, { model: 'sign.bmd', collision: undefined }]]), parts: new Map() });
            return [...textures].filter(([key]) => key.includes('sign.bmd')).map(([, texture]) => [...texture().image.pixels.slice(0, 4)]);
        };
        expect(inks('WaterHitPictureHideObj', 'star_sign')).toEqual([[198, 148, 118, 30], [0, 0, 255, 30]]);
        expect(inks('WaterHitPictureHideObj', 'KoopaJrSignM')).toEqual([[198, 148, 118, 255], [0, 0, 255, 255]]);
        expect(inks('HideObjPictureTwin', 'SignCross')).toEqual([[198, 148, 118, 255], [0, 0, 255, 255]]);
        /* any other object keeps its model's own */
        expect(inks('MapObjBase', 'star_sign')).toEqual([[0, 0, 0, 0]]);
    });

    it('SUNSHINE-60: draws a thing without its highlight, which taken for full light turns it white', () => {
        const shiny = (channel: number) => {
            const own = greyModel(90);
            const [grey] = own.materials;
            guardNotNull(grey, 'the grey model has a material');
            return buildJ3d({ ...own, materials: [{ ...grey, second: 'lit', stages: [...grey.stages, { channel, colorIn: [0, 15, 15, 10], alphaIn: [7, 7, 7, 0] }] }] });
        };
        const melon = (channel: number): number | undefined => {
            const stage = stageFiles({ things: [actor('ResetFruit', [500, 0, 0], ['melon'])], col: new Uint8Array(), model: flatModel(0, 0, 100, 100, 0, [...RED]), more: { 'mapobj/watermelon.bmd': shiny(channel) } });
            const { textures } = stageScenery('s', stage, { objects: new Map([['melon', { model: 'watermelon.bmd', collision: undefined }]]), parts: new Map() });
            return [...textures].find(([key]) => key.includes('melon'))?.[1]().image.pixels[0];
        };
        expect([melon(5), melon(4)]).toEqual([90, 255]);
    });

    it('SUNSHINE-61: gives the bird of sand the colour of the blocks it is covered in', () => {
        const stage = stageFiles({
            things: [actor('SandBird', [500, 0, 0], ['bird'])],
            col: new Uint8Array(),
            model: flatModel(0, 0, 100, 100, 0, [...RED]),
            more: { 'mapobj/sandbird.bmd': buildJ3d(flatModel(0, 0, 10, 10, 50, [255, 255, 255, 255])), 'mapobj/sandbirdblock.bmd': buildJ3d(greyModel(90)) },
        });
        const { triangles } = stageScenery('s', stage, { objects: new Map([['bird', { model: 'sandbird.bmd', collision: undefined }]]), parts: new Map() });
        expect(triangles.filter(t => t.v[0].y === 50).flatMap(t => t.v.map(v => [v.r, v.g, v.b]))).toEqual(Array.from({ length: 6 }, () => [90, 90, 90]));
    });

    it('SUNSHINE-02: leaves out the passages and the huts’ insides, unless a floor asks', () => {
        expect(['underpass', 'maniya', 'building'].map(outside)).toEqual([false, false, true]);
        expect(stageScenery('s', files, NO_TABLES, () => false).triangles).toEqual([]);
        expect(() => stageScenery('s', new Map([...files].filter(([k]) => k !== 'map/map/map.bmd')), NO_TABLES)).toThrow(/no map\/map\/map.bmd/);
    });
});

const mapsOf = (out: readonly AssetOutput[]): readonly MapLayer[] => out.flatMap(o => (o.kind === 'location' ? (o.location.map?.layers ?? []) : []));

describe('a place, built', () => {
    const things = [actor('CoinRed', [500, 3000, 500], ['coin_red']), actor('CoinRed', [600, 10, 600], ['coin_red'])];
    const stage = { things, col: fakeCol([...square(0, 0, 3000, 3000, 0), ...square(0, 0, 3000, 3000, 2990)], [{ kind: 0, tris: [...squareTris(0), ...squareTris(4)] }]), model: flatModel(0, 0, 3000, 3000, 0, [...RED]) };
    const build = (place: Place) => buildPlace({ place, drawn: stageFiles(stage), episodes: new Map([[0, placedThings(stageFiles(stage))]]), tables: NO_TABLES });

    it('SUNSHINE-03, SUNSHINE-08: has its picture, its outline and its pins, all of them behind its name', () => {
        const out = build(placeAt(2));
        expect(out.map(o => o.kind).sort()).toEqual(['floorplan', 'image', 'image', 'location', 'mesh']);
        const [layer, ...more] = mapsOf(out);
        expect(more).toEqual([]);
        const pins = layer?.landmarks.filter(l => l.kind !== 'calibration') ?? [];
        expect(pins.map(p => [p.label, p.area])).toEqual([['Red Coin', 'bianco-hills'], ['Red Coin', 'bianco-hills']]);
        const place = out.find(o => o.kind === 'location');
        expect(place?.kind === 'location' && place.location.reachedWhen).toEqual(flagSet(visitedFlag(AREA.bianco)));
        expect(out.filter(o => !isValidAssetOutput(o))).toEqual([]);
    });

    it('SUNSHINE-04: puts each pin of the hotel on the floor it is on', () => {
        const layers = mapsOf(build(placeAt(7)));
        const pinned = Object.fromEntries(layers.map(l => [l.id, l.landmarks.filter(p => p.kind !== 'calibration').length]));
        expect(pinned).toEqual({ 'hotel-delfino.attic': 1, 'hotel-delfino.3f': 0, 'hotel-delfino.2f': 0, 'hotel-delfino.1f': 1 });
        /* the save's flag is about the beach outside, not about this door */
        expect(build(placeAt(7)).find(o => o.kind === 'location')).not.toHaveProperty('location.reachedWhen');
    });

    it('SUNSHINE-04: draws the passages as an outline alone, of the ground under their own ceiling', () => {
        const under = { ...stage, col: fakeCol([...square(0, 0, 3000, 3000, 0), ...square(0, 0, 500, 500, -1500), ...square(2000, 2000, 3000, 3000, -1500), ...square(0, 0, 500, 500, -1000)], [{ kind: 0, tris: [...squareTris(0), ...squareTris(4), ...squareTris(8)] }, { kind: 0x106, tris: squareTris(12) }]) };
        const out = buildPlace({ place: placeAt(1), drawn: stageFiles(under), episodes: new Map([[0, placedThings(stageFiles(under))]]), tables: NO_TABLES });
        expect(out.flatMap(o => ('id' in o && o.id === 'delfino-plaza.underground' ? [o.kind] : []))).toEqual(['floorplan']);
        expect(out.filter(o => 'id' in o && o.id === 'delfino-plaza.ground').map(o => o.kind).sort()).toEqual(['floorplan', 'image', 'image', 'mesh']);
        const plan = out.find(o => o.kind === 'floorplan' && o.id === 'delfino-plaza.underground');
        /* the seabed off to the side is no passage: the drawing keeps to one corner */
        const drawn = JSON.stringify(plan).match(/M(\d+(?:\.\d+)?)[ ,]/g) ?? [];
        expect(drawn.length).toBeGreaterThan(0);
        expect(Math.max(...drawn.map(m => Number(m.slice(1, -1))))).toBeLessThan(500);
    });

    it('SUNSHINE-38: the outline’s heights read back, the higher ground higher', () => {
        const two = { ...stage, col: fakeCol([...square(0, 0, 1000, 1000, 10), ...square(2000, 0, 3000, 1000, 700)], [{ kind: 0, tris: [...squareTris(0), ...squareTris(4)] }]) };
        const plan = buildPlace({ place: placeAt(47), drawn: stageFiles(two), episodes: new Map([[0, placedThings(stageFiles(two))]]), tables: NO_TABLES }).find(o => o.kind === 'floorplan');
        const heights = plan?.kind === 'floorplan' ? plan.drawing.heights : undefined;
        guardNotNull(heights, 'the outline has heights');
        const { triangles } = decodeHeights(heights.data);
        const corners = Array.from({ length: triangles.length / 3 }, (_, i) => [triangles[i * 3] ?? 0, triangles[i * 3 + 2] ?? 0] as const).sort(([a], [b]) => a - b);
        expect([corners[0]?.[1], corners.at(-1)?.[1]].map(y => Math.round(y ?? 0))).toEqual([10, 700]);
    });

    it('SUNSHINE-04: floors meet and never overlap', () => {
        for (const place of [placeAt(1), placeAt(3), placeAt(7), placeAt(8)]) {
            const floors = floorsOf(place);
            expect(floors.length).toBeGreaterThan(1);
            expect([floors[0]?.to, floors.at(-1)?.from]).toEqual([Infinity, -Infinity]);
            for (const [i, f] of floors.slice(1).entries()) expect(f.to).toBe(floors[i]?.from);
        }
    });

    it('SUNSHINE-01, SUNSHINE-08: Build lists the places on the player’s disc, the hidden ones by number', () => {
        /* made-up names, by stage: the airstrip, the hills and the mountain */
        const stages = Array.from({ length: 53 }, (_, i): string[] => (i === 0 ? ['strip-a', 'strip-b'] : i === 2 ? Array.from({ length: 8 }, (__, e) => `hills-${e}`) : i === 52 ? ['top'] : ['none']));
        const disc = new Map([...stages.flat().filter(s => s !== 'none').map((s): [string, Uint8Array] => [`data/scene/${s}.szs`, stageArchive(stage)]), ['data/stageArc.bin', fakeSceneList(stages)]]);
        const image = buildDisc(SUNSHINE_US_BUILD, disc);
        const at = Math.ceil(image.length / 32) * 32;
        const whole = writer().raw(image).pad(at).raw(fakeDol([])).done();
        new DataView(whole.buffer).setUint32(0x420, at);
        const inputs = [inputFile('game.iso', whole)];
        const extractor = sunshineExtractor();
        expect(extractor.listAssets(inputs, 'folder').assets.map(a => a.label)).toEqual(['Pictures: coins, Shine Sprites, nozzles and Yoshi', 'How to beat each enemy', 'Pictures of the enemies', 'Pictures of the people', 'The blue coins by place', 'Map: Delfino Airstrip', 'Map: Bianco Hills', 'Map: stage 52']);
        expect(mapsOf(extractor.buildAsset('map.bianco-hills', inputs))).toHaveLength(1);
        expect(() => extractor.buildAsset('map.nowhere', inputs)).toThrow(/no part map.nowhere/);
        expect(extractor.listAssets([inputFile('other.iso', buildDisc('GMSP01.00', disc))], 'folder')).toMatchObject({ assets: [], notes: [expect.stringContaining('US version')] });
    });
});
