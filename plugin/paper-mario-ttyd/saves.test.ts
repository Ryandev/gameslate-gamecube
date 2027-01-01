import fs from 'node:fs';
import path from 'node:path';
import { ActorNotesFileSchema, Bytes, CollectibleEntrySchema, evaluate, type GameState, type InputFile, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { withRoomModule } from '../testing/wasm.js';
import { TTYD_OFFSETS as O } from './addresses.js';
import { fakeTtydMem1, fakeTtydMemory } from './fixtures/fake-ttyd.js';
import { FLAG_BYTES, flagSet } from './flags.js';
import { REACHED_AT } from './guide/reached.js';
import { STAR_TAKEN } from './guide/story.js';
import { STORY_PARTS } from './guide/story-steps.js';
import { TROUBLES, troubleMissions } from './guide/troubles.js';
import { BADGES, costOf, CRYSTAL_STARS, ITEMS, KEY_ITEMS } from './items.js';
import { ttydPack } from './pack.js';
import { ROOMS } from './rooms.js';
import { readTtydRaw, ttydState } from './source.js';
import { ttydExtractor } from './tools/assets.js';
import { LIST_SIZES } from './tools/lists.js';
import { readItems, readText } from './tools/names.js';

/*
 * The player's own disc (TTYD_DISC), every room of it, and shared saves (TTYD_SAVES, a folder of
 * .gci files) laid in made-up memory and read by the pack's own reader. A save holds the game's
 * two blocks word for word, and where Mario stood, so it shows whether the reads are laid out
 * right; it can't show that a running game keeps them where addresses.ts says.
 */
const DISC = findLocalEnv('TTYD_DISC');
const SAVES = findLocalEnv('TTYD_SAVES');
const TIMEOUT_MS = 30 * 60_000;

/* the shared texture reader unpacks most of the disc's textures there */
withRoomModule();

/* the US version's, and the European one's, whose saves are laid out alike */
const IDS = ['G8ME01', 'G8MP01'];
const FILE_HEADER = 64;
const SLOTS_AT = 0x2000;
const SLOT_BYTES = 0x4000;
const SUM_BYTES = 0x2260;
const SUM_AT = 0x3ff8;
const SAVE_AT = 8;
const POUCH_AT = 0x13e0;
const SAVED_PLACE = 0x11d4;
/* Mario hits the block from right under it, and it hangs a little over his head */
const UNDER_THE_BLOCK = 65;
/* what no place in a room gives: one is won at a counter, the others come from people and shelves */
const STAR_PIECES_FROM_PEOPLE = 5;
const SHINES_FROM_PEOPLE = 1;

/* the step the story has reached when each area can first be walked to, from the game's own list */
const OPENS: Readonly<Record<string, number>> = {
    hei: 23, nok: 26, gon: 35, win: 71, mri: 74, tou: 127, usu: 178, gra: 184, jin: 193, muj: 232, dou: 243, eki: 310, pik: 334, bom: 352, moo: 358, aji: 361, las: 382,
};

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

/** Every slot in use in the folder's saves, each once its own sum agrees. */
function slotsOf(folder: string): Uint8Array[] {
    return fs.readdirSync(folder).sort().flatMap(name => {
        const file = fs.readFileSync(path.join(folder, name));
        const at = IDS.map(id => file.indexOf(id)).find(i => i >= 0);
        if (at === undefined) return [];
        const slots = Array.from({ length: 4 }, (_, i) => file.subarray(at + FILE_HEADER + SLOTS_AT + i * SLOT_BYTES).subarray(0, SLOT_BYTES));
        return slots
            .filter(s => s.length === SLOT_BYTES && s.readUInt16BE(0) === 0 && s.subarray(0, SUM_BYTES).reduce((n, v) => n + v, 0) === s.readUInt32BE(SUM_AT))
            .map(s => new Uint8Array(s));
    });
}

/** The state the pack makes of a save; `off` reads its flags that many bytes out. */
function stateOf(slot: Uint8Array, off = 0): GameState {
    const block = slot.slice(SAVE_AT, SAVE_AT + O.s_end);
    if (off !== 0) block.set(slot.slice(SAVE_AT + O.s_flags + off, SAVE_AT + O.s_flags + off + FLAG_BYTES), O.s_flags);
    const at = [0, 4, 8].map(i => new Bytes(slot).readFloatBE(SAVE_AT + SAVED_PLACE + i));
    const raw = readTtydRaw(fakeTtydMemory(fakeTtydMem1({ save: block, pouch: slot.slice(POUCH_AT, POUCH_AT + O.c_end), at: [at[0] ?? 0, at[1] ?? 0, at[2] ?? 0] })));
    if (!raw) throw new Error('the reader takes nothing from the save');
    return ttydState(raw, 1);
}

const storyOf = (slot: Uint8Array): number => new Bytes(slot).readInt32BE(SAVE_AT + O.s_story);
const met = (pins: readonly MapLandmark[], state: GameState): MapLandmark[] => pins.filter(p => p.collectedBy && evaluate(p.collectedBy, state) === 'met');

describe.skipIf(DISC === undefined)('the player’s own disc', { timeout: TIMEOUT_MS }, () => {
    const layers = new Map<string, MapLayer>();
    beforeAll(() => {
        const disc = [imageOf(DISC ?? '')];
        for (const { id } of ROOMS) {
            const place = ttydExtractor().buildAsset(`map.${id}`, disc).find(o => o.kind === 'location');
            const layer = place?.kind === 'location' ? place.location.map?.layers[0] : undefined;
            if (layer) layers.set(id, layer);
        }
    }, TIMEOUT_MS);
    const noteOf = (id: string): unknown => {
        const note = ttydExtractor().buildAsset(id, [imageOf(DISC ?? '')]).find(o => o.kind === 'notes');
        return note?.kind === 'notes' ? JSON.parse(note.json) : undefined;
    };
    const pins = (): MapLandmark[] => [...layers.values()].flatMap(l => l.landmarks).filter(p => p.kind !== 'calibration');

    it('TTYD-01, TTYD-04: makes a map of every room', () => {
        expect([...layers.keys()]).toEqual(ROOMS.map(r => r.id));
    });

    it('TTYD-06: marks every Star Piece and Shine Sprite that lies in a place', () => {
        const count = (kind: string): number => pins().filter(p => p.category === kind).length;
        expect(count('stars')).toBe(100 - STAR_PIECES_FROM_PEOPLE);
        expect(count('shines')).toBe(42 - SHINES_FROM_PEOPLE);
    });

    it('TTYD-27: lists all hundred Star Pieces and all forty-two Shine Sprites, each once, and every dish with how it is made', () => {
        const lists = z.record(z.string(), z.array(CollectibleEntrySchema)).parse(noteOf('lists'));
        for (const [key, count] of Object.entries(LIST_SIZES)) {
            const rows = lists[key] ?? [];
            expect(rows).toHaveLength(count);
            expect(new Set(rows.map(r => JSON.stringify(r.collectedBy))).size).toBe(count);
        }
        expect(lists['recipes']?.every(r => r.where?.startsWith('Made '))).toBe(true);
    });

    it('TTYD-28: has a card with a place and words for each foe of the log', () => {
        const cards = Object.values(ActorNotesFileSchema.parse(noteOf('foes')).actors);
        expect(cards.length).toBeGreaterThan(120);
        expect(cards.filter(c => !c.name || !c.tip || !c.where || !c.stats?.length)).toEqual([]);
    });

    it('TTYD-23: has a picture for each thing the pack lists, whose names and Badge Points are the disc’s', () => {
        const pictures = new Set(ttydExtractor().buildAsset('icons', [imageOf(DISC ?? '')]).flatMap(o => (o.kind === 'image' ? [o.id] : [])));
        expect(ttydPack.catalogue.items.filter(i => i.icon && !pictures.has(i.icon)).map(i => i.id)).toEqual([]);
        const image = imageOf(DISC ?? '');
        const text = readText(openGcDisc(image), image);
        const items = readItems(text);
        const plain = (name: string): string => name.replace(/[’'“”"]/g, '');
        expect([...ITEMS, ...KEY_ITEMS, ...CRYSTAL_STARS, ...BADGES].filter(i => plain(items[i.no]?.name ?? '') !== plain(i.name)).map(i => i.name)).toEqual([]);
        /* the item table's own cost, a byte in each record */
        expect(BADGES.filter(b => text.program.u32(0x803108a8 + b.no * 0x28 + 0x1c) >>> 24 !== costOf(b)).map(b => b.name)).toEqual([]);
    });

    it('TTYD-20: every step’s pin is in its room', () => {
        const wrong = STORY_PARTS.flatMap(p => p.steps).filter(s => s.pin && !layers.get(s.room ?? '')?.landmarks.some(l => l.id === s.pin));
        expect(wrong.map(s => s.title)).toEqual([]);
        /* a step's own flag is its pin's, and its pin is there while it is Next */
        const pinned = STORY_PARTS.flatMap(p => p.steps).flatMap(s => layers.get(s.room ?? '')?.landmarks.filter(l => l.id === s.pin).map(pin => ({ s, pin })) ?? []);
        expect(pinned.filter(({ s, pin }) => s.flag !== undefined && JSON.stringify(pin.collectedBy) !== JSON.stringify(flagSet(s.flag))).map(({ s }) => s.title)).toEqual([]);
        expect(pinned.filter(({ pin }) => pin.hiddenWhen).map(({ s, pin }) => [s.done, pin.hiddenWhen])).toEqual([[277, { not: { all: [{ counter: 'story', gte: 274 }] } }]]);
        const spots = TROUBLES.flatMap(t => (t.pin ? [t.pin] : []));
        expect(spots.filter(p => !layers.get(p.room)?.landmarks.some(l => l.id === p.id))).toEqual([]);
    });

    it('TTYD-06, TTYD-07: marks nothing only a job keeps track of, and a job’s reward only once the job is done', () => {
        const JOB = Array.from({ length: 17 }, (_, i) => JSON.stringify(flagSet(5405 + i)));
        expect(pins().filter(p => JOB.includes(JSON.stringify(p.collectedBy))).map(p => p.label)).toEqual([]);
        expect(pins().filter(p => ['House Key', 'Wedding Ring'].includes(p.label)).length).toBe(1);
        const waitsFor = (done: number): string[] => [...layers].filter(([, l]) => l.landmarks.some(p => JSON.stringify(p.hiddenWhen) === JSON.stringify({ not: { all: [flagSet(done)] } }))).map(([id]) => id);
        const rewards = Array.from({ length: 30 }, (_, i) => [i + 1, waitsFor(5375 + i)] as const).filter(([, rooms]) => rooms.length > 0);
        expect(rewards).toEqual([[8, ['nok_01']], [16, ['gor_01']], [18, ['gor_01']], [20, ['usu_01']], [21, ['dou_04']], [24, ['tou_01']], [27, ['pik_01']], [30, ['bom_02']]]);
    });

    it('TTYD-07: no two pins tick by one flag', () => {
        /* the bosses of one fight fall together, so a room's bosses count as one for each condition they share */
        const flags = [...layers].flatMap(([id, { landmarks }]) => {
            const ticked = (boss: boolean): string[] => landmarks.flatMap(p => (p.collectedBy && (p.category === 'bosses') === boss ? [JSON.stringify(p.collectedBy)] : []));
            return [...ticked(false), ...new Set(ticked(true).map(c => `bosses of ${id}: ${c}`))];
        });
        expect(flags.length).toBeGreaterThan(0);
        expect(flags.filter((c, i) => flags.indexOf(c) !== i)).toEqual([]);
        /* and no thing to pick up ticks with a boss */
        const bosses = new Set(pins().flatMap(p => (p.collectedBy && p.category === 'bosses' ? [JSON.stringify(p.collectedBy)] : [])));
        expect(pins().filter(p => p.category !== 'bosses' && bosses.has(JSON.stringify(p.collectedBy))).map(p => p.label)).toEqual([]);
    });

    it.skipIf(SAVES === undefined)(
        'TTYD-07, TTYD-11, TTYD-12: every shared save stands under the save block it was made at, and marks things found only where its story has been',
        () => {
            const slots = slotsOf(SAVES ?? '');
            expect(slots.length).toBeGreaterThan(0);
            const strays = (slot: Uint8Array, off: number): number => {
                const state = stateOf(slot, off);
                return [...layers].filter(([id]) => storyOf(slot) < (OPENS[id.slice(0, 3)] ?? 0)).reduce((n, [, l]) => n + met(l.landmarks, state).length, 0);
            };
            for (const slot of slots) {
                const state = stateOf(slot);
                expect(state.phase).toBe('in_stage');
                const c = state.counters ?? {};
                expect(c['hp']).toBeLessThanOrEqual(c['hpMax'] ?? 0);
                expect(c['fp']).toBeLessThanOrEqual(c['fpMax'] ?? 0);
                expect(met(pins(), state).length).toBeGreaterThan(0);
                expect(strays(slot, 0)).toBe(0);
                /* nothing was found that isn't there yet, the town's rewards too, which no step of the story opens. The one
                 * exception is the game's own: until its tree bears, it keeps the Keel Mango's flag set (muj_02) */
                const tooSoon = met(pins(), state).filter(p => p.hiddenWhen && evaluate(p.hiddenWhen, state) === 'met').map(p => p.label);
                expect(tooSoon.filter(label => label !== 'Keel Mango'), `${storyOf(slot)}`).toEqual([]);
                const { position } = state;
                const blocks = layers.get(state.locationId)?.landmarks.filter(p => p.category === 'saves') ?? [];
                const away = blocks.map(p => Math.hypot(p.world[0] - (position?.x ?? NaN), p.world[2] - (position?.z ?? NaN)));
                expect(Math.min(...away), state.locationId).toBeLessThan(UNDER_THE_BLOCK);
            }
            /* the control: read four bytes out, the flags mark things in areas the story hasn't opened */
            expect(slots.reduce((n, s) => n + strays(s, 4), 0)).toBeGreaterThan(0);
        },
        TIMEOUT_MS,
    );
});

const OWN_FLAG = /-\d+-\w+-/;
/* while his name is stolen he has no partner at all */
const ALONE = { from: 202, to: 213 };

describe.skipIf(SAVES === undefined)('shared saves, in the story’s order', () => {
    const steps = (ttydPack.catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps);
    const slots = SAVES === undefined ? [] : slotsOf(SAVES).sort((a, b) => storyOf(a) - storyOf(b));

    it('TTYD-20: each has one next step, with all before it done and none after', () => {
        expect(slots.length).toBeGreaterThan(20);
        const nexts = slots.map(slot => {
            const state = stateOf(slot);
            const done = steps.map(s => s.done !== undefined && evaluate(s.done, state) === 'met');
            const next = done.indexOf(false);
            /* only what has a flag of its own may be done ahead of its turn */
            if (next >= 0) expect(steps.slice(next).filter((_, i) => done[next + i]).every(s => OWN_FLAG.test(s.id)), `${storyOf(slot)}`).toBe(true);
            else expect(storyOf(slot)).toBe(405);
            const told = steps[next]?.revealWhen;
            expect(told === undefined || evaluate(told, state) === 'met').toBe(true);
            return next < 0 ? steps.length : next;
        });
        expect(nexts).toEqual([...nexts].sort((a, b) => a - b));
    });

    it('TTYD-22: shows the place each was made in, and no place its story has yet to open', () => {
        const unseen = slots.flatMap(slot => {
            const room = stateOf(slot).locationId;
            const step = REACHED_AT.get(room);
            return step !== undefined && step > storyOf(slot) ? [`${room} at ${storyOf(slot)}`] : [];
        });
        /* some were made just before a place's own scene: there he stands in it, which shows it */
        expect(unseen.length).toBeLessThan(slots.length / 3);
        /* the areas' own first steps are from another list of the game's */
        const early = [...REACHED_AT].filter(([room, step]) => step < (room.startsWith('aji') || room.startsWith('muj_1') ? 0 : (OPENS[room.slice(0, 3)] ?? 0)));
        expect(early).toEqual([]);
    });

    it('TTYD-23: what each has fits its story: partners, stars, Badge Points, and as many found as held', () => {
        for (const slot of slots) {
            const { inventory = [], counters = {} } = stateOf(slot);
            const story = storyOf(slot);
            const where = `${story}`;
            const joined = (partner: string, from: number) => expect(inventory.includes(partner), `${partner} at ${where}`).toBe(story >= from && !(story >= ALONE.from && story < ALONE.to));
            joined('goombella', 9);
            joined('koops', 33);
            joined('bobbery', 241);
            expect(CRYSTAL_STARS.filter(s => inventory.includes(s.id)).length, where).toBe(Object.values(STAR_TAKEN).filter(at => story >= at).length);
            expect(BADGES.filter(b => inventory.includes(`worn-${b.id}`) && !inventory.includes(b.id)), where).toEqual([]);
            expect(counters['bp'], where).toBeLessThanOrEqual(counters['bpMax'] ?? 0);
            /* one was made with a cheat that hands out 999 */
            if ((counters['starPieces'] ?? 0) <= 100) expect(counters['starPiecesFound'], where).toBeGreaterThanOrEqual(counters['starPieces'] ?? 0);
        }
    });

    it('TTYD-21: a trouble is solved only where the board can have had it', () => {
        const wrong = slots.flatMap(slot => {
            const state = stateOf(slot);
            return troubleMissions.filter(m => evaluate(m.done, state) === 'met' && m.when && evaluate(m.when, state) !== 'met').map(m => `${m.id} at ${storyOf(slot)}`);
        });
        expect(wrong).toEqual([]);
        expect(slots.some(slot => troubleMissions.some(m => evaluate(m.done, stateOf(slot)) === 'met'))).toBe(true);
    });
});
