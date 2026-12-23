import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { parseDtkSymbols, parseProbeLongs, runProbe } from '../../tools/probes/tww-probe.mjs';
import { HEART_PIECE_SLOTS } from './heart-pieces.js';
import { TWW_CONSTANTS, TWW_OFFSETS, TWW_SIZES, TWW_SYMBOLS } from './addresses.js';

/* the probe's names for addresses.ts's entries: `size_<type>`, `off_<field>`, `const_<name>` */
const SYMBOL_NAMES: Record<keyof typeof TWW_SYMBOLS, string> = {
    g_dComIfG_gameInfo: 'g_dComIfG_gameInfo',
    g_Counter: 'g_Counter',
    mStayNo: 'mStayNo__20dStage_roomControl_c',
    g_fopAcTg_Queue: 'g_fopAcTg_Queue',
    g_env_light: 'g_env_light',
};
const CONSTANT_NAMES: Record<keyof typeof TWW_CONSTANTS, string> = {
    fpcNm_PLAYER_e: 'const_PLAYER',
};

describe('the probe runner', () => {
    it('reads a dtk symbols.txt line, with and without a size', () => {
        const symbols = parseDtkSymbols(
            [
                'g_dComIfG_gameInfo = .bss:0x803C4C08; // type:object size:0x1D1C8 scope:global align:8',
                'lbl_80001234 = .text:0x80001234; // type:label',
                'not a symbol line',
            ].join('\n'),
        );
        expect(symbols.get('g_dComIfG_gameInfo')).toEqual({ address: 0x803c4c08, size: 0x1d1c8 });
        expect(symbols.get('lbl_80001234')).toEqual({ address: 0x80001234, size: null });
        expect(symbols.size).toBe(2);
    });

    it("reads the probe's own constants and skips the headers'", () =>
        expect(
            parseProbeLongs(
                [
                    'OS_SYSTEM_TIME:',
                    '\t.long\t0',
                    'size_dSv_info_c:',
                    '\t.long\t4768',
                    '.Lfunc_end0:',
                    '\t.long\t99',
                    'off_life:',
                    '\t.long\t2',
                ].join('\n'),
            ),
        ).toEqual({ size_dSv_info_c: 4768, off_life: 2 }));
});

/* Needs zeldaret/tww and a PowerPC clang (TWW_DECOMP, TWW_CLANG in .env.local): run it before a
 * change to addresses.ts. The probe compiles in a few seconds; the room is for a loaded machine. */
const PROBE_TIMEOUT_MS = 60_000;
describe.runIf(findLocalEnv('TWW_DECOMP') && findLocalEnv('TWW_CLANG'))('against the decomp', () => {
    it(
        'addresses.ts says what the probe and symbols.txt say',
        () => {
            const { globals, probed } = runProbe();
            for (const [name, at] of Object.entries(TWW_SYMBOLS))
                expect(globals[SYMBOL_NAMES[name as keyof typeof TWW_SYMBOLS]]?.address, name).toBe(at);
            for (const [type, size] of Object.entries(TWW_SIZES))
                expect(probed[`size_${type}`], type).toBe(size);
            for (const [field, off] of Object.entries(TWW_OFFSETS))
                expect(probed[`off_${field}`], field).toBe(off);
            for (const [name, value] of Object.entries(TWW_CONSTANTS))
                expect(probed[CONSTANT_NAMES[name as keyof typeof TWW_CONSTANTS]], name).toBe(value);
            /* the game's struct is as big as the decomp's: the probe packed it as the game does */
            expect(globals['g_dComIfG_gameInfo']?.size).toBe(TWW_SIZES.dComIfG_inf_c);
            expect(globals['g_env_light']?.size).toBe(TWW_SIZES.dScnKy_env_light_c);
        },
        PROBE_TIMEOUT_MS,
    );
});

/* needs only the decomp's sources, no compiler */
describe.runIf(findLocalEnv('TWW_DECOMP'))('the Pieces of Heart someone gives, against the decomp', () => {
    /* include/d/d_save_event_flag.inc's names for the letters a piece of heart comes in */
    it('TWW-55: each letter with a Piece of Heart in it reads the register the decomp names for it', () => {
        const flags = fs.readFileSync(path.join(findLocalEnv('TWW_DECOMP') ?? '', 'include/d/d_save_event_flag.inc'), 'utf8');
        const letters = { 'dragon-roost-mail-sorting': 'BAITOS_MOM', 'dragon-roost-golden-feathers': 'HOSKITS_GIRLFRIEND', 'forest-haven-father-letter': 'KOMALIS_FATHER' };
        const read = [...HEART_PIECE_SLOTS].flatMap(([id, s]) => (s.kind === 'letter' ? [[id, s.byte]] : []));
        const named = Object.entries(letters).map(([id, name]) => [id, Number(new RegExp(`LETTER_${name} = (0x[0-9A-F]+)`).exec(flags)?.[1]) >> 8]);
        expect(Object.fromEntries(read)).toEqual(Object.fromEntries(named));
    });

    /* three givers share one module, so what tells their events apart is the line each says with it */
    it('TWW-55: each of the townsfolk’s pieces reads the event set as its own giver speaks', () => {
        const people = fs.readFileSync(path.join(findLocalEnv('TWW_DECOMP') ?? '', 'src/d/actor/d_a_npc_people.cpp'), 'utf8');
        const lines = { 'windfall-decorate-town': 'l_msg_uo1_1st_talk_fdai', 'windfall-linda-and-anton': 'l_msg_uw2_1st_talk2', 'windfall-windmill-man': 'l_msg_um1_get_item' };
        for (const [id, line] of Object.entries(lines)) {
            const event = new RegExp(`m734 = ${line};\\s*dComIfGs_onEventBit\\(dSv_event_flag_c::UNK_([0-9A-F]{4})\\)`).exec(people)?.[1];
            expect(HEART_PIECE_SLOTS.get(id), id).toEqual({ kind: 'event', no: Number(`0x${event}`) });
        }
    });
});
