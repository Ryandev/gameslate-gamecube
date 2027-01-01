import fs from 'node:fs';
import path from 'node:path';
import { ActorNotesFileSchema, CollectibleEntrySchema, evaluate, guard } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { BUILD_TIMEOUT_MS, DISC, openDisc } from '../fixtures/disc.js';
import { fakePrime2Memory } from '../fixtures/fake-prime2.js';
import { CREATURES } from '../guide/creatures.js';
import { toldByBook, type BookWorld } from '../../metroid/fixtures/told-by-book.js';
import { PRIME2_UPGRADES } from '../items.js';
import { catalogue } from '../pack.js';
import { LOG_COUNT, prime2State, readPrime2Raw, SCAN_COUNT, visitedSet } from '../source.js';
import { PRIME2_WORLDS } from '../worlds.js';
import { withMetroidModule } from '../../testing/wasm.js';
import { buildCreatures, logBookRows } from './book.js';
import { readLog, readScans } from './log.js';
import { readRooms } from './area-map.js';
import { readObjects, switchesIn } from './script.js';
import { openPrime2Pak, parseMlvl } from './world-files.js';

/* The log book on the player's own disc image, and against the games in the memory dumps. Shapes only, never the disc's numbers. */
withMetroidModule();

const DIR = findLocalEnv('PRIME2_SNAPSHOTS');
const dumps = DIR ? fs.readdirSync(DIR).filter(f => f.endsWith('.seen.json')).map(f => f.replace('.seen.json', '.bin')) : [];

describe.runIf(DISC)('the log book on the disc', () => {
    const disc = openDisc.bind(undefined);
    const named = () => { const d = disc(); return PRIME2_WORLDS.map(world => ({ world, rooms: readRooms(openPrime2Pak(d.open(world.pak)), world) })); };

    it('PRIME-28, ECHOES-28: has as many scans as the game counts, each with a place of its own in the save’s list', { timeout: BUILD_TIMEOUT_MS }, () => {
        const scans = [...readScans(disc()).values()];
        expect(scans).toHaveLength(LOG_COUNT);
        expect(new Set(scans.map(s => s.place)).size).toBe(LOG_COUNT);
        expect(Math.max(...scans.map(s => s.place))).toBeLessThan(SCAN_COUNT);
    });

    it('PRIME-28, ECHOES-28: the guide tells of every creature in it once', { timeout: BUILD_TIMEOUT_MS }, () => {
        const keys = new Set(readLog(disc()).flatMap(e => (e.group === 'creatures' ? [e.key] : [])));
        const told = CREATURES.flatMap(w => w.of);
        expect([...told].sort()).toEqual([...keys].sort());
    });

    it('PRIME-28, ECHOES-28: every creature has a page that says how and where, and each picture named is drawn', { timeout: BUILD_TIMEOUT_MS }, () => {
        const made = buildCreatures(disc(), named());
        const [notes] = made;
        if (notes?.kind !== 'notes') return expect.unreachable('no pages');
        const { actors } = ActorNotesFileSchema.parse(JSON.parse(notes.json));
        const pages = Object.values(actors);
        expect(pages).toHaveLength(CREATURES.length);
        for (const p of pages) {
            expect(p.where?.length, p.name).toBeGreaterThan(0);
            expect(p.where?.join(), p.name).not.toMatch(/undefined|: $|, ,/);
            expect(p.tip, p.name).toBeTruthy();
        }
        const drawn = made.flatMap(m => (m.kind === 'image' ? [m] : []));
        expect(pages.filter(p => !p.picture).map(p => p.name), 'pages with no picture').toEqual([]);
        expect(drawn.map(m => m.id).sort()).toEqual(pages.flatMap(p => p.picture ?? []).sort());
        for (const m of drawn) expect(m.pixels.some((n, i) => i % 4 === 3 && n > 0), m.id).toBe(true);
        /* a step of the story shows a boss by its page */
        const shown = (catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps).flatMap(s => s.shows ?? []).flatMap(s => ('actor' in s ? [s.actor] : []));
        expect(shown.length).toBeGreaterThan(0);
        for (const id of shown) expect(actors[id]?.picture, id).toBeTruthy();
    });

    it('PRIME-29, ECHOES-29: every scan is on the list, by a name and a room', { timeout: BUILD_TIMEOUT_MS }, () => {
        const rows = logBookRows(disc(), named()).map(r => CollectibleEntrySchema.parse(r));
        expect(rows).toHaveLength(LOG_COUNT);
        expect(new Set(rows.map(r => r.id)).size).toBe(LOG_COUNT);
        for (const r of rows) expect(r.where, r.name).not.toMatch(/undefined|in \.|: \./);
    });

    it('ECHOES-11: no page and no row tells of what comes after the room she has met it in', { timeout: BUILD_TIMEOUT_MS }, () => {
        const worlds = named();
        const [notes] = buildCreatures(disc(), worlds);
        if (notes?.kind !== 'notes') return expect.unreachable('no pages');
        const pages = Object.values(ActorNotesFileSchema.parse(JSON.parse(notes.json)).actors);
        const order: readonly string[] = PRIME2_WORLDS.map(w => w.id);
        const inOrder = order.map((id): BookWorld => {
            const found = worlds.find(w => w.world.id === id);
            guard(found !== undefined, `no world ${id}`);
            return { visited: visitedSet(found.world.id), name: found.world.name, darkName: found.world.darkName, rooms: found.rooms };
        });
        expect(toldByBook({ pages, rows: logBookRows(disc(), worlds) }, inOrder, PRIME2_UPGRADES.map(i => i.name))).toEqual([]);
    });

    it('ECHOES-29: every scan the game takes away for good says so, by every switch of the disc', { timeout: BUILD_TIMEOUT_MS }, () => {
        const log = readLog(disc());
        const rows = new Map(logBookRows(disc(), named()).map(r => [r.id, r.where]));
        for (const e of log.filter(e => e.goes)) expect(rows.get(`log-${e.place}`), e.key).toMatch(/scan it when you see it|Scan it in the fight|Best scanned in the fight|no way back/);
        const goes = (key: string) => log.find(e => e.group === 'creatures' && e.key === key)?.goes;
        for (const key of ['Shredder', 'Dark Shredder', 'GF Turret', 'Manned Turret', 'Crystallite', 'Dark Splitter', 'Dark Splitter Head']) expect(goes(key), key).toBe(true);
        /* bosses, by the same look; and what is there for good, or comes back */
        for (const key of ['Jump Guardian', 'Grapple Guardian', 'Digital Guardian 1']) expect(goes(key), key).toBe(true);
        for (const key of ['Kralee', 'War Wasp', 'Dark Trooper']) expect(goes(key), key).toBe(false);
    });

    it('ECHOES-29: knows the room of every switch, or that no world of the disc has it', { timeout: BUILD_TIMEOUT_MS }, () => {
        const ours = new Set<number>();
        const switches = PRIME2_WORLDS.flatMap(world => {
            const pak = openPrime2Pak(disc().open(world.pak));
            const { rooms } = parseMlvl(pak.read('MLVL', world.mlvl));
            for (const r of rooms) {
                expect(ours.has(r.key), `${world.id}: two rooms of one key`).toBe(false);
                ours.add(r.key);
            }
            return rooms.flatMap(r => switchesIn(readObjects(pak.open('MREA', r.areaId))));
        });
        expect(switches.length).toBeGreaterThan(50);
        const lost = [...new Set(switches.map(s => s.room).filter(key => !ours.has(key)))];
        /* every other world on the disc, the menus' and those for several players too */
        const others = [...disc().files.keys()].filter(f => /\.pak$/i.test(f)).flatMap(f => {
            const pak = openPrime2Pak(disc().open(f));
            return pak.ids('MLVL').flatMap(id => parseMlvl(pak.read('MLVL', id)).rooms.map(r => r.key));
        });
        expect(others.length).toBeGreaterThan(ours.size);
        expect(lost.filter(key => others.includes(key))).toEqual([]);
        expect(lost).toHaveLength(7);
    });

    describe.runIf(DIR)('against a game in memory', () => {
        it('has dumps to check', () => expect(dumps.length).toBeGreaterThan(0));

        it('PRIME-29, ECHOES-29: as many rows tick as the game itself counts', { timeout: BUILD_TIMEOUT_MS }, () => {
            const rows = logBookRows(disc(), named());
            const counts = new Set<number>();
            for (const name of dumps) {
                const raw = readPrime2Raw(fakePrime2Memory(new Uint8Array(fs.readFileSync(path.join(DIR ?? '', name)))));
                if (!raw || raw === 'no-game') continue;
                const state = prime2State(raw, 1);
                if (!state.counters) continue;
                const ticked = rows.filter(r => r.collectedBy && evaluate(r.collectedBy, state) === 'met').length;
                expect(ticked, name).toBe(state.counters['logBook']);
                counts.add(ticked);
            }
            expect(Math.max(...counts)).toBeGreaterThan(0);
        });
    });
});
