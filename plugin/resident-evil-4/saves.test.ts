import fs from 'node:fs';
import path from 'node:path';
import { Bytes, collectibleRowStatus, evaluate, selectMapLayer, type GameState, type InputFile, type LocationMapConfig, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { RE4_OFFSETS as O, RE4_SIZES } from './addresses.js';
import { BOSSES, isBeaten } from './bosses.js';
import { fakeRe4Mem1, fakeRe4Memory, type FakeRoom } from './fixtures/fake-re4.js';
import { USED } from './fixtures/used-marks.js';
import { STORY } from './guide/story.js';
import { collectibles } from './guide/treasures.js';
import { withRoomModule } from '../testing/wasm.js';
import { enteredFlag, RE4_US_BUILD, roomId, ROOMS, WITHOUT_MAP } from './rooms.js';
import { re4State, readRe4Raw } from './source.js';
import { re4Extractor } from './tools/assets.js';

/*
 * Shared saves (RE4_SAVES, a folder of GameCube save files of the US version) laid in made-up
 * memory and read by the pack's own reader, on the player's own discs (RE4_DISC1, RE4_DISC2). A
 * save holds the game's block of globals and its rooms' records word for word, so it shows whether
 * the reads are laid out right; it can't show that a running game keeps them where addresses.ts
 * says, or what the case holds, which a save keeps in another form.
 */
const DISCS = [findLocalEnv('RE4_DISC1'), findLocalEnv('RE4_DISC2')].filter(f => f !== undefined);
const SAVES = findLocalEnv('RE4_SAVES');
const TIMEOUT_MS = 30 * 60_000;

/* a save file's header, whatever wraps it, starts with the game's id; the globals and the rooms follow */
const HEADER_BYTES = 64;
const DATA_BYTES = 0x10000;
const GLOBALS_AT = 0x2038 - 0x4f90;
const ROOMS_AT = 0x6940;
const ROOM_RECORDS = 121;
/* where the player stood and faced as the game saved, in the same block */
const SAVED_AT = 0x4fcc;
const SAVED_TURN = 0x4fd8;
/* an arm's length and a step, in the map's units */
const AT_THE_DESK = 200;

const inputs: InputFile[] = DISCS.map((file, i) => ({
    name: `disc${i + 1}.gcm`,
    size: fs.statSync(file).size,
    read: (offset, length) => {
        const out = new Uint8Array(length);
        const fd = fs.openSync(file, 'r');
        fs.readSync(fd, out, 0, length, offset);
        fs.closeSync(fd);
        return out;
    },
}));

function saveBlocks(folder: string): Bytes[] {
    return fs.readdirSync(folder).sort().flatMap(name => {
        const file = fs.readFileSync(path.join(folder, name));
        const at = file.indexOf(RE4_US_BUILD.slice(0, 6));
        const data = file.subarray(at + HEADER_BYTES);
        return at < 0 || data.length !== DATA_BYTES ? [] : [new Bytes(new Uint8Array(data))];
    });
}

const bytesAt = (b: Bytes, at: number, length: number): number[] => Array.from({ length }, (_, i) => b.readUInt8(at + i));

/** The state the pack makes of a save; `off` reads the rooms' marks, and the story's, that many bytes out. */
function stateOf(save: Bytes, off = 0): GameState {
    const g = (offset: number): number => GLOBALS_AT + offset;
    const rooms = Array.from({ length: ROOM_RECORDS }, (_, i): FakeRoom => {
        const at = ROOMS_AT + i * RE4_SIZES.roomRecord;
        return {
            room: save.readUInt16BE(at + O.r_room),
            entered: save.readUInt8(at + O.r_entered),
            flags: bytesAt(save, at + O.r_flags + off, RE4_SIZES.roomFlags),
            taken: bytesAt(save, at + O.r_taken + off, RE4_SIZES.roomTakenFlags),
            furniture: bytesAt(save, at + O.r_furniture, RE4_SIZES.furnitureFlags),
        };
    });
    const raw = readRe4Raw(
        fakeRe4Memory(
            fakeRe4Mem1({
                room: save.readUInt16BE(g(O.g_room)),
                chapter: save.readUInt8(g(O.g_chapter)),
                pesetas: save.readUInt32BE(g(O.g_pesetas)),
                health: [save.readUInt16BE(g(O.g_health)), save.readUInt16BE(g(O.g_healthMax))],
                taken: bytesAt(save, g(O.g_taken), RE4_SIZES.takenFlags),
                story: bytesAt(save, g(O.g_story + off), RE4_SIZES.storyFlags),
                doors: bytesAt(save, g(O.g_doors + off), RE4_SIZES.doorFlags),
                beaten: bytesAt(save, g(O.g_beaten + off), RE4_SIZES.beatenList * RE4_SIZES.beatenLists),
                rooms,
                at: [save.readFloatBE(g(SAVED_AT)), save.readFloatBE(g(SAVED_AT + 4)), save.readFloatBE(g(SAVED_AT + 8))],
                turn: save.readFloatBE(g(SAVED_TURN)),
            }),
        ),
    );
    if (!raw) throw new Error('the reader takes nothing from the save');
    return re4State(raw, 1);
}

/** Each room's maps. */
function mapsOf(): Map<string, LocationMapConfig> {
    const extractor = re4Extractor();
    return new Map(
        ROOMS.filter(r => !WITHOUT_MAP.has(r.no)).flatMap(r => {
            const place = extractor.buildAsset(`map.${roomId(r.no)}`, inputs).find(o => o.kind === 'location');
            const map = place?.kind === 'location' ? place.location.map : undefined;
            return map ? [[roomId(r.no), map] as const] : [];
        }),
    );
}

/* each pin once, though a room's maps may share it */
const pinsOf = ({ layers }: LocationMapConfig): MapLandmark[] => [...new Map(layers.flatMap(l => l.landmarks).map(p => [p.id, p])).values()];

const takenIn = (state: GameState, pins: readonly MapLandmark[]): number => pins.filter(p => p.collectedBy && evaluate(p.collectedBy, state) === 'met').length;

/* how far a pin is from the player, and how far round from where the arrow points, in degrees */
function fromPlayer(layer: MapLayer, pin: MapLandmark, state: GameState): { away: number; round: number } {
    const { position } = state;
    if (!position) throw new Error('nobody stands anywhere');
    const [dx, dz] = [pin.world[0] - position.x, pin.world[2] - position.z];
    const arrow = layer.headingSign * (position.headingDeg ?? NaN) + layer.headingOffsetDeg;
    const towards = (Math.atan2(dx, -dz) * 180) / Math.PI;
    return { away: Math.hypot(dx, dz), round: Math.abs(((((arrow - towards) % 360) + 540) % 360) - 180) };
}

withRoomModule();

/* marked by keys in the case alone, which a save keeps elsewhere */
const NOT_IN_A_SAVE = new Set(['emblem', 'moonstone', 'freezer']);
/* saved at the last merchant's desk, with the last fight still to come; the others saved after it */
const LAST_DESK = 'r331';
const LAST_SHOP = 'last-shop';

describe.skipIf(SAVES === undefined)('shared saves, without the discs', () => {
    it('REFOUR-21: hold the mark of every step of the story behind them, and one byte out they don’t', () => {
        const steps = STORY.flatMap(c => c.steps);
        const toCome = steps.findIndex(s => s.id === LAST_SHOP);
        const missing = (state: GameState): string[] =>
            steps.filter((s, i) => !NOT_IN_A_SAVE.has(s.id) && !(state.locationId === LAST_DESK && i >= toCome) && evaluate(s.mark, state) !== 'met').map(s => s.id);
        /* all that were shared end in the last chapter */
        const saves = saveBlocks(SAVES ?? '');
        expect(saves.map(s => stateOf(s).counters?.['chaptersDone'])).toEqual(saves.map(() => 18));
        expect(saves.flatMap(s => missing(stateOf(s)))).toEqual([]);
        for (const save of saves) expect(missing(stateOf(save, 1)).length).toBeGreaterThan(0);
    });
});

describe.skipIf(SAVES === undefined)('what was used up, on shared saves', () => {
    it('REFOUR-33: each mark is set, read alone: a step’s other marks would hide a wrong number', () => {
        const states = saveBlocks(SAVES ?? '').map(s => stateOf(s));
        expect(states.length).toBeGreaterThan(0);
        /* what is in the case isn't in a save, and one desk is before the ride out */
        const inSave = Object.entries(USED).filter(([, mark]) => !('has' in mark));
        const unset = inSave.filter(([, mark]) => !states.some(s => evaluate(mark, s) === 'met')).map(([id]) => id);
        expect(unset).toEqual([]);
    });
});

describe.skipIf(SAVES === undefined)('the big fights on shared saves', () => {
    /* the saves are from just before the last one or after the end */
    const behind = BOSSES.filter(b => b.id !== 'osmund-saddler');
    const left = (state: GameState): string[] => behind.filter(b => evaluate(isBeaten(b), state) !== 'met').map(b => b.id);

    it('REFOUR-28: every one the story asks for is beaten, and one byte out they aren’t', () => {
        const saves = saveBlocks(SAVES ?? '');
        expect(saves.length).toBeGreaterThan(0);
        const asked = behind.filter(b => !('isOptional' in b)).map(b => b.id);
        for (const save of saves) {
            expect(left(stateOf(save)).filter(id => asked.some(a => a === id))).toEqual([]);
            expect(left(stateOf(save, 1)).length).toBeGreaterThan(0);
        }
    });

    it('REFOUR-29: each one that may be left alone was left alone by somebody who finished', () => {
        const spared = new Set(saveBlocks(SAVES ?? '').flatMap(s => left(stateOf(s))));
        expect([...spared].sort()).toEqual(BOSSES.flatMap(b => ('isOptional' in b ? [b.id] : [])).sort());
    });
});

describe.skipIf(SAVES === undefined)('the medallions’ list on shared saves', () => {
    it('REFOUR-24: every row is a plain yes or no, however far the save is', () => {
        const saves = saveBlocks(SAVES ?? '');
        expect(saves.length).toBeGreaterThan(0);
        const entries = collectibles.find(c => c.id === 'medallions')?.entries ?? [];
        expect(entries).toHaveLength(15);
        const unknown = saves.map(save => entries.filter(e => collectibleRowStatus(e, stateOf(save)) === 'untracked').length);
        expect(unknown).toEqual(saves.map(() => 0));
    });
});

describe.skipIf(SAVES === undefined || inputs.length < 2)('shared saves', () => {
    it(
        'REFOUR-11, REFOUR-13, REFOUR-14: name their room, put the player at the desk they saved on, and mark things taken only in rooms entered',
        () => {
            const saves = saveBlocks(SAVES ?? '');
            expect(saves.length).toBeGreaterThan(0);
            const maps = mapsOf();
            const strays = (state: GameState): number => [...maps].filter(([id]) => state.flags[enteredFlag(parseInt(id.slice(1), 16))] === false).reduce((n, [, m]) => n + takenIn(state, pinsOf(m)), 0);
            const all = (state: GameState): number => [...maps.values()].reduce((n, m) => n + takenIn(state, pinsOf(m)), 0);
            const desks: { away: number; round: number }[] = [];
            for (const save of saves) {
                const state = stateOf(save);
                expect(state.phase).toBe('in_stage');
                expect(state.counters?.['health']).toBeLessThanOrEqual(state.counters?.['healthMax'] ?? 0);
                expect(all(state)).toBeGreaterThan(0);
                expect(strays(state)).toBe(0);
                /* the control: one byte out, the marks lie elsewhere */
                expect(all(stateOf(save, 1))).not.toBe(all(state));
                const map = maps.get(state.locationId);
                if (!map) continue;
                /* the map the core shows him, the desk on it; a save made as the game ends has none in its room */
                const { layerId } = selectMapLayer(map, state.position, null, 0);
                const layer = map.layers.find(l => l.id === layerId);
                if (!layer) throw new Error('no map of the room is his');
                const isDesk = (p: MapLandmark): boolean => p.category === 'typewriters';
                const here = layer.landmarks.filter(isDesk);
                expect(here.length > 0).toBe(pinsOf(map).some(isDesk));
                for (const pin of here) desks.push(fromPlayer(layer, pin, state));
            }
            expect(desks.length).toBeGreaterThan(0);
            for (const desk of desks) {
                expect(desk.away).toBeLessThan(AT_THE_DESK);
                expect(desk.round).toBeLessThan(45);
            }
        },
        TIMEOUT_MS,
    );
});
