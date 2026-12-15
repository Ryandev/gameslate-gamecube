import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { findActorByName, TWW_ACTORS, TWW_COLLECTIBLE_PROCS } from './actors.js';

describe('the actor table', () => {
    it('finds an enemy and a character by the object name that spawns them, and nothing for other actors', () => {
        expect(findActorByName('Bk')).toMatchObject({ label: 'Bokoblin', kind: 'enemy' });
        expect(findActorByName('Ls1')).toMatchObject({ label: 'Aryll', kind: 'npc' });
        expect(findActorByName('kusax7')).toBeUndefined();
        expect(findActorByName('takara')).toBeUndefined();
    });

    it('names each object once, and every entry has a label', () => {
        const names = [...TWW_ACTORS.values()].flatMap(a => a.names);
        expect(new Set(names).size).toBe(names.length);
        for (const a of TWW_ACTORS.values()) expect(a.label.trim()).not.toBe('');
    });
});

/* the decomp's own words for each id: its process numbers, its stage's object names, and the
 * heading each actor file opens with. Needs zeldaret/tww (TWW_DECOMP in .env.local). */
const decomp = findLocalEnv('TWW_DECOMP');
describe.runIf(decomp)('against the decomp', () => {
    const read = (file: string) => fs.readFileSync(path.join(decomp ?? '', file), 'utf8');
    const procNo = new Map<string, number>();
    const objects = new Map<string, number>();
    const kinds = new Map<number, string>();

    it('reads its process numbers, object names and headings', () => {
        for (const m of read('include/f_pc/f_pc_name.h').matchAll(/\/\* (0x[0-9A-F]+) \*\/ (fpcNm_\w+_e)/g)) {
            procNo.set(m[2] ?? '', Number(m[1]));
            /* an actor file with no heading: a character by its process name */
            if (m[2]?.startsWith('fpcNm_NPC_')) kinds.set(Number(m[1]), 'npc');
        }
        for (const m of read('src/d/d_stage.cpp').matchAll(/OBJNAME\("([^"]+)", (fpcNm_\w+_e),/g))
            objects.set(m[1] ?? '', procNo.get(m[2] ?? '') ?? -1);
        const dir = 'src/d/actor';
        for (const f of fs.readdirSync(path.join(decomp ?? '', dir))) {
            const src = read(path.join(dir, f));
            const heading = src.split('\n').slice(1, 4).find(l => /^ \* [A-Z]/.test(l)) ?? '';
            if (!heading) continue;
            /* Medli, Makar and the Servants of the Tower, characters Link can also steer, are "Player" */
            const kind = /^ \* (Enemy|Mini-Boss|Boss) - /.test(heading) ? 'enemy' : /^ \* (NPC|Player) - /.test(heading) ? 'npc' : 'other';
            for (const m of src.matchAll(/Proc Name\s*\*\/\s*(fpcNm_\w+_e)/g)) kinds.set(procNo.get(m[1] ?? '') ?? -1, kind);
        }
        expect(objects.size).toBeGreaterThan(0);
    });

    it.each([...TWW_ACTORS].map(([proc, a]) => [proc.toString(16), proc, a] as const))(
        'process 0x%s is what the decomp says: its kind, and the names that spawn it',
        (_, proc, actor) => {
            expect(kinds.get(proc)).toBe(actor.kind);
            expect([...objects].filter(([, p]) => p === proc).map(([n]) => n).sort()).toEqual([...actor.names].sort());
        },
    );

    it.each(Object.entries(TWW_COLLECTIBLE_PROCS))("the %s's names spawn its process", (_, { proc, names }) => {
        for (const name of names) expect(objects.get(name), name).toBe(proc);
        /* and no other name does */
        expect([...objects].filter(([, p]) => p === proc).map(([n]) => n).sort()).toEqual([...names].sort());
    });
});
