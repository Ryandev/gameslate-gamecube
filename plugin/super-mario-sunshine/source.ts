/*! Derived from doldecomp/sms (CC0-1.0): what each field means; the places are addresses.ts' */
import type { GameState } from '@mabelguide/sdk';
import { seqlockSample, type GameMemory, type GamePlugin } from '@mabelguide/sdk/plugin';
import { Mem1Reader, Unread } from '../gamecube/mem1.js';
import { APP_STATE, FILE_STAGE, HEALTH_MAX, NOZZLES, NOZZLE_COUNT, SUNSHINE_OFFSETS as O, SUNSHINE_SYMBOLS, WEARS_TANK } from './addresses.js';
import { enemiesOf, readCreatures, rivalOf, type Creatures } from './foes.js';
import { foundIn } from './found.js';
import { nextFlags } from './guide/next.js';
import { askedCounts } from './guide/missions.js';
import { EPISODE_COUNTER, FLAG_BYTES, FLAG_SET } from './flags.js';
import { ICON, YOSHI_ITEM } from './icons.js';
import { recordsOf, SAVED_NUMBERS } from './results.js';
import { findPlace, SUNSHINE_US_BUILD, SUNSHINE_MENUS_ID } from './stages.js';

export const SUNSHINE_GAME_ID = 'super-mario-sunshine';

const VEC_BYTES = 12;
const WORD_BYTES = 4;
const A_TURN = 0x10000;
const ONLY_ROOM = 0;

export interface SunshineRaw {
    readonly app: number;
    /** the stage and episode the application is in or going to */
    readonly going: readonly [number, number];
    /** the same two of the stage that is running; null until all of it is made */
    readonly running: readonly [number, number] | null;
    /** the save's flags, eight to a byte, the first in the lowest bit; null before a file is open */
    readonly saved: { readonly flags: readonly number[]; readonly lives: number; readonly shines: number; readonly blueCoins: number; readonly coins: number; readonly redCoins: number; readonly numbers: readonly number[] } | null;
    readonly mario: {
        readonly at: readonly [number, number, number];
        /** a turn is 65,536; 0 looks along +z, and it grows towards +x */
        readonly facing: number;
        readonly health: number;
        /** what is in the tank and what it holds; null when he hasn't got it */
        readonly water: readonly [number, number] | null;
        /** the nozzle in use and the one it swaps with; null without the tank */
        readonly nozzles: readonly [number, number] | null;
        /** Yoshi's juice, left and full; null while he isn't ridden */
        readonly juice: readonly [number, number] | null;
    } | null;
    /** the stage's creatures; undefined until it has made them */
    readonly creatures: Creatures | undefined;
}

function readRunning(r: Mem1Reader): SunshineRaw['running'] {
    const director = r.u32(SUNSHINE_SYMBOLS.director);
    if (director === 0 || r.u8(director + O.d_ready) === 0) return null;
    const stage = r.bytes(director + O.d_stage, 2);
    return [stage.readUInt8(0), stage.readUInt8(1)];
}

function readSaved(r: Mem1Reader): SunshineRaw['saved'] {
    const at = r.u32(SUNSHINE_SYMBOLS.flags);
    if (at === 0) return null;
    const block = r.bytes(at, O.f_end);
    return {
        flags: Array.from({ length: FLAG_BYTES }, (_, i) => block.readUInt8(O.f_saved + i)),
        lives: block.readInt32BE(O.f_lives),
        shines: block.readInt32BE(O.f_shines),
        blueCoins: block.readInt32BE(O.f_blueCoins),
        coins: block.readInt32BE(O.f_coins),
        redCoins: block.readInt32BE(O.f_redCoins),
        numbers: Array.from({ length: SAVED_NUMBERS }, (_, i) => block.readInt32BE(O.f_numbers + i * WORD_BYTES)),
    };
}

type Tank = Pick<NonNullable<SunshineRaw['mario']>, 'water' | 'nozzles' | 'juice'>;

/* the game's own gauge shows these two while he is ridden, not the tank's water */
function readJuice(r: Mem1Reader, mario: number): readonly [number, number] {
    const held = r.bytes(r.u32(mario + O.m_yoshi) + O.y_juiceMax, 2 * WORD_BYTES);
    return [held.readInt32BE(O.y_juice - O.y_juiceMax), held.readInt32BE(0)];
}

function readTank(r: Mem1Reader, mario: number): Tank {
    if ((r.u32(mario + O.m_state) & WEARS_TANK) === 0) return { water: null, nozzles: null, juice: null };
    const tank = r.u32(mario + O.m_tank);
    const held = r.bytes(tank + O.t_water, O.t_second - O.t_water + 1);
    const nozzle = held.readUInt8(O.t_nozzle - O.t_water);
    const second = held.readUInt8(O.t_second - O.t_water);
    for (const n of [nozzle, second]) if (n >= NOZZLE_COUNT) throw new Unread(`super-mario-sunshine: there is no nozzle ${n}`);
    const most = r.bytes(r.u32(tank + O.t_nozzles + nozzle * WORD_BYTES) + O.n_waterMax, WORD_BYTES).readInt32BE(0);
    return { water: [held.readInt32BE(0), most], nozzles: [nozzle, second], juice: nozzle === NOZZLES.yoshi ? readJuice(r, mario) : null };
}

function readMario(r: Mem1Reader): SunshineRaw['mario'] {
    const mario = r.u32(SUNSHINE_SYMBOLS.mario);
    if (mario === 0) return null;
    const place = r.bytes(mario + O.m_position, VEC_BYTES);
    return {
        at: [place.readFloatBE(0), place.readFloatBE(4), place.readFloatBE(8)],
        facing: r.bytes(mario + O.m_facing, 2).readUInt16BE(0),
        health: r.bytes(mario + O.m_health, 2).readInt16BE(0),
        ...readTank(r, mario),
    };
}

/** One consistent read of everything the pack decodes; null while memory can't be read. */
export function readSunshineRaw(memory: GameMemory): SunshineRaw | null {
    const r = new Mem1Reader(memory, SUNSHINE_GAME_ID);
    try {
        const sampled = seqlockSample<SunshineRaw>(
            () => r.u32(SUNSHINE_SYMBOLS.retraces),
            () => {
                const app = r.bytes(SUNSHINE_SYMBOLS.application, O.a_episode + 1);
                const state = app.readUInt8(O.a_state);
                /* what the last stage left behind is no stage: its pointers lead to freed memory */
                const running = state === APP_STATE.play ? readRunning(r) : null;
                const played = running !== null && running[0] !== FILE_STAGE;
                return {
                    app: state,
                    going: [app.readUInt8(O.a_stage), app.readUInt8(O.a_episode)],
                    running,
                    saved: running ? readSaved(r) : null,
                    mario: played ? readMario(r) : null,
                    creatures: played ? readCreatures(r) : undefined,
                };
            },
        );
        return sampled?.value ?? null;
    } catch (e) {
        /* a pointer that led nowhere: the game was between two states, so this poll has no sample */
        if (e instanceof Unread) return null;
        throw e;
    }
}

const SWAPPED: ReadonlyMap<number, string> = new Map([[NOZZLES.hover, ICON.hover], [NOZZLES.rocket, ICON.rocket], [NOZZLES.turbo, ICON.turbo]]);

/** What he has on now. On Yoshi the tank's nozzles and its water are out of use, and he has his juice. */
function wornNow(mario: NonNullable<SunshineRaw['mario']>): { inventory: string[]; water: readonly [number, number] | null } {
    const { nozzles, water } = mario;
    if (!nozzles) return { inventory: [], water };
    if (nozzles[0] === NOZZLES.yoshi) return { inventory: [YOSHI_ITEM], water: null };
    const second = SWAPPED.get(nozzles[1]);
    return { inventory: [ICON.squirt, ...(second ? [second] : [])], water };
}

const BEFORE_PLAY: ReadonlySet<number> = new Set([APP_STATE.boot, APP_STATE.logo, APP_STATE.done]);

/* his first fight is a place of its own, whose only scene is the first too */
const PETEY_SLEEPS = 'bianco-hills';

export function sunshineState(raw: SunshineRaw, asOf: number): GameState {
    const nowhere = { provenance: { source: 'ram' as const, asOf }, locationId: SUNSHINE_MENUS_ID, position: null, objectives: {}, flags: {} };
    if (raw.app !== APP_STATE.play) return { phase: BEFORE_PLAY.has(raw.app) ? 'title' : 'menu', ...nowhere };
    const [stage, episode] = raw.running ?? raw.going;
    if (stage === FILE_STAGE) return { phase: 'title', ...nowhere };
    const place = findPlace(stage, episode);
    /* the stages no game reaches have no map */
    if (!place) return { phase: 'menu', ...nowhere };
    const here = { ...nowhere, locationId: place.id };
    const { mario, saved, creatures } = raw;
    if (!raw.running || !mario || !saved) return { phase: 'loading', ...here };
    const [x, y, z] = mario.at;
    const { inventory, water } = wornNow(mario);
    const state: GameState = {
        phase: 'in_stage',
        ...here,
        position: { x, y, z, headingDeg: (mario.facing / A_TURN) * 360, roomId: ONLY_ROOM },
        counters: {
            health: mario.health,
            healthMax: HEALTH_MAX,
            ...(water ? { water: water[0], waterMax: water[1] } : {}),
            ...(mario.juice ? { juice: mario.juice[0], juiceMax: mario.juice[1] } : {}),
            lives: saved.lives,
            shines: saved.shines,
            blueCoins: saved.blueCoins,
            coins: saved.coins,
            redCoins: saved.redCoins,
            [EPISODE_COUNTER]: episode,
            ...foundIn(saved.flags),
            ...askedCounts(place, episode, saved),
            ...recordsOf(saved.numbers),
        },
        inventory,
        flagSets: { [FLAG_SET]: [...saved.flags] },
        ...(creatures ? { enemies: enemiesOf(creatures, { peteyWaits: place.id === PETEY_SLEEPS && episode === 0 }), npcs: rivalOf(creatures) } : {}),
    };
    return { ...state, flags: nextFlags(state, saved.flags) };
}

export const sunshineSource: GamePlugin = {
    gameId: SUNSHINE_GAME_ID,
    stateSchemaVersion: 2,
    capabilities: ['location', 'stats', 'map_2d'],
    supportedBuildIds: new Map([[SUNSHINE_US_BUILD, { region: 'Super Mario Sunshine (US, GMSE01)' }]]),
    executableHints: [],
    createSession: memory => ({
        poll: () => {
            const raw = readSunshineRaw(memory);
            return raw ? sunshineState(raw, Date.now()) : null;
        },
        close: () => undefined,
    }),
};
