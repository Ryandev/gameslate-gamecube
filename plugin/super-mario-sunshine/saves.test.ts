import fs from 'node:fs';
import path from 'node:path';
import { CollectibleEntrySchema, evaluate, findNextStep, isValidAssetOutput, LocationMetaSchema, type GameState, type InputFile, type MapLandmark } from '@mabelguide/sdk';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { fakeSunshineMem1, fakeSunshineMemory } from './fixtures/fake-sunshine.js';
import { story } from './fixtures/story.js';
import { whereEpisode, whereNext } from './fixtures/where.js';
import { blueCoinFlag, BLUE_COINS_AN_AREA, EPISODE_COUNTER, FLAG_BYTES, FLAG_SET, flagSet, SHINES, visitedFlag } from './flags.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { COURSES } from './guide/courses.js';
import { FOUND } from './found.js';
import { BOXES } from './guide/item-guide.js';
import { missions } from './guide/missions.js';
import { walkthrough } from './guide/walkthrough.js';
import { AREA, findPlace, PLACES } from './stages.js';
import { readSunshineRaw, sunshineState } from './source.js';
import { sunshineExtractor } from './tools/assets.js';

/*
 * The player's own disc (SUNSHINE_DISC), every place of it, and shared saves (SUNSHINE_SAVES, a
 * folder of memory card files) laid in made-up memory and read by the pack's own reader. A save
 * holds the flags word for word, so it shows whether each pin's flag is the right one; it can't
 * show that a running game keeps them where addresses.ts says.
 */
const DISC = findLocalEnv('SUNSHINE_DISC');
const SAVES = findLocalEnv('SUNSHINE_SAVES');
const TIMEOUT_MS = 30 * 60_000;

const SECTOR = 0x2000;
const SUM_AT = 0x1ffc;
const FILE_KIND_AT = 4;
const A_FILE = 4;
const SHINES_AT = 0x1c;
const FLAGS_AT = 0x60;
const BLUE_COINS_IN_ALL = 240;
/* the plaza has ten */
const SCENES_AT_MOST = 10;
/* the passages have an outline alone */
const UNLIT = /\.underground$/;

function imageOf(file: string): InputFile {
    return {
        name: 'game.iso',
        size: fs.statSync(file).size,
        read: (offset, length) => {
            const out = new Uint8Array(length);
            const fd = fs.openSync(file, 'r');
            fs.readSync(fd, out, 0, length, offset);
            fs.closeSync(fd);
            return out;
        },
    };
}

/** The game's own sum of a sector: its halves added up, and their opposites. */
function sumOf(sector: Buffer): number {
    let [sum, opposite] = [0, 0];
    for (let at = 0; at < SUM_AT; at += 2) {
        sum = (sum + sector.readUInt16BE(at)) & 0xffff;
        opposite = (opposite + (~sector.readUInt16BE(at) & 0xffff)) & 0xffff;
    }
    return ((sum << 16) | opposite) >>> 0;
}

interface Saved {
    readonly name: string;
    /** the count the save keeps beside its flags */
    readonly shines: number;
    readonly flags: Uint8Array;
}

/** Every file in the folder's saves whose own sum agrees, each set of flags once. */
function savesOf(folder: string): Saved[] {
    const found = new Map<string, Saved>();
    for (const name of fs.readdirSync(folder).sort()) {
        const file = fs.readFileSync(path.join(folder, name));
        /* the kinds of card file differ in what comes before the sectors */
        for (let at = file.length % SECTOR; at + SECTOR <= file.length; at += SECTOR) {
            const sector = file.subarray(at, at + SECTOR);
            if (sector.readUInt32BE(FILE_KIND_AT) !== A_FILE || sector.readUInt32BE(SUM_AT) !== sumOf(sector)) continue;
            const flags = new Uint8Array(sector.subarray(FLAGS_AT, FLAGS_AT + FLAG_BYTES));
            found.set(flags.join(), { name: `${name}, sector ${at / SECTOR}`, shines: sector.readUInt16BE(SHINES_AT), flags });
        }
    }
    return [...found.values()];
}

/** The state the pack makes of a save's flags, read from made-up memory. */
function stateOf(flagBytes: Uint8Array): GameState {
    const raw = readSunshineRaw(fakeSunshineMemory(fakeSunshineMem1({ flagBytes })));
    if (!raw) throw new Error('the reader takes nothing from the save');
    return sunshineState(raw, 1);
}
const has = (s: GameState, flag: number): boolean => evaluate(flagSet(flag), s) === 'met';
const met = (pins: readonly MapLandmark[], s: GameState): MapLandmark[] => pins.filter(p => p.collectedBy && evaluate(p.collectedBy, s) === 'met');
const count = (s: GameState, from: number, to: number): number => Array.from({ length: to - from }, (_, i) => from + i).filter(f => has(s, f)).length;

describe.skipIf(DISC === undefined)('the player’s own disc', () => {
    const pinsAt = new Map<string, MapLandmark[]>();
    const wrong: string[] = [];
    const drawings = { all: 0, pictured: 0, shaded: 0 };
    beforeAll(() => {
        const disc = [imageOf(DISC ?? '')];
        for (const { id } of PLACES) {
            const out = sunshineExtractor().buildAsset(`map.${id}`, disc);
            const place = out.find(o => o.kind === 'location');
            if (place?.kind !== 'location' || !LocationMetaSchema.safeParse(place.location).success) wrong.push(id);
            /* a picture from above and an outline of every floor */
            const layers = place?.kind === 'location' ? (place.location.map?.layers ?? []) : [];
            for (const l of layers) for (const kind of UNLIT.test(l.id) ? ['floorplan'] : ['image', 'floorplan']) if (!out.some(o => o.kind === kind && 'id' in o && o.id === l.id)) wrong.push(`${l.id}: no ${kind}`);
            wrong.push(...out.filter(o => !isValidAssetOutput(o)).map(o => `${id}: ${o.kind}`));
            for (const l of layers) {
                const plan = out.find(o => o.kind === 'floorplan' && o.id === l.id);
                drawings.all += 1;
                if (out.some(o => o.kind === 'image' && o.id === l.id)) drawings.pictured += 1;
                if (plan?.kind === 'floorplan' && plan.drawing.heights) drawings.shaded += 1;
            }
            pinsAt.set(id, layers.flatMap(l => l.landmarks).filter(l => l.kind !== 'calibration'));
        }
    }, TIMEOUT_MS);
    const kind = (category: string): [string, MapLandmark][] => [...pinsAt].flatMap(([id, pins]) => pins.filter(p => p.category === category).map((p): [string, MapLandmark] => [id, p]));
    const flagsOf = (category: string): Set<string> => new Set(kind(category).map(([, p]) => JSON.stringify(p.collectedBy)));

    it('SUNSHINE-01, SUNSHINE-03: makes a map of every place, each floor with its outline, and its picture but for the passages', () => {
        expect([...pinsAt.keys()]).toEqual(PLACES.map(p => p.id));
        expect(wrong).toEqual([]);
    });

    it('SUNSHINE-38: nine drawings in ten have a picture, and every outline but one in five at most its heights', () => {
        expect(drawings.all).toBeGreaterThanOrEqual(PLACES.length);
        expect(drawings.pictured / drawings.all).toBeGreaterThanOrEqual(0.9);
        expect(drawings.shaded / drawings.all).toBeGreaterThanOrEqual(0.8);
    });

    it('SUNSHINE-17: every pin the guide points at is on the Map', () => {
        const steps = walkthrough.chapters.flatMap(c => c.steps).flatMap(s => (s.pinId ? [`${s.locationId ?? ''} ${s.pinId}`] : []));
        const pointed = [...steps, ...missions.flatMap(m => m.pins ?? []).map(p => `${p.locationId ?? ''} ${p.pinId}`)];
        const there = new Set([...pinsAt].flatMap(([id, pins]) => pins.map(p => `${id} ${p.id}`)));
        expect(pointed.length).toBeGreaterThan(90);
        expect(pointed.filter(p => !there.has(p))).toEqual([]);
    });

    /** The pins of a place that stand there in one of its scenes. */
    const standing = (id: string, scene: number): MapLandmark[] => {
        const there = { ...stateOf(new Uint8Array(FLAG_BYTES)), locationId: id, counters: { [EPISODE_COUNTER]: scene } };
        return (pinsAt.get(id) ?? []).filter(p => !p.hiddenWhen || evaluate(p.hiddenWhen, there) !== 'met');
    };

    it('SUNSHINE-23: and stands there in a scene the game can be in while its step is Next', () => {
        const next = story.flatMap(({ step: s, state }) => (s.pinId ? [{ id: s.id, spot: [s.locationId, s.pinId], where: whereNext(s.id, state) }] : []));
        const told = COURSES.flatMap(c => [...c.episodes.map((e, i) => ({ ...e, episode: i + 1 })), ...c.extras].flatMap(e => (e.spot ? [{ id: `${c.id}: ${e.title}`, spot: e.spot, where: whereEpisode(c.id, e.episode) }] : [])));
        const missing = [...next, ...told].filter(({ spot: [place, pin], where }) => !where.some(w => w.place === place && standing(w.place, w.scene).some(p => p.id === pin)));
        expect(missing.map(m => `${m.id}: ${m.spot.join(' ')}`)).toEqual([]);
    });

    it('SUNSHINE-06: marks every blue coin there is, each once in a scene and had the same way in all of them', () => {
        const pinsOfNumber = new Map<string, Set<string>>();
        const twice: string[] = [];
        for (const id of pinsAt.keys()) for (let scene = 0; scene < SCENES_AT_MOST; scene++) {
            const blue = standing(id, scene).filter(p => p.category === PIN_CATEGORIES.blue);
            const numbers = blue.map(p => JSON.stringify(p.collectedBy));
            twice.push(...blue.filter((_, i) => numbers.indexOf(numbers[i] ?? '') !== i).map(p => `${id}, scene ${scene}: ${p.id}`));
            blue.forEach((p, i) => pinsOfNumber.set(numbers[i] ?? '', (pinsOfNumber.get(numbers[i] ?? '') ?? new Set()).add((p.context ?? '').replace(/ ?Episodes? [\d, and to]+\.$/, ''))));
        }
        expect(twice).toEqual([]);
        expect([...pinsOfNumber].filter(([, how]) => how.size > 1).map(([no, how]) => [no, ...how])).toEqual([]);
        expect(pinsOfNumber.size).toBe(BLUE_COINS_IN_ALL);
    });

    it('SUNSHINE-32: lists all 240 blue coins, each by a pin that is on the Map and marked by the same flag', () => {
        const out = sunshineExtractor().buildAsset('blue-coins', [imageOf(DISC ?? '')])[0];
        const lists = z.record(z.array(CollectibleEntrySchema)).parse(JSON.parse(out?.kind === 'notes' ? out.json : '{}'));
        expect(Object.keys(lists)).toEqual(FOUND.map(f => f.id));
        const rows = Object.values(lists).flat();
        expect(new Set(rows.map(r => JSON.stringify(r.collectedBy))).size).toBe(BLUE_COINS_IN_ALL);
        const pins = new Map(kind(PIN_CATEGORIES.blue).map(([, p]) => [p.id, p]));
        for (const r of rows) expect(pins.get(r.pinId ?? '')?.collectedBy, r.id).toEqual(r.collectedBy);
        /* a pin's id names one coin wherever he is: the list gives no place with it */
        const coinsOf = new Map<string, Set<string>>();
        for (const [, p] of kind(PIN_CATEGORIES.blue)) coinsOf.set(p.id, (coinsOf.get(p.id) ?? new Set()).add(JSON.stringify(p.collectedBy)));
        expect([...coinsOf].filter(([, coins]) => coins.size > 1)).toEqual([]);
    }, TIMEOUT_MS);

    it('SUNSHINE-36: a nozzle and an egg stand where the thing’s page opens the Map, in those scenes', () => {
        for (const [pin, places] of Object.values(BOXES)) {
            expect((pinsAt.get('delfino-plaza') ?? []).some(p => p.id === pin), pin).toBe(true);
            for (const [id, first, last = first] of places) {
                const on = Array.from({ length: SCENES_AT_MOST }, (_, scene) => scene).filter(scene => (first === undefined || last === undefined || (scene >= first && scene <= last)) && PLACES.some(p => p.id === id && findPlace(p.stage, scene) === p));
                expect(on.filter(scene => first !== undefined && !standing(id, scene).some(p => p.id === pin)), `${id} ${pin}`).toEqual([]);
                expect(standing(id, first ?? 0).some(p => p.id === pin), `${id} ${pin}`).toBe(true);
            }
        }
    });

    it('SUNSHINE-07: a flag ticks one kind of thing alone', () => {
        const all = [PIN_CATEGORIES.blue, PIN_CATEGORIES.shines, PIN_CATEGORIES.nozzles].map(flagsOf).map(s => [...s].filter(f => f !== undefined));
        expect(new Set(all.flat()).size).toBe(all.flat().length);
    });

    it.skipIf(SAVES === undefined)('SUNSHINE-07: a finished save ticks every blue coin and Shine Sprite marked', () => {
        const finished = savesOf(SAVES ?? '').map(s => stateOf(s.flags)).filter(s => count(s, 0, SHINES) === SHINES && count(s, SHINES, SHINES + AREA.corona * BLUE_COINS_AN_AREA) === BLUE_COINS_IN_ALL);
        expect(finished.length).toBeGreaterThan(0);
        for (const s of finished) for (const category of [PIN_CATEGORIES.blue, PIN_CATEGORIES.shines]) {
            const pins = kind(category).map(([, p]) => p);
            expect(met(pins, s)).toHaveLength(pins.length);
        }
    });

    it.skipIf(SAVES === undefined)('SUNSHINE-07: a save on the way ticks as many blue coins as it holds', () => {
        for (const { flags, name } of savesOf(SAVES ?? '')) {
            const s = stateOf(flags);
            const ticked = new Set(met(kind(PIN_CATEGORIES.blue).map(([, p]) => p), s).map(p => JSON.stringify(p.collectedBy)));
            expect(ticked.size, name).toBe(count(s, SHINES, SHINES + AREA.corona * BLUE_COINS_AN_AREA));
        }
    });
});

describe.skipIf(SAVES === undefined)('shared saves', () => {
    const saves = SAVES === undefined ? [] : savesOf(SAVES);
    /* blue coins held in areas the save has never been to: a cheated one has Shine Sprites there, no blue coins */
    const strays = (flags: Uint8Array): number => {
        const s = stateOf(flags);
        return Object.values(AREA).filter(a => a !== AREA.airstrip && !has(s, visitedFlag(a))).reduce<number>((n, a) => n + count(s, blueCoinFlag(a, 0), blueCoinFlag(a, 0) + BLUE_COINS_AN_AREA), 0);
    };

    it('SUNSHINE-07: each holds as many Shine Sprites as it says it does', () => {
        expect(saves.length).toBeGreaterThan(5);
        for (const { name, shines, flags } of saves) expect(count(stateOf(flags), 0, SHINES), name).toBe(shines);
    });

    it('SUNSHINE-07, SUNSHINE-08: each has blue coins only where it has been', () => {
        for (const { name, flags } of saves) expect(strays(flags), name).toBe(0);
        /* the control: read one byte out, there are some where it hasn't been */
        expect(saves.reduce((n, { flags }) => n + strays(Uint8Array.from({ length: FLAG_BYTES }, (_, i) => flags[i + 1] ?? 0)), 0)).toBeGreaterThan(0);
    });

    it('SUNSHINE-18: Next never goes back from a save to one with more Shine Sprites', () => {
        const order = walkthrough.chapters.flatMap(c => c.steps.map(s => s.id));
        const told = [...saves].sort((a, b) => a.shines - b.shines).map(({ name, shines, flags }) => {
            const next = findNextStep(walkthrough, stateOf(flags), {});
            return { name, shines, at: next ? order.indexOf(next.step.id) : order.length, id: next?.step.id };
        });
        expect(told.filter((t, i) => t.at < (told[i - 1]?.at ?? 0)), JSON.stringify(told, null, 1)).toEqual([]);
    });

    it('SUNSHINE-12: the reader keeps a save’s flags as they are', () => {
        for (const { flags } of saves) expect(stateOf(flags).flagSets?.[FLAG_SET]).toEqual([...flags]);
    });
});
