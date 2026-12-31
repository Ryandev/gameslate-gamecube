import fs from 'node:fs';
import path from 'node:path';
import { evaluate } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { fakePrimeMemory } from './fixtures/fake-prime.js';
import { allPickups, namePickup, takenWhen } from './pickups.js';
import { primeState, readPrimeRaw } from './source.js';
import { readRooms } from './tools/area-map.js';
import { openPrimePak } from './tools/pak.js';
import { findPrimeWorld, PRIME_WORLDS } from './worlds.js';

/*
 * Memory dumps of headless runs (PRIME_SNAPSHOTS), each beside what the game's own screen showed at
 * that moment, read off a screenshot by hand: the HUD's numbers, and the room the map screen names,
 * which the disc's room list turns back into the number the source read. Nothing here is the dumps'.
 */
/* a new game starts with items of its own, lost with the frigate */
const FRIGATE = 0x158efe17;
const DIR = findLocalEnv('PRIME_SNAPSHOTS');
const DISC = findLocalEnv('PRIME_DISC');
const SeenSchema = z
    .object({
        world: z.string(),
        room: z.string().optional(),
        counters: z.record(z.string(), z.number()),
        inventoryLacks: z.array(z.string()).default([]),
        /* what the game said Samus picked up, in the same run, since an earlier dump */
        took: z.object({ name: z.string(), since: z.string() }).optional(),
    })
    .strict();
const names = DIR ? fs.readdirSync(DIR).flatMap(f => (f.endsWith('.seen.json') ? [f.slice(0, -'.seen.json'.length)] : [])) : [];

const readDump = (name: string) => readPrimeRaw(fakePrimeMemory(new Uint8Array(fs.readFileSync(path.join(DIR ?? '', `${name}.bin`)))));
const readSeen = (name: string) => SeenSchema.parse(JSON.parse(fs.readFileSync(path.join(DIR ?? '', `${name}.seen.json`), 'utf8')));
/* what the pins and the checklists tick */
const tickedIn = (name: string) => {
    const raw = readDump(name);
    if (!raw || raw === 'no-game') throw new Error(`no game in ${name}`);
    const state = primeState(raw, 1);
    return allPickups().filter(({ worldId, pickup }) => evaluate(takenWhen(worldId, pickup), state) === 'met');
};

describe.runIf(DIR && DISC)('against the screen', () => {
    it('has dumps to check', () => expect(names.length).toBeGreaterThan(0));

    it.each(names)('%s', name => {
        const seen = readSeen(name);
        const raw = readDump(name);
        if (!raw || raw === 'no-game') throw new Error('no game in the dump');
        const state = primeState(raw, 1);
        expect(state.phase).toBe('in_stage');
        expect(findPrimeWorld(raw.mlvl)?.name).toBe(seen.world);
        expect(state.counters).toMatchObject(seen.counters);
        /* two of the game's own books agree: the relays of the pickups taken, and what they gave */
        if (raw.mlvl !== FRIGATE) {
            const c = state.counters ?? {};
            expect(c['energyMax']).toBe((c['energyTanks'] ?? 0) * 100 + 99);
            expect(c['missilesMax']).toBe((c['missileExpansions'] ?? 0) * 5 + (state.inventory?.includes('missile-launcher') ? 5 : 0));
            expect(c['artifacts']).toBe(state.inventory?.filter(i => i.startsWith('artifact-of-')).length);
            const upgrades = allPickups().filter(({ pickup }) => namePickup(pickup).kind === 'upgrades');
            for (const { worldId, pickup } of upgrades)
                expect(evaluate(takenWhen(worldId, pickup), state) === 'met', namePickup(pickup).name).toBe(state.inventory?.includes(namePickup(pickup).itemId ?? ''));
        }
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
        const rooms = readRooms(openPrimePak(disc.open(world.pak)), world);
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

    it.each(names.filter(n => readSeen(n).took))('%s: the one pickup taken is the one that ticks', name => {
        const { took, world } = readSeen(name);
        if (!took) throw new Error('nothing taken');
        const before = tickedIn(took.since);
        const after = tickedIn(name);
        const fresh = after.filter(a => !before.some(b => b.pickup === a.pickup));
        expect(before.filter(b => !after.some(a => a.pickup === b.pickup))).toEqual([]);
        expect(fresh.map(f => `${PRIME_WORLDS.find(w => w.id === f.worldId)?.name ?? ''}: ${namePickup(f.pickup).name}`)).toEqual([`${world}: ${took.name}`]);
    });
});
