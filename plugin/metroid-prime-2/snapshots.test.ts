import fs from 'node:fs';
import path from 'node:path';
import { evaluate } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { boxOf, pointsOf } from '../metroid/draw.js';
import { withMetroidModule } from '../testing/wasm.js';
import { fakePrime2Memory } from './fixtures/fake-prime2.js';
import { namePickup, pickupsIn, takenWhen } from './pickups.js';
import { prime2State, readPrime2Raw } from './source.js';
import { readRooms } from './tools/area-map.js';
import { openPrime2Pak } from './tools/world-files.js';
import { PRIME2_WORLDS } from './worlds.js';

/*
 * Memory dumps of headless runs (PRIME2_SNAPSHOTS), each beside what the game's own screen showed at
 * that moment, read off a screenshot by hand. Skipped without them.
 */
const DIR = findLocalEnv('PRIME2_SNAPSHOTS');
const DISC = findLocalEnv('PRIME2_DISC');
/* how far the way she faces may be from the way she walked */
const WALK_DEG = 15;
const SeenSchema = z
    .object({
        phase: z.string().default('in_stage'),
        world: z.string().optional(),
        room: z.string().optional(),
        counters: z.record(z.string(), z.number()).default({}),
        inventoryLacks: z.array(z.string()).default([]),
        /* an earlier dump, from which Samus walked straight on to here */
        walkedFrom: z.string().optional(),
    })
    .strict();

const names = DIR ? fs.readdirSync(DIR).flatMap(f => (f.endsWith('.seen.json') ? [f.slice(0, -'.seen.json'.length)] : [])) : [];
const readSeen = (name: string) => SeenSchema.parse(JSON.parse(fs.readFileSync(path.join(DIR ?? '', `${name}.seen.json`), 'utf8')));
const stateIn = (name: string) => {
    const raw = readPrime2Raw(fakePrime2Memory(new Uint8Array(fs.readFileSync(path.join(DIR ?? '', `${name}.bin`)))));
    if (!raw) throw new Error(`no read in ${name}`);
    return prime2State(raw, 1);
};

function roomsOf(worldId: string) {
    const world = PRIME2_WORLDS.find(w => w.id === worldId);
    if (!world) throw new Error(`no world ${worldId}`);
    const fd = fs.openSync(DISC ?? '', 'r');
    const read = (offset: number, length: number) => {
        const out = new Uint8Array(length);
        fs.readSync(fd, out, 0, length, offset);
        return out;
    };
    const rooms = readRooms(openPrime2Pak(openGcDisc({ name: 'prime2.iso', size: fs.fstatSync(fd).size, read }).open(world.pak)), world);
    fs.closeSync(fd);
    return rooms;
}

describe.runIf(DIR && DISC)('against the screen', () => {
    /* a room's box is read off the disc, whose blocks the module unpacks */
    withMetroidModule();
    it('has dumps to check', () => expect(names.length).toBeGreaterThan(0));

    it.each(names)('ECHOES-04: %s', name => {
        const seen = readSeen(name);
        const state = stateIn(name);
        expect(state.phase).toBe(seen.phase);
        if (seen.phase !== 'in_stage') return;
        expect(PRIME2_WORLDS.find(w => w.id === state.locationId)?.name).toBe(seen.world);
        expect(state.counters).toMatchObject(seen.counters);
        for (const item of seen.inventoryLacks) expect(state.inventory).not.toContain(item);
        /* two of the game's own books agree: the relays of the pickups taken, and what they gave */
        expect(state.counters?.['energyMax']).toBe((state.counters?.['energyTanks'] ?? 0) * 100 + 99);
        for (const world of PRIME2_WORLDS)
            for (const pickup of pickupsIn(world.id)) {
                const { kind, name: label, itemId } = namePickup(pickup);
                if (kind === 'upgrades' && evaluate(takenWhen(world.id, pickup), state) === 'met') expect(state.inventory, label).toContain(itemId);
            }
        if (seen.room === undefined) return;
        const room = roomsOf(state.locationId ?? '').find(r => r.index === state.position?.roomId);
        if (!room || !state.position) throw new Error('Samus is in no room of the map');
        expect(room.name).toBe(seen.room);
        const { min, max } = boxOf(pointsOf([room]));
        expect(state.position.x > min[0] && state.position.x < max[0] && state.position.z > min[2] && state.position.z < max[2]).toBe(true);
    }, 60_000);

    it.each(names.filter(n => readSeen(n).walkedFrom))('ECHOES-04: %s: she faces the way she walked', name => {
        const [from, to] = [stateIn(readSeen(name).walkedFrom ?? '').position, stateIn(name).position];
        if (!from || !to) throw new Error('nowhere to walk from');
        expect(Math.hypot(to.x - from.x, to.z - from.z)).toBeGreaterThan(1);
        /* degrees as axes.ts counts them: from the map's +z towards +x */
        const walked = (Math.atan2(to.x - from.x, to.z - from.z) * 180) / Math.PI;
        const off = Math.abs(((walked - (to.headingDeg ?? NaN) + 540) % 360) - 180);
        expect(off).toBeLessThan(WALK_DEG);
    });

});
