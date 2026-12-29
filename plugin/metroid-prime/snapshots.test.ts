import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { fakePrimeMemory } from './fixtures/fake-prime.js';
import { primeState, readPrimeRaw } from './source.js';
import { readRooms } from './tools/area-map.js';
import { openPak } from './tools/pak.js';
import { findPrimeWorld } from './worlds.js';

/*
 * Memory dumps of headless runs (PRIME_SNAPSHOTS), each beside what the game's own screen showed at
 * that moment, read off a screenshot by hand: the HUD's numbers, and the room the map screen names,
 * which the disc's room list turns back into the number the source read. Nothing here is the dumps'.
 */
const DIR = findLocalEnv('PRIME_SNAPSHOTS');
const DISC = findLocalEnv('PRIME_DISC');
const SeenSchema = z
    .object({
        world: z.string(),
        room: z.string().optional(),
        counters: z.record(z.string(), z.number()),
        inventoryLacks: z.array(z.string()).default([]),
    })
    .strict();
const names = DIR ? fs.readdirSync(DIR).flatMap(f => (f.endsWith('.seen.json') ? [f.slice(0, -'.seen.json'.length)] : [])) : [];

describe.runIf(DIR && DISC)('against the screen', () => {
    it('has dumps to check', () => expect(names.length).toBeGreaterThan(0));

    it.each(names)('%s', name => {
        const seen = SeenSchema.parse(JSON.parse(fs.readFileSync(path.join(DIR ?? '', `${name}.seen.json`), 'utf8')));
        const raw = readPrimeRaw(fakePrimeMemory(new Uint8Array(fs.readFileSync(path.join(DIR ?? '', `${name}.bin`)))));
        if (!raw || raw === 'no-game') throw new Error('no game in the dump');
        const state = primeState(raw, 1);
        expect(state.phase).toBe('in_stage');
        expect(findPrimeWorld(raw.mlvl)?.name).toBe(seen.world);
        expect(state.counters).toMatchObject(seen.counters);
        for (const item of seen.inventoryLacks) expect(state.inventory).not.toContain(item);
        if (seen.room === undefined) return;
        const world = findPrimeWorld(raw.mlvl);
        if (!world) throw new Error('no world');
        const fd = fs.openSync(DISC ?? '', 'r');
        const disc = openGcDisc({
            name: 'prime.iso',
            size: fs.fstatSync(fd).size,
            read: (offset, length) => {
                const out = new Uint8Array(length);
                fs.readSync(fd, out, 0, length, offset);
                return out;
            },
        });
        const rooms = readRooms(openPak(disc.read(world.pak)), world);
        fs.closeSync(fd);
        const room = rooms.find(r => r.index === state.position?.roomId);
        expect(room?.name).toBe(seen.room);
        /* and Samus stands inside that room's own drawing */
        const xs = room?.surfaces.flatMap(s => s.triangles.flat().map(p => p[0])) ?? [];
        const zs = room?.surfaces.flatMap(s => s.triangles.flat().map(p => p[2])) ?? [];
        expect(state.position?.x).toBeGreaterThan(Math.min(...xs));
        expect(state.position?.x).toBeLessThan(Math.max(...xs));
        expect(state.position?.z).toBeGreaterThan(Math.min(...zs));
        expect(state.position?.z).toBeLessThan(Math.max(...zs));
    }, 60_000);
});
