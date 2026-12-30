import fs from 'node:fs';
import { catalogueRowPins, goalPinVisible, isValidAssetOutput, MIN_ICON_CONTRAST, rowPinProblems, slotIconContrast, yaz0Decode, type InputFile, type MapLayer } from '@mabelguide/sdk';
import { twwPack } from '../pack.js';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { openGcDisc, readBuildId } from '../../gamecube/disc.js';
import { mapRoomId, placeId, stagesSharingPlace, TWW_SEA_LOADING, TWW_SEA_STAGE } from '../places.js';
import { TWW_SEA_ROOMS, TWW_STAGES } from '../stages.js';
import { TWW_BORROWED_ICONS, TWW_ICON_TEXTURES, TWW_LOGO_ICON } from '../icons.js';
import { figurinesAssetId, ICONS_ASSET, REF_PICTURE_ASSETS, TWW_DISC_BUILD, twwExtractor } from './assets.js';
import { tokenSpecs, TWW_TOKEN_FIGURINES } from './token-models.js';
import { parseActors } from './actors.js';
import { actorPins } from './pins.js';
import { TWW_COLLECTIBLE_PROCS } from '../actors.js';
import { TWW_ITEM_NONE } from '../items.js';
import { salvageCollectedBy } from '../save-flags.js';
import { readBmg } from '../../gamecube/bmg.js';
import { readArchive } from '../../gamecube/rarc.js';
import { figurineId, TWW_FIGURINE_COUNT, TWW_FIGURINES, TWW_GALLERY_HALLS } from '../figurines.js';
import { TWW_FIGURINES_NOT_DRAWN } from '../figurine-models.js';
import { SEA_LAYER_NAME, SECTOR_SPAN } from './maps.js';
import { GREAT_FAIRY_EVENTS, TWW_GREAT_FAIRIES } from '../great-fairies.js';
import { HEART_PIECE_SLOTS, heartPieceChecklist } from '../heart-pieces.js';
import { SHARDS, shardSector } from '../guide/triforce.js';
import type { MapLandmark } from '@mabelguide/sdk';
import { TRIFORCE_CHART_COUNT } from '../chart-bits.js';
import { chartCollectNo, TREASURE_CMAP_OFFSET } from '../charts.js';
import { CHARTS, squareRoom } from '../guide/charts.js';
import { TINGLE_STATUES } from '../guide/tingle-statues.js';
import { getTingleStatueTable, TINGLE_STATUE_CHEST } from '../tingle-statues.js';
import { APPROXIMATE, TINGLE_STATUE_WAY_IN } from './sea-pins.js';
import { walkthrough } from '../guide/walkthrough.js';
import { SIDE_SPOTS } from '../guide/side-spots.js';
import { getStepSpot, STEP_SPOTS, UNMARKED_STEPS, wayPinId } from '../guide/step-spots.js';

/*
 * The extractor on the player's own disc image (TWW_DISC, the US disc's first revision): skipped
 * unless it's set, as the disc never leaves the PC it's on. It checks what the hand-made tests
 * can't: that the real stage archives parse, that the seabed rule leaves islands, and that every
 * exit the game's own rooms list resolves to a place. It asserts shapes, never the disc's numbers
 * (data-licensing.md: traced data stays local).
 */

const discPath = findLocalEnv('TWW_DISC');
/* each map is built in this test, as the cog's job builds them one by one: room for a loaded PC */
const WHOLE_DISC_TIMEOUT_MS = 300_000;
/* a token's floor: a fiftieth of its square covered, and half what's covered brighter than DARK */
const MIN_TOKEN_COVER = 0.02;
const MIN_REF_COVER = 0.15;
const MIN_LIT_SHARE = 0.5;
/* figurines dark in the game itself, held to a lower floor: a texture read as nothing still
 * leaves next to none of them lit */
const DARK_FIGURINES: ReadonlyMap<number, string> = new Map([
    [0x6c, 'the Floor Master: mostly its black hole'],
    [0x85, "Ganondorf: his dark robes"],
    [0x6a, 'the Morth: a black ball, but for its eye and its spikes'],
]);
const MIN_DARK_LIT_SHARE = 0.25;
const DARK = 32;
/* the least distance two doorways of one exit stand apart: wider than any one doorway */
const DOORWAYS_APART = 500;
/* the pins placed where their way in starts, not at the place itself (tools/sea-pins.ts, TWW-46):
 * Outset's fairy at the Fairy Woods' doorway, the Tower of the Gods' statue at the tower's actor */
const TWW_SEA_PINS_APPROXIMATE = ['great_fairy_fairy-outset-island', 'tingle_statue_3'];

function openInput(file: string): InputFile {
    const fd = fs.openSync(file, 'r');
    return {
        name: 'ww.iso',
        size: fs.fstatSync(fd).size,
        read(offset, length) {
            const out = new Uint8Array(length);
            fs.readSync(fd, out, 0, length, offset);
            return out;
        },
    };
}

const YAZ0 = 'Yaz0';
const unpacked = (b: Uint8Array): Uint8Array => (Buffer.from(b.subarray(0, 4)).toString('latin1') === YAZ0 ? yaz0Decode(b) : b);

/** An actor's own code module, unpacked, from the disc's loose files or its RELS.arc. */
function moduleOf(gc: ReturnType<typeof openGcDisc>, name: string): Buffer {
    for (const path of gc.files.keys()) {
        if (path.endsWith(`/${name}.rel`)) return Buffer.from(unpacked(gc.read(path)));
        if (!/rels\.arc$/i.test(path)) continue;
        for (const [file, bytes] of readArchive(gc.read(path))) if (file.endsWith(`${name}.rel`)) return Buffer.from(unpacked(bytes));
    }
    throw new Error(`no module ${name} on the disc`);
}

/** Where a module's jump tables point in its own code, in the tables' order: its relocations of
 * whole addresses (R_PPC_ADDR32) in itself, to its text. File offsets. (OSRel.h's layout.) */
function jumpTableTargets(rel: Buffer): number[] {
    const [IMPORT_BYTES, RELOC_BYTES, SECTION_BYTES] = [8, 8, 8];
    const [R_PPC_ADDR32, R_DOLPHIN_SECTION, R_DOLPHIN_END] = [1, 202, 203];
    const TEXT = 1;
    const textAt = (rel.readUInt32BE(rel.readUInt32BE(0x10) + TEXT * SECTION_BYTES) & ~1) >>> 0;
    const found: { readonly section: number; readonly at: number; readonly target: number }[] = [];
    const imports = rel.readUInt32BE(0x28);
    for (let i = imports; i < imports + rel.readUInt32BE(0x2c); i += IMPORT_BYTES) {
        if (rel.readUInt32BE(i) !== rel.readUInt32BE(0)) continue;
        let [section, at] = [0, 0];
        for (let r = rel.readUInt32BE(i + 4); rel.readUInt8(r + 2) !== R_DOLPHIN_END; r += RELOC_BYTES) {
            const type = rel.readUInt8(r + 2);
            at += rel.readUInt16BE(r);
            if (type === R_DOLPHIN_SECTION) [section, at] = [rel.readUInt8(r + 3), 0];
            else if (type === R_PPC_ADDR32 && section !== TEXT && rel.readUInt8(r + 3) === TEXT) found.push({ section, at, target: textAt + rel.readUInt32BE(r + 4) });
        }
    }
    return found.sort((a, b) => a.section - b.section || a.at - b.at).map(f => f.target);
}

const layerPinsById = (layers: readonly MapLayer[]) => new Map(layers.flatMap(l => l.landmarks).map(p => [p.id, p]));
const layersOf = (outputs: ReturnType<ReturnType<typeof twwExtractor>['buildAsset']>): MapLayer[] =>
    outputs.flatMap(o => (o.kind === 'location' ? (o.location.map?.layers ?? []) : []));

/* the world span a layer's affine frames across the canvas's 790 units of height or 840 of width */
const framedSpan = (layer: MapLayer | undefined): number => 840 / (layer?.affine[0] ?? Infinity);

/* the mean WCAG luminance of every opaque pixel in the pictures (as mabelguide-n64's Doom 64 measures its own) */
function meanLuminance(icons: ReadonlyArray<{ pixels: Uint8Array }>): number {
    const lin = (v: number) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    let sum = 0;
    let count = 0;
    for (const { pixels: px } of icons) {
        for (let i = 0; i + 3 < px.length; i += 4) {
            if ((px[i + 3] ?? 0) < 128) continue;
            sum += 0.2126 * lin(px[i] ?? 0) + 0.7152 * lin(px[i + 1] ?? 0) + 0.0722 * lin(px[i + 2] ?? 0);
            count += 1;
        }
    }
    return sum / count;
}

/* the icons' mean luminance over their opaque pixels: the test below printed it from the US disc
 * (2026-12-16, TWW_DISC set, `yarn vitest run plugin/wind-waker/tools/disc.test.ts`), after the
 * charts', Tingle Statues' and bags' pictures joined (0.36 before) */
const TWW_ICON_LUMINANCE = 0.3616;

it('TWW-24: the icons stand at 3:1 or better off their slots', () =>
    expect(slotIconContrast(twwPack.theme ?? {}, TWW_ICON_LUMINANCE)).toBeGreaterThanOrEqual(MIN_ICON_CONTRAST));

describe.runIf(discPath)('on the player’s disc image', () => {
    /* opened by the first test: the describe's body runs even when it's skipped */
    let opened: InputFile | undefined;
    const disc = (): InputFile => (opened ??= openInput(discPath ?? ''));
    const extractor = twwExtractor();

    it('is the build the pack reads', () => {
        expect(readBuildId(disc())).toBe(TWW_DISC_BUILD);
    });

    /* The two Darknuts (0x76, 0x77) and the two Wizzrobes (0x7B, 0x7C) carry the same title, so
     * their order rests on the decomp's snap names (TN_NO_SHIELD, TN_SHIELD), not on this test. */
    /* d_a_obj_figure.cpp's getMsg: figurine n's message is 0x37DD + n; its first line names it. The
     * names compared stay in this test's memory: the game's text is never written out. */
    const FIGURINE_MESSAGE = 0x37dd;
    /* daObjFigure_c::getPrmFigureNo: the actor's parameter's low byte */
    const FIGURE_NO_MASK = 0xff;

    it('TWW-33: names each figurine as the game titles it', () => {
        const gc = openGcDisc(disc());
        const bmg = readArchive(gc.read('res/Msg/bmgres.arc')).get('zel_00.bmg');
        if (!bmg) throw new Error('no zel_00.bmg in bmgres.arc');
        const messages = readBmg(bmg);
        const titleOf = (no: number): string => {
            const title = messages.get(FIGURINE_MESSAGE + no)?.[0];
            if (title === undefined) throw new Error(`no message for figurine ${no}`);
            return title;
        };
        const misnamed = TWW_FIGURINES.filter(f => !titleOf(f.no).includes(f.gameName ?? f.name));
        expect(misnamed.map(f => f.no)).toEqual([]);
    });

    it("TWW-33: puts each figurine in the hall whose stands hold it, every figurine on one stand", () => {
        const gc = openGcDisc(disc());
        const standing = new Map<number, string>();
        for (const { stage } of TWW_GALLERY_HALLS) {
            const room = readArchive(gc.read(`res/Stage/${stage}/Room0.arc`)).get('dzr/room.dzr');
            if (!room) throw new Error(`no room.dzr in ${stage}`);
            /* a stand may sit in several of the room's layers: count each figurine once a hall */
            const here = new Set(parseActors(room).filter(e => e.name === 'Figure').map(a => a.params & FIGURE_NO_MASK));
            for (const no of here) {
                expect(standing.get(no), `figurine ${no} in two halls`).toBeUndefined();
                standing.set(no, stage);
            }
        }
        expect(standing.size).toBe(TWW_FIGURINE_COUNT);
        for (const f of TWW_FIGURINES) expect(standing.get(f.no), `figurine ${f.no}`).toBe(f.hall);
    });

    /* the whole sea's asset, built once: every sector's map is in it */
    let seaOutputs: ReturnType<typeof extractor.buildAsset> | undefined;
    const sea = () => (seaOutputs ??= extractor.buildAsset(`map.${TWW_SEA_LOADING.id}`, [disc()]));
    const locationLayers = (id: string): MapLayer[] => {
        const o = sea().find(x => x.kind === 'location' && x.id === id);
        if (o?.kind !== 'location') throw new Error(`the sea's asset has no place ${id}`);
        return o.location.map?.layers ?? [];
    };

    it("TWW-70: puts every step's pin on its place's map, once, and marks each on the whole sea", () => {
        const missing: string[] = [];
        const onTheSea = locationLayers(TWW_SEA_LOADING.id).flatMap(l => l.landmarks);
        const built = new Map<string, MapLayer[]>();
        const isSector = new Set(TWW_SEA_ROOMS.map(placeId));
        for (const { id, pinId, locationId = '' } of walkthrough.chapters.flatMap(c => c.steps)) {
            if (UNMARKED_STEPS.has(id)) continue;
            const layers = built.get(locationId) ?? (isSector.has(locationId) || locationId === TWW_SEA_LOADING.id ? locationLayers(locationId) : layersOf(extractor.buildAsset(`map.${locationId}`, [disc()])));
            built.set(locationId, layers);
            const here = layers.filter(l => l.landmarks.some(p => p.id === pinId));
            if (here.length !== 1) missing.push(`${id}: on ${here.length} layers of ${locationId}`);
            if (!onTheSea.some(p => p.goal?.pinId === pinId)) missing.push(`${id}: not on the whole sea`);
            /* a boss's door, in the place before its room */
            const way = getStepSpot(id).way;
            if (!way) continue;
            const before = placeId(way.place);
            const doorLayers = built.get(before) ?? (isSector.has(before) ? locationLayers(before) : layersOf(extractor.buildAsset(`map.${before}`, [disc()])));
            built.set(before, doorLayers);
            const doors = doorLayers.filter(l => l.landmarks.some(p => p.id === wayPinId(id)));
            if (doors.length !== 1) missing.push(`${id}: its door on ${doors.length} layers of ${before}`);
        }
        expect(missing).toEqual([]);
    }, WHOLE_DISC_TIMEOUT_MS);

    it('TWW-85: marks the castle at its front door on the way in and out, and the last tower past the back one', () => {
        const pinsOn = (id: string) => layerPinsById([...layersOf(extractor.buildAsset(`map.${id}`, [disc()]))]);
        const [outside, inside] = [pinsOn('hyrule-castle'), pinsOn('hyrule-castle-interior')];
        const [light, front, tower] = ['next_castle_way_out', 'next_sword_chamber_way', 'next_return_to_hyrule'].map(id => outside.get(id)?.world ?? [NaN, NaN, NaN]);
        const doorsIn = [...outside].filter(([id]) => id.startsWith('exit_')).map(([, p]) => p.world);
        const from = (a: readonly number[] = [], b: readonly number[] = []) => Math.hypot((a[0] ?? NaN) - (b[0] ?? NaN), (a[2] ?? NaN) - (b[2] ?? NaN));
        /* the front door is the one nearest the light, the tower's the furthest from it */
        expect(from(light, front)).toBeCloseTo(Math.min(...doorsIn.map(d => from(light, d))), 0);
        expect(from(light, tower)).toBeCloseTo(Math.max(...doorsIn.map(d => from(light, d))), 0);
        /* inside, the front door is the higher of the two out */
        const out = [...inside].filter(([, p]) => p.kind === 'exit' && p.label.endsWith('Hyrule Castle')).map(([, p]) => p.world[1]);
        expect(out).toHaveLength(2);
        for (const id of ['next_castle_way_out_way', 'next_castle_left_again_way']) expect(inside.get(id)?.world[1], id).toBeCloseTo(Math.max(...out), 0);
        /* and the barrier's side is the lower */
        expect(inside.get('next_return_to_hyrule_way')?.world[1]).toBeCloseTo(Math.min(...out), 0);
    }, WHOLE_DISC_TIMEOUT_MS);

    it("TWW-71: puts every pin a quest goes to on its place's map, drawn whatever Next is", () => {
        const isSector = new Set(TWW_SEA_ROOMS.map(placeId));
        const rows = catalogueRowPins(twwPack.catalogue);
        const places = [...new Set(rows.flatMap(r => r.pins.map(p => p.locationId)))].map(locationId => {
            const layers = isSector.has(locationId) || locationId === TWW_SEA_LOADING.id ? locationLayers(locationId) : layersOf(extractor.buildAsset(`map.${locationId}`, [disc()]));
            return { locationId, pinIds: layers.flatMap(l => l.landmarks.filter(p => goalPinVisible(p, null)).map(p => p.id)) };
        });
        expect(rowPinProblems(rows, places)).toEqual([]);
    }, WHOLE_DISC_TIMEOUT_MS);

    it("TWW-70, TWW-81: finds each step's and side quest's own spot, not its island's middle, wherever step-spots.ts names one", () => {
        const placed = layerPinsById(TWW_SEA_ROOMS.flatMap(name => locationLayers(placeId(name))));
        const middles: string[] = [];
        const named = [...[...STEP_SPOTS].map(([id, spot]) => [`next_${id}`, spot] as const), ...[...SIDE_SPOTS].map(([id, { spot }]) => [`spot_${id}`, spot] as const)];
        for (const [id, spot] of named) {
            if (spot.place !== spot.island || spot.find.length < 2) continue;
            const pin = placed.get(id);
            const name = locationLayers(placeId(spot.place)).flatMap(l => l.placeNames ?? []).find(n => n.label === spot.island);
            if (pin && name && pin.world.every((v, i) => v === name.world[i])) middles.push(id);
        }
        expect(middles).toEqual([]);
    }, WHOLE_DISC_TIMEOUT_MS);

    /* Windfall loads layers 2 and 3 only from Greatfish Isle's visit to the third pearl (d_com_inf_game.cpp, getLayerNo), and the
     * scene of the password is event tag 9's, which waits for the same visit (d_a_tag_event.cpp) */
    it('TWW-82: the pirates are at Windfall, and tell their password, only once Link has been to Greatfish Isle', () => {
        const gc = openGcDisc(disc());
        const placedIn = (stage: string, room: number) => [...readArchive(gc.read(`res/Stage/${stage}/Room${room}.arc`))].flatMap(([file, bytes]) => (file.endsWith('.dzr') ? parseActors(bytes) : []));
        const ships = placedIn('sea', TWW_SEA_ROOMS.indexOf('Windfall Island') + 1).filter(a => a.name === 'Pirates');
        expect(ships.map(a => a.layer).sort()).toEqual(['2', '3']);
        const PASSWORD_TAG = 9;
        expect(placedIn('Obombh', 0).filter(a => a.name === 'TagEv').map(a => a.params & 0xff)).toEqual([PASSWORD_TAG]);
    });

    it("draws Outset's and Windfall's islands, each well inside its sector, with their exits named", () => {
        expect(sea().every(isValidAssetOutput)).toBe(true);
        for (const id of ['outset-island', 'windfall-island']) {
            const [whole, island] = locationLayers(id);
            expect(island?.id).toBe(id);
            expect(whole?.id).toBe(`${id}.sea`);
            expect(island?.rooms).toEqual([TWW_SEA_ROOMS.indexOf(id === 'outset-island' ? 'Outset Island' : 'Windfall Island') + 1]);
            /* the sea's own plane spans the whole sector; without it the island is far smaller */
            expect(framedSpan(island)).toBeLessThan(SECTOR_SPAN / 2);
            expect(island?.landmarks.filter(l => l.kind === 'exit').length).toBeGreaterThan(0);
        }
    });

    it('TWW-44: opens every sector on the whole sea, one drawing, with its island second', () => {
        TWW_SEA_ROOMS.forEach((name, i) => {
            const [whole, island] = locationLayers(placeId(name));
            expect(whole, name).toMatchObject({ id: `${placeId(name)}.sea`, name: SEA_LAYER_NAME, rooms: [i + 1], priority: 1, svg: `maps/${TWW_SEA_LOADING.id}.svg` });
            if (island) expect(island, name).toMatchObject({ id: placeId(name), rooms: [i + 1], priority: 2 });
        });
    });

    it("TWW-44, TWW-46: pins on the whole sea every chart's spots, each Great Fairy, the Tingle Statues, submarines, Lookout Platforms and Big Octos", () => {
        const [whole] = locationLayers(TWW_SEA_LOADING.id);
        const pins = whole?.landmarks ?? [];
        const of = (category: string) => pins.filter(p => p.category === category);
        const chartsWithSpots = (category: string, kind: string) =>
            new Set(of(category).map(p => Number(new RegExp(`^${kind} Chart (\\d+)'s `).exec(p.label)?.[1])));
        expect([...chartsWithSpots('triforce-charts', 'Triforce')].sort((a, b) => a - b)).toEqual(Array.from({ length: TRIFORCE_CHART_COUNT }, (_, i) => i + 1));
        expect(chartsWithSpots('treasure-charts', 'Treasure').size).toBe(CHARTS.filter(c => c.kind === 'treasure').length);
        const sectorOf = (pin: MapLandmark | undefined): number => {
            const col = Math.floor(((pin?.world[0] ?? NaN) + 3.5 * SECTOR_SPAN) / SECTOR_SPAN);
            const row = Math.floor(((pin?.world[2] ?? NaN) + 3.5 * SECTOR_SPAN) / SECTOR_SPAN);
            return row * 7 + col + 1;
        };
        expect(of('great-fairies').map(p => p.id).sort()).toEqual(TWW_GREAT_FAIRIES.map(f => `great_fairy_${f.id}`).sort());
        /* every fairy stands in her own sector's square */
        for (const f of TWW_GREAT_FAIRIES) {
            const pin = of('great-fairies').find(p => p.id === `great_fairy_${f.id}`);
            expect(sectorOf(pin), f.id).toBe(TWW_SEA_ROOMS.indexOf(f.island) + 1);
        }
        /* every statue, each in its dungeon's island's square */
        expect(of('tingle-statues').map(p => p.label)).toEqual(TINGLE_STATUES.map(s => s.name));
        for (const s of TINGLE_STATUES) {
            const way = TINGLE_STATUE_WAY_IN.get(s.no);
            expect(sectorOf(of('tingle-statues').find(p => p.id === `tingle_statue_${s.no}`)), s.name).toBe(TWW_SEA_ROOMS.indexOf(way?.island ?? '') + 1);
        }
        /* the two placed at the start of their way in say so, and only they */
        const approximate = pins.filter(p => p.context?.includes(APPROXIMATE)).map(p => p.id);
        expect(approximate.sort()).toEqual([...TWW_SEA_PINS_APPROXIMATE].sort());
        for (const c of ['submarines', 'platforms', 'big-octos', 'heart-pieces']) expect(of(c).length, c).toBeGreaterThan(0);
    });

    /* daSalvage_prm (d_salvage.cpp): kind in the top nibble, save number in the next byte, the
     * sector a spot the sea's own file places is saved under in the next, item in the next; kinds
     * 2 to 4 are saved under the sector's word (16 bits), save number 31 under none */
    const SALVAGE_SAVED_KINDS = [2, 3, 4];
    const SALVAGE_SAVE_BITS = 16;
    it("TWW-44: pins on the whole sea every saved sunken-treasure spot anywhere on the disc, each ticking by its sector's salvage bit", () => {
        const gc = openGcDisc(disc());
        const salvageNames: ReadonlySet<string> = new Set(TWW_COLLECTIBLE_PROCS.salvage.names);
        const expected = new Map<string, MapLandmark['collectedBy']>();
        const elsewhere: string[] = [];
        for (const path of gc.files.keys()) {
            const m = /^res\/Stage\/([^/]+)\/(?:Room(\d+)|Stage)\.arc$/i.exec(path);
            if (!m) continue;
            const files = readArchive(gc.read(path));
            const actors = [files.get('dzr/room.dzr'), files.get('dzs/stage.dzs')].flatMap(f => (f ? parseActors(f) : []));
            for (const a of actors) {
                if (!salvageNames.has(a.name)) continue;
                const kind = a.params >>> 28;
                const saveNo = (a.params >>> 20) & 0xff;
                if (!SALVAGE_SAVED_KINDS.includes(kind) || saveNo >= SALVAGE_SAVE_BITS || ((a.params >> 4) & 0xff) === TWW_ITEM_NONE) continue;
                if (m[1] !== TWW_SEA_STAGE || m[2] === undefined) {
                    elsewhere.push(path);
                    continue;
                }
                const sector = Number(m[2]) !== 0 ? Number(m[2]) : (a.params >> 12) & 0xff;
                expected.set(`salvage_${sector}_${saveNo}_${Math.round(a.x)}_${Math.round(a.z)}`, salvageCollectedBy(sector, saveNo));
            }
        }
        /* a saved spot outside the sea's rooms would go on no map */
        expect(elsewhere).toEqual([]);
        expect(expected.size).toBeGreaterThan(0);
        const [whole] = locationLayers(TWW_SEA_LOADING.id);
        const saved = (whole?.landmarks ?? []).filter(p => p.id.startsWith('salvage_') && p.collectedBy !== undefined);
        expect(new Map(saved.map(p => [p.id, p.collectedBy]))).toEqual(expected);
        /* and every sector's own sea layer carries the same pins */
        for (const name of TWW_SEA_ROOMS) {
            const [sea] = locationLayers(placeId(name));
            expect(sea?.landmarks.filter(p => expected.has(p.id)).length, name).toBe(expected.size);
        }
    });

    it("TWW-11: gives each dungeon a layer per floor, top first, each with rooms and its height band above the one below; a boss's room one layer", () => {
        const dungeons = ['dragon-roost-cavern', 'forbidden-woods', 'tower-of-the-gods', 'earth-temple', 'wind-temple', 'forsaken-fortress-interior-1st-visit'];
        for (const id of dungeons) {
            const layers = layersOf(extractor.buildAsset(`map.${id}`, [disc()]));
            expect(layers.length, id).toBeGreaterThan(1);
            const bands = layers.map(l => {
                expect(l.id, l.id).toMatch(new RegExp(`^${id}\\.b?\\d+f$`));
                expect(l.rooms.length, l.id).toBeGreaterThan(0);
                if (!l.yRange) throw new Error(`${l.id} has no height band`);
                expect(l.yRange[0], l.id).toBeLessThan(l.yRange[1]);
                return l.yRange;
            });
            bands.slice(1).forEach((band, i) => expect(band[1], id).toBe(bands[i]?.[0]));
        }
        expect(layersOf(extractor.buildAsset('map.dragon-roost-cavern-gohma-boss-room', [disc()])).map(l => l.yRange)).toEqual([undefined]);
    });

    it("TWW-14: draws the Savage Labyrinth's three stages a layer a room, each room numbered as the state reports it", () => {
        const layers = layersOf(extractor.buildAsset('map.savage-labyrinth', [disc()]));
        const parts = stagesSharingPlace('Cave09');
        expect(parts).toHaveLength(3);
        const rooms = layers.map(l => {
            expect(l.rooms, l.id).toHaveLength(1);
            return l.rooms[0] ?? -1;
        });
        expect(new Set(rooms).size).toBe(layers.length);
        /* each layer's room is the one mapRoomId gives the part and game room its name says, and
         * each part's game rooms are its stage's room archives on the disc */
        const byPart = new Map<string, number[]>();
        for (const l of layers) {
            const m = /Part (\d+), room (\d+)$/.exec(l.name);
            const stage = parts[Number(m?.[1]) - 1];
            if (!m || stage === undefined) throw new Error(`${l.id}: ${l.name} names no part`);
            expect(l.rooms, l.id).toEqual([mapRoomId(stage, Number(m[2]))]);
            byPart.set(stage, [...(byPart.get(stage) ?? []), Number(m[2])]);
        }
        const files = [...openGcDisc(disc()).files.keys()];
        for (const stage of parts) {
            const own = files.flatMap(f => {
                const m = new RegExp(`^res/Stage/${stage}/Room(\\d+)\\.arc$`, 'i').exec(f);
                return m ? [Number(m[1])] : [];
            });
            expect(byPart.get(stage)?.sort((a, b) => a - b), stage).toEqual(own.sort((a, b) => a - b));
        }
    });

    it(
        'TWW-07, TWW-08, TWW-25, TWW-37: builds every map it lists, each one the core takes, its exits named for places, its pins one per id under declared toggles',
        () => {
            const list = extractor.listAssets([disc()], 'files');
            expect(list.assets.length).toBeGreaterThan(TWW_SEA_ROOMS.length);
            const places = new Set(['The Great Sea', ...Object.values(TWW_STAGES), ...TWW_SEA_ROOMS].map(p => `To ${p}`));
            const categories = new Set(twwPack.catalogue.pinCategories?.map(c => c.id));
            const pinned = new Set<string>();
            const heartPins = new Map<string, MapLandmark>();
            const heartPinMaps = new Map<string, string[]>();
            const shardMaps: [number, string][] = [];
            /* the textured maps have their own test below */
            for (const asset of list.assets.filter(a => !a.id.startsWith('render.'))) {
                const outputs = asset.id === `map.${TWW_SEA_LOADING.id}` ? sea() : extractor.buildAsset(asset.id, [disc()]);
                expect(outputs.length, asset.id).toBeGreaterThan(0);
                expect(outputs.every(isValidAssetOutput), asset.id).toBe(true);
                /* every exit leads to a place the pack names */
                const exits = layersOf(outputs).flatMap(l => l.landmarks).filter(l => l.kind === 'exit');
                for (const pin of exits) {
                    expect(places.has(pin.label), `${asset.id}: ${pin.label}`).toBe(true);
                }
                /* TWW-25: each layer's pins are one per id, each under a toggle the pack declares */
                for (const layer of layersOf(outputs)) {
                    const ids = layer.landmarks.map(l => l.id);
                    expect(ids.filter((id, i) => ids.indexOf(id) !== i), layer.id).toEqual([]);
                    for (const pin of layer.landmarks)
                        if (pin.category !== undefined) expect(categories.has(pin.category), `${layer.id}: ${pin.id}`).toBe(true);
                }
                for (const pin of layersOf(outputs).flatMap(l => l.landmarks)) if (pin.category) pinned.add(pin.category);
                /* a pin's place is the map it's on, the whole sea's layer aside (every sector shows it) */
                for (const o of outputs) {
                    if (o.kind !== 'location') continue;
                    for (const pin of (o.location.map?.layers ?? []).filter(l => l.name !== SEA_LAYER_NAME).flatMap(l => l.landmarks)) {
                        const shard = /^Inside: Triforce Shard (\d)\./.exec(pin.context ?? '')?.[1];
                        if (shard !== undefined) shardMaps.push([Number(shard), `map.${o.id}`]);
                        if (pin.label.includes('Piece of Heart')) {
                            heartPins.set(pin.id, pin);
                            heartPinMaps.set(pin.id, [...(heartPinMaps.get(pin.id) ?? []), `map.${o.id}`]);
                        }
                    }
                }
                /* off its island's own ground, a pin is only on the whole sea's layer, filed under its square */
                for (const pin of layersOf(outputs).filter(l => l.name === SEA_LAYER_NAME).flatMap(l => l.landmarks)) {
                    if (!pin.label.includes('Piece of Heart')) continue;
                    heartPins.set(pin.id, pin);
                    heartPinMaps.set(pin.id, [...(heartPinMaps.get(pin.id) ?? []), `map.${pin.area}`]);
                }
                /* TWW-12: an exit's doorways are far apart, never one doorway split by its triangles */
                const byExit = new Map<string, typeof exits>();
                for (const p of exits) {
                    const exit = /^exit_\d+_\d+/.exec(p.id)?.[0] ?? p.id;
                    byExit.set(exit, [...(byExit.get(exit) ?? []), p]);
                }
                for (const [exit, pins] of byExit) {
                    pins.forEach((a, i) =>
                        pins.slice(i + 1).forEach(b => {
                            const apart = Math.hypot(a.world[0] - b.world[0], a.world[1] - b.world[1], a.world[2] - b.world[2]);
                            expect(apart, `${asset.id} ${exit}`).toBeGreaterThan(DOORWAYS_APART);
                        }),
                    );
                }
            }
            /* every toggle the pack offers has pins somewhere on the disc */
            expect([...pinned].sort()).toEqual([...categories].sort());
            /* TWW-37: each Piece of Heart the disc places (a chest, one on the ground or buried, a
             * sunken spot) is some row's, read from that row's own bit, on a map of that row's own
             * place (a cave's map is named for its island; the submarines share one map); and every
             * row the disc can place is placed. The rewards have no pin */
            const pieces = [...heartPins.values()].filter(p => p.label.includes('Piece of Heart'));
            const rows = heartPieceChecklist().entries ?? [];
            const read = (c: unknown) => JSON.stringify(c);
            for (const pin of pieces) {
                const row = rows.find(r => read(r.collectedBy) === read(pin.collectedBy));
                expect(row, pin.id).toBeDefined();
                if (row?.pinId !== undefined) expect(row.pinId).toBe(pin.id);
                const place = `map.${placeId(row?.locationName ?? '')}`;
                const maps = heartPinMaps.get(pin.id) ?? [];
                expect(maps.length, pin.id).toBeGreaterThan(0);
                for (const map of maps) expect(map === place || map.startsWith(`${place}-`) || map === `map.${placeId('Submarines')}`, `${row?.id} on ${map}`).toBe(true);
            }
            const placedKinds = new Set(['chest', 'fieldItem', 'chart', 'salvage']);
            const unplaced = rows.filter(r => placedKinds.has(HEART_PIECE_SLOTS.get(r.id)?.kind ?? '') && !pieces.some(p => read(p.collectedBy) === read(r.collectedBy)));
            expect(unplaced.map(r => r.id)).toEqual([]);
            /* TWW-38: each shard the disc sinks by its item number lies at the place its guide names,
             * so the row named for that place reads the shard's own bit */
            expect(shardMaps.length).toBeGreaterThan(0);
            for (const [no, map] of shardMaps) {
                const guide = SHARDS.find(s => s.no === no);
                expect(map, `shard ${no}`).toBe(`map.${placeId(guide ? shardSector(guide) : '')}`);
            }
        },
        WHOLE_DISC_TIMEOUT_MS,
    );

    /* d_stage.h's IkadaGetRoomNoArg0: a ship's params name the room of the submarines' stage its
     * deck leads into (dStage_changeSceneExitId) */
    it.each([
        ['six-eye-reef-submarine', 'Six-Eye Reef'],
        ['five-star-isles-submarine', 'Five-Star Isles'],
    ])('TWW-37: %s reads the chest of the room its own sector\u2019s submarine leads into', (id, island) => {
        const gc = openGcDisc(disc());
        const actorsIn = (stage: string, room: number) => {
            const dzr = readArchive(gc.read(`res/Stage/${stage}/Room${room}.arc`)).get('dzr/room.dzr');
            if (!dzr) throw new Error(`${stage} room ${room} has no actors`);
            return parseActors(dzr);
        };
        const ships = actorsIn(TWW_SEA_STAGE, TWW_SEA_ROOMS.indexOf(island) + 1).filter(a => a.name === 'ikadaS');
        expect(ships).toHaveLength(1);
        const hold = actorPins(actorsIn('Abship', ((ships[0]?.params ?? 0) >> 4) & 0x3f), { saveTable: 0x0a, room: 0 });
        const chests = hold.filter(p => p.label === 'Piece of Heart Chest').map(p => p.id);
        expect(chests).toEqual([heartPieceChecklist().entries?.find(e => e.id === id)?.pinId]);
    });

    /* daBigelf_c's type is her params' low byte; getEventFlag's switch on it goes through the
     * module's jump table to cases that each load one event (li r3, <event>; b <end>) */
    it('TWW-42: each Great Fairy reads the event her own type sets on the disc', () => {
        const gc = openGcDisc(disc());
        const typesIn = (stage: string, room: number): number[] => {
            const dzr = readArchive(gc.read(`res/Stage/${stage}/Room${room}.arc`)).get('dzr/room.dzr');
            return (dzr ? parseActors(dzr) : []).filter(a => a.name === 'BigElf').map(a => a.params & 0xff);
        };
        const code = moduleOf(gc, 'd_a_bigelf');
        const LI_R3 = 0x3860;
        const events: ReadonlySet<number> = new Set(GREAT_FAIRY_EVENTS.values());
        /* the table starts at type 0: its first entry that loads a fairy's event, then one a type */
        const targets = jumpTableTargets(code);
        const loads = (at: number) => code.readUInt16BE(at) === LI_R3 && events.has(code.readUInt16BE(at + 2));
        const first = targets.findIndex(loads);
        const table = targets.slice(first, first + TWW_GREAT_FAIRIES.length);
        expect(table.map(loads)).toEqual(TWW_GREAT_FAIRIES.map(() => true));
        const cases = table.map(at => code.readUInt16BE(at + 2));
        for (const f of TWW_GREAT_FAIRIES) {
            const [type] = f.stageNo === undefined ? typesIn(TWW_SEA_STAGE, TWW_SEA_ROOMS.indexOf(f.island) + 1) : typesIn(`Fairy0${f.stageNo}`, 0);
            expect(cases[type ?? -1], f.id).toBe(GREAT_FAIRY_EVENTS.get(f.id));
        }
    });

    /* the giver's own module on the disc passes the bit's number to onEventBit (li r4, <number>);
     * the auction's lots are a table of its own (message id, price, event), found by the piece's
     * message, its price skipped */
    it('TWW-55: each reward read from an event bit names a number its giver’s own module on the disc uses', () => {
        const LI_R4 = [0x38, 0x80];
        const LOT_MESSAGE = [0x1d, 0x13];
        const LOT_EVENT_AT = 4;
        const givers: ReadonlyMap<string, string> = new Map([
            ['windfall-night-auction', 'd_a_auction'],
            ['outset-orca-sword-drill', 'd_a_npc_ji1'],
            ['windfall-killer-bees', 'd_a_npc_mk'],
            ['windfall-decorate-town', 'd_a_npc_people'],
            ['windfall-windmill-man', 'd_a_npc_people'],
            ['windfall-linda-and-anton', 'd_a_npc_people'],
            ['rock-spire-beedle-ship', 'd_a_npc_bs1'],
            ['spectacle-island-cannon-game', 'd_a_npc_kg2'],
            ['windfall-battleship-game', 'd_a_npc_kg1'],
            ['flight-platform-glide', 'd_a_npc_bmcon1'],
            ['forest-haven-korok-trees', 'd_a_obj_ftree'],
            ['greatfish-goron-last-trade', 'd_a_npc_roten'],
        ]);
        const gc = openGcDisc(disc());
        const events = [...HEART_PIECE_SLOTS].flatMap(([id, s]) => (s.kind === 'event' ? [[id, s.no] as const] : []));
        expect(events.map(([id]) => id).sort()).toEqual([...givers.keys()].sort());
        for (const [id, no] of events) {
            const name = givers.get(id) ?? '';
            const code = moduleOf(gc, name);
            if (id === 'windfall-night-auction') expect(code.readUInt16BE(code.indexOf(Buffer.from(LOT_MESSAGE)) + LOT_EVENT_AT), id).toBe(no);
            else expect(code.includes(Buffer.from([...LI_R4, no >> 8, no & 0xff])), id).toBe(true);
        }
    });

    it(
        'TWW-31: builds a token for every actor drawn, each a figure in its square, no two alike',
        () => {
            const ids = extractor.listAssets([disc()], 'files').assets.filter(a => a.id.startsWith('actor.')).map(a => a.id);
            expect(ids).toEqual(tokenSpecs().map(t => `actor.${t.slug}`));
            /* a creature drawn from a figurine dark in the game itself is held to that figurine's floor */
            const darkTokens = new Set(tokenSpecs().filter(t => DARK_FIGURINES.has(TWW_TOKEN_FIGURINES.get(t.label) ?? -1)).map(t => `actor.${t.slug}`));
            const pictures = new Map<string, string>();
            const faults: string[] = [];
            for (const id of ids) {
                const outputs = extractor.buildAsset(id, [disc()]);
                expect(outputs, id).toHaveLength(1);
                const [o] = outputs;
                if (o?.kind !== 'image') throw new Error(`${id} built no image`);
                expect(isValidAssetOutput(o), id).toBe(true);
                expect(o.purpose, id).toBe('actor');
                let opaque = 0;
                let lit = 0;
                for (let i = 0; i + 3 < o.pixels.length; i += 4) {
                    if ((o.pixels[i + 3] ?? 0) === 0) continue;
                    opaque++;
                    if (Math.max(o.pixels[i] ?? 0, o.pixels[i + 1] ?? 0, o.pixels[i + 2] ?? 0) > DARK) lit++;
                }
                /* a figure framed to its bounds covers some of its square (a figure with its arms
                 * out, in the bind pose, little), leaves its corner clear, and isn't drawn black
                 * (a texture or light read as nothing) */
                const share = opaque / (o.width * o.height);
                const floor = darkTokens.has(id) ? MIN_DARK_LIT_SHARE : MIN_LIT_SHARE;
                if (share < MIN_TOKEN_COVER || o.pixels[3] !== 0 || lit / opaque < floor) faults.push(`${id}: covers ${share.toFixed(3)}, corner ${o.pixels[3]}, lit ${(lit / opaque).toFixed(2)}`);
                const key = o.pixels.join(',');
                if (pictures.has(key)) faults.push(`${id}: the same picture as ${pictures.get(key)}`);
                pictures.set(key, id);
            }
            expect(faults).toEqual([]);
        },
        WHOLE_DISC_TIMEOUT_MS,
    );

    it(
        'TWW-39: builds a picture of every figurine but those left out, each a figure in its square, no two alike',
        () => {
            const listed = extractor.listAssets([disc()], 'files').assets.map(a => a.id);
            for (const h of TWW_GALLERY_HALLS) expect(listed).toContain(figurinesAssetId(h.stage));
            const outputs = TWW_GALLERY_HALLS.flatMap(h => extractor.buildAsset(figurinesAssetId(h.stage), [disc()]));
            const drawn = TWW_GALLERY_HALLS.flatMap(h => TWW_FIGURINES.filter(f => f.hall === h.stage && !TWW_FIGURINES_NOT_DRAWN.has(f.no)));
            expect(outputs.map(o => o.id)).toEqual(drawn.map(f => figurineId(f.no)));
            for (const no of DARK_FIGURINES.keys()) expect(outputs.map(o => o.id)).toContain(figurineId(no));
            const pictures = new Map<string, string>();
            const faults: string[] = [];
            for (const [i, o] of outputs.entries()) {
                if (o.kind !== 'image') throw new Error(`${o.id} is no image`);
                const floor = DARK_FIGURINES.has(drawn[i]?.no ?? -1) ? MIN_DARK_LIT_SHARE : MIN_LIT_SHARE;
                expect(isValidAssetOutput(o), o.id).toBe(true);
                expect(o.purpose, o.id).toBe('icon');
                let opaque = 0;
                let lit = 0;
                for (let i = 0; i + 3 < o.pixels.length; i += 4) {
                    if ((o.pixels[i + 3] ?? 0) === 0) continue;
                    opaque++;
                    if (Math.max(o.pixels[i] ?? 0, o.pixels[i + 1] ?? 0, o.pixels[i + 2] ?? 0) > DARK) lit++;
                }
                /* as a creature's token: some of its square covered, its corner clear, most of it lit */
                const share = opaque / (o.width * o.height);
                if (share < MIN_TOKEN_COVER || o.pixels[3] !== 0 || lit / opaque < floor) faults.push(`${o.id}: covers ${share.toFixed(3)}, corner ${o.pixels[3]}, lit ${(lit / opaque).toFixed(2)}`);
                const key = o.pixels.join(',');
                if (pictures.has(key)) faults.push(`${o.id}: the same picture as ${pictures.get(key)}`);
                pictures.set(key, o.id);
            }
            expect(faults).toEqual([]);
        },
        WHOLE_DISC_TIMEOUT_MS,
    );

    it(
        'TWW-62: builds a picture for every character and enemy in Ref, each a lit figure, no two alike',
        () => {
            const seen = new Map<string, string>();
            const faults: string[] = [];
            for (const asset of REF_PICTURE_ASSETS) {
                const outputs = extractor.buildAsset(asset.id, [disc()]);
                expect(outputs).toHaveLength(Object.keys(asset.pictures).length);
                for (const o of outputs) {
                    if (o.kind !== 'image') throw new Error(`${o.id} is no image`);
                    expect(isValidAssetOutput(o), o.id).toBe(true);
                    let opaque = 0;
                    let lit = 0;
                    for (let i = 0; i + 3 < o.pixels.length; i += 4) {
                        if ((o.pixels[i + 3] ?? 0) === 0) continue;
                        opaque++;
                        if (Math.max(o.pixels[i] ?? 0, o.pixels[i + 1] ?? 0, o.pixels[i + 2] ?? 0) > DARK) lit++;
                    }
                    /* cut to its model, a picture is well filled */
                    const share = opaque / (o.width * o.height);
                    if (share < MIN_REF_COVER || lit / opaque < MIN_LIT_SHARE) faults.push(`${o.id}: covers ${share.toFixed(3)}, lit ${(lit / opaque).toFixed(2)}`);
                    const key = o.pixels.join(',');
                    if (seen.has(key)) faults.push(`${o.id}: the same picture as ${seen.get(key)}`);
                    seen.set(key, o.id);
                }
            }
            expect(faults).toEqual([]);
        },
        WHOLE_DISC_TIMEOUT_MS,
    );

    it('TWW-24: builds every icon the pack names, each a picture, one per texture', () => {
        expect(extractor.listAssets([disc()], 'files').assets.map(a => a.id)).toContain(ICONS_ASSET);
        const built = extractor.buildAsset(ICONS_ASSET, [disc()]).flatMap(o => (o.kind === 'image' ? [o] : []));
        /* the header's logo comes last, and sits on the bar, not a slot (the test after this) */
        expect(built.map(o => o.id)).toEqual([...Object.keys(TWW_ICON_TEXTURES), ...Object.keys(TWW_BORROWED_ICONS), TWW_LOGO_ICON]);
        const icons = built.filter(o => o.id !== TWW_LOGO_ICON);
        const byPicture = new Map<string, string[]>();
        for (const o of icons) {
            expect(isValidAssetOutput(o), o.id).toBe(true);
            let opaque = 0;
            for (let i = 3; i < o.pixels.length; i += 4) if ((o.pixels[i] ?? 0) > 0) opaque++;
            expect(opaque, o.id).toBeGreaterThan(0);
            const key = o.pixels.join(',');
            byPicture.set(key, [...(byPicture.get(key) ?? []), o.id]);
        }
        /* one picture each, but where the game's own two files hold one picture: a wrong read
         * gives one picture many times */
        /* and the starting quiver and bomb bag, which borrow the bow's and the bombs' (mabelguide-gamecube#3) */
        expect([...byPicture.values()].filter(ids => ids.length > 1).sort()).toEqual([
            ['bombs', 'bomb-bag'],
            ['bow', 'quiver'],
            ['water', 'forest-water'],
        ]);
        /* the three pearls, each its goddess's colour: a swap in the table shows here */
        for (const [id, channel] of [['dins-pearl', 0], ['farores-pearl', 1], ['nayrus-pearl', 2]] as const) {
            const icon = icons.find(o => o.id === id);
            if (!icon) throw new Error(`no ${id}`);
            const sums = [0, 0, 0];
            for (let i = 0; i + 3 < icon.pixels.length; i += 4) if ((icon.pixels[i + 3] ?? 0) >= 128) for (const c of [0, 1, 2]) sums[c] = (sums[c] ?? 0) + (icon.pixels[i + c] ?? 0);
            expect(sums.indexOf(Math.max(...sums)), id).toBe(channel);
        }
        /* the slots' contrast below rests on this figure */
        expect(meanLuminance(icons)).toBeCloseTo(TWW_ICON_LUMINANCE, 3);
    });

    it('TWW-50: builds the header’s logo from the title screen: the title and the subtitle, wider than tall, on a clear margin', () => {
        const logo = extractor.buildAsset(ICONS_ASSET, [disc()]).find(o => o.id === TWW_LOGO_ICON);
        if (logo?.kind !== 'image') throw new Error('no logo picture');
        expect(isValidAssetOutput(logo)).toBe(true);
        expect(logo.width).toBeGreaterThan(logo.height);
        const alpha = (x: number, y: number) => logo.pixels[(y * logo.width + x) * 4 + 3];
        const rowOpaque = (y: number) => Array.from({ length: logo.width }, (_, x) => alpha(x, y) ?? 0).some(a => a > 0);
        const columnOpaque = (x: number) => Array.from({ length: logo.height }, (_, y) => alpha(x, y) ?? 0).some(a => a > 0);
        /* the edges clear, the lettering in the middle */
        expect([rowOpaque(0), rowOpaque(logo.height - 1), columnOpaque(0), columnOpaque(logo.width - 1)]).toEqual([false, false, false, false]);
        let opaque = 0;
        for (let i = 3; i < logo.pixels.length; i += 4) if ((logo.pixels[i] ?? 0) >= 128) opaque++;
        expect(opaque / (logo.width * logo.height)).toBeGreaterThan(0.2);
        /* "Zelda" red over the top third, "the Wind Waker" gold in the bottom third: a picture
         * missing either, or the two swapped, fails */
        const count = (y0: number, y1: number, is: (r: number, g: number, b: number) => boolean) => {
            let n = 0;
            for (let y = Math.floor(y0); y < y1; y++) {
                for (let x = 0; x < logo.width; x++) {
                    const i = (y * logo.width + x) * 4;
                    if ((logo.pixels[i + 3] ?? 0) >= 128 && is(logo.pixels[i] ?? 0, logo.pixels[i + 1] ?? 0, logo.pixels[i + 2] ?? 0)) n++;
                }
            }
            return n;
        };
        const red = (r: number, g: number, b: number) => r > 150 && g < 60 && b < 60;
        const gold = (r: number, g: number, b: number) => r > 180 && g > 140 && b < 100;
        const third = logo.height / 3;
        expect(count(0, third, red)).toBeGreaterThan(count(0, third, gold));
        expect(count(2 * third, logo.height, gold)).toBeGreaterThan(count(2 * third, logo.height, red));
    });

    it(
        'TWW-28, TWW-29, TWW-30: builds every textured map it lists, each one the core takes: a layer its atlas, mesh and render, framed as its vector map',
        () => {
            const list = extractor.listAssets([disc()], 'files').assets.filter(a => a.id.startsWith('render.'));
            /* the core pairs a textured layer with the vector layer of its id, in whichever asset's
             * place it is (the whole sea's asset builds every sector's): each place's layers, the
             * vector assets built only until the place turns up */
            const placeLayers = new Map<string, string[]>();
            const unbuilt = extractor.listAssets([disc()], 'files').assets.filter(a => a.id.startsWith('map.')).map(a => a.id);
            const vectorLayersOf = (place: string): string[] | undefined => {
                while (!placeLayers.has(place)) {
                    const id = unbuilt.shift();
                    if (id === undefined) return undefined;
                    const outputs = id === `map.${TWW_SEA_LOADING.id}` ? sea() : extractor.buildAsset(id, [disc()]);
                    for (const o of outputs) if (o.kind === 'location') placeLayers.set(o.id, (o.location.map?.layers ?? []).map(l => l.id));
                }
                return placeLayers.get(place);
            };
            let layers = 0;
            const failed: string[] = [];
            for (const asset of list) {
                let outputs;
                try {
                    outputs = extractor.buildAsset(asset.id, [disc()]);
                } catch (e) {
                    failed.push(`${asset.label}: ${e instanceof Error ? e.message : String(e)}`);
                    continue;
                }
                expect(outputs.every(isValidAssetOutput), asset.id).toBe(true);
                /* the place's entry, handed in again, is no layer (TWW-61) */
                const drawn = outputs.filter(o => o.kind !== 'location');
                const ids = [...new Set(drawn.map(o => o.id))];
                for (const id of ids) {
                    /* the core's writer takes the first image of an id as the mesh's atlas */
                    const mine = drawn.filter(o => o.id === id).map(o => (o.kind === 'image' ? o.purpose : o.kind));
                    expect(mine[0] === 'atlas' ? mine.slice(0, 2) : mine, `${asset.id} ${id}`).toEqual(mine[0] === 'atlas' ? ['atlas', 'mesh'] : ['map']);
                }
                layers += ids.length;
                /* each textured layer is a layer of the place's vector map */
                const place = /^render\.([a-z0-9-]+)/.exec(asset.id)?.[1];
                if (place === undefined) throw new Error(`${asset.id} names no place`);
                const vector = vectorLayersOf(place);
                expect(vector, `${asset.id}: no vector map builds ${place}`).toBeDefined();
                for (const id of ids) expect(vector, `${asset.id} ${id}`).toContain(id);
            }
            /* a failed asset fails the whole build, so its asset code is never recorded as built */
            expect(failed).toEqual([]);
            /* the one place the README's Limitations name has rooms the game lights from past its
             * stage.dzs's end: listed, those rooms drawn in the floor colour, none left off whole */
            const listed = extractor.listAssets([disc()], 'files');
            const pastTheEnd = listed.notes.filter(n => n.includes('past the end of its stage file'));
            expect(pastTheEnd).toHaveLength(1);
            expect(pastTheEnd[0]).toMatch(/^Bird's Peak Rock Cave: rooms [\d, ]+ lit from past the end of its stage file, so drawn in the map's floor colour$/);
            expect(listed.assets.map(a => a.label)).toContain("Textured map: Bird's Peak Rock Cave");
            /* most places draw: a textured map of no layers would be a broken reader, not a bare room */
            expect(layers).toBeGreaterThan(list.length / 2);
        },
        WHOLE_DISC_TIMEOUT_MS * 2,
    );

    it("TWW-28, TWW-30: draws Outset's island where its collision is: the render is solid over the island's middle", () => {
        const outputs = extractor.buildAsset('render.outset-island', [disc()]);
        const render = outputs.find(o => o.kind === 'image' && o.purpose === 'map');
        if (render?.kind !== 'image') throw new Error('no render of Outset');
        const solid = (from: number, to: number) => {
            let n = 0;
            for (let i = from; i < to; i += 4) if (render.pixels[i + 3] === 255) n++;
            return n / ((to - from) / 4);
        };
        /* the island fills the middle of its frame, as its vector floorplan does */
        const row = Math.floor(render.height / 2) * render.width * 4;
        expect(solid(row + render.width, row + render.width * 3)).toBeGreaterThan(0.5);
    });
    /* d_menu_fmapSv.h's aramCmapDatPnt_t: a count, then 0x26-byte entries (gridNo, collectMapNo,
     * cmapNo first, each an s8). Only ids are compared: which bit is which chart, and its square. */
    const CMAP_ENTRY_BYTES = 0x26;
    it('TWW-40: the chart table puts each chart at the collect-map bit the pack reads, in the square the guide names', () => {
        const table = readArchive(openGcDisc(disc()).read('res/Msg/fmapres.arc')).get('data/cmapdat.bin');
        if (!table) throw new Error('no data/cmapdat.bin in fmapres.arc');
        const v = new DataView(table.buffer, table.byteOffset, table.byteLength);
        const byCmap = new Map<number, { grid: number; collect: number }>();
        for (let i = 0; i < v.getInt32(0); i++) {
            const at = 4 + i * CMAP_ENTRY_BYTES;
            byCmap.set(v.getInt8(at + 2), { grid: v.getInt8(at), collect: v.getInt8(at + 1) });
        }
        for (const c of CHARTS) {
            const cmapNo = c.kind === 'triforce' ? c.no : c.no + TREASURE_CMAP_OFFSET;
            expect(byCmap.get(cmapNo), c.id).toEqual({ grid: squareRoom(c.square), collect: chartCollectNo(c) });
        }
        expect(CHARTS).toHaveLength(TRIFORCE_CHART_COUNT + 41);
    });

    /* the dungeons' stages, by the save table the pack reads each statue from (d_save.h's STAGE_*) */
    const STATUE_STAGES: ReadonlyMap<number, string> = new Map([
        [3, 'M_NewD2'],
        [4, 'kindan'],
        [5, 'Siren'],
        [6, 'M_Dai'],
        [7, 'kaze'],
    ]);
    /* dItemNo_TINGLE_STATUE_1_e; a chest's item is its TRES entry's angle z high byte, its number
     * bits 7 to 11 of its parameters (tools/pins.ts reads chests the same way) */
    const TINGLE_STATUE_1 = 0xa3;
    it('TWW-41: each dungeon puts its Tingle Statue in the chest the pack reads, and no other chest holds one', () => {
        const gc = openGcDisc(disc());
        const found: string[] = [];
        for (const [table, stage] of STATUE_STAGES) {
            const files = readArchive(gc.read(`res/Stage/${stage}/Stage.arc`));
            const dzs = files.get('dzs/stage.dzs');
            if (!dzs) throw new Error(`no stage.dzs in ${stage}`);
            for (const a of parseActors(dzs).filter(x => x.chunk === 'TRES')) {
                const itemNo = (a.angleZ >> 8) & 0xff;
                if (itemNo >= TINGLE_STATUE_1 && itemNo < TINGLE_STATUE_1 + TINGLE_STATUES.length)
                    found.push(`${itemNo - TINGLE_STATUE_1 + 1}:${table}:${(a.params >> 7) & 0x1f}`);
            }
        }
        expect(found.sort()).toEqual(TINGLE_STATUES.map(s => `${s.no}:${getTingleStatueTable(s.no)}:${TINGLE_STATUE_CHEST}`).sort());
    });
});
