import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { TWW_ACTORS } from './actors.js';
import { enemyFight, type TwwFighter } from './enemy-health.js';

const procOf = (label: string): number => {
    const found = [...TWW_ACTORS].find(([, a]) => a.label === label);
    if (!found) throw new Error(`no actor is called ${label}`);
    return found[0];
};
const BOKOBLIN = procOf('Bokoblin');
const NO_PARAM = 0xffffffff;
const METERED = ['Gohma', 'Kalle Demos', 'Gohdan', 'Helmaroc King', 'Jalhalla', 'Molgera'];

const fighter = (procName: number, health: number, maxHealth: number, param = NO_PARAM): TwwFighter => ({ procName, health, maxHealth, param });
/* Gohdan's head is his part 0; any other actor's low bits say nothing here */
const boss = (label: string, health: number, maxHealth: number) => fighter(procOf(label), health, maxHealth, 0xffffff00);

describe("an enemy's health", () => {
    it.each([
        ['whole', 5, 5, { left: 5, full: 5 }],
        ['hurt', 2, 5, { left: 2, full: 5 }],
        ['dead', 0, 5, { left: 0, full: 5 }],
        ['dead past nothing left', -10, 5, { left: 0, full: 5 }],
        ['raised past its full', 20, 5, { left: 5, full: 5 }],
    ])('TWW-64: is what the game counts: %s', (_, health, maxHealth, expected) =>
        expect(enemyFight(fighter(BOKOBLIN, health, maxHealth), false)).toEqual({ health: expected }));

    it.each([
        ['an enemy the game gives none', fighter(procOf('Beamos'), 0, 0)],
        ['one with a count but no full amount', fighter(BOKOBLIN, 5, 0)],
        ["Gohdan's left hand", fighter(procOf('Gohdan'), 2, 4, 0xffffff01)],
        ["Gohdan's right hand", fighter(procOf('Gohdan'), 2, 4, 0xffffff02)],
        ['Ganondorf', fighter(procOf('Ganondorf'), 5, 10)],
        ['a boss his room has not made yet', boss('Gohma', 0, 0)],
    ])('TWW-64: is left out for %s, fight or no fight', (_, a) => {
        expect(enemyFight(a, true)).toEqual({});
        expect(enemyFight(a, false)).toEqual({});
    });
});

describe('the boss being fought', () => {
    it.each(METERED)('TWW-65: %s is the boss, unhurt too, only while the game says the fight is on', label => {
        const health = { left: 10, full: 10 };
        expect(enemyFight(boss(label, 10, 10), true)).toEqual({ health, boss: true });
        expect(enemyFight(boss(label, 10, 10), false)).toEqual({ health });
    });

    it('TWW-65: each of Puppet Ganon’s shapes is the boss once hurt until beaten, not while it waits whole or lies beaten', () => {
        const shapes = [...TWW_ACTORS].filter(([, a]) => a.label === 'Puppet Ganon').map(([proc]) => proc);
        expect(shapes).toHaveLength(3);
        for (const proc of shapes) {
            expect(enemyFight(fighter(proc, 3, 3), false)).toEqual({ health: { left: 3, full: 3 } });
            expect(enemyFight(fighter(proc, 1, 3), false)).toEqual({ health: { left: 1, full: 3 }, boss: true });
            expect(enemyFight(fighter(proc, 0, 3), false)).toEqual({ health: { left: 0, full: 3 } });
        }
    });

    it.each(['Bokoblin', 'Phantom Ganon', 'Molgera Larva', 'Darknut'])('TWW-65: a hurt %s in a boss fight is no boss', label =>
        expect(enemyFight(fighter(procOf(label), 1, 5), true)).toEqual({ health: { left: 1, full: 5 } }));
});

/* needs only the decomp's sources, no compiler */
describe.runIf(findLocalEnv('TWW_DECOMP'))("the game's own meter, in the decomp", () => {
    it('TWW-65: looks for the six bosses named here, and no other', () => {
        const decomp = findLocalEnv('TWW_DECOMP') ?? '';
        const meter = fs.readFileSync(path.join(decomp, 'src/d/d_meter.cpp'), 'utf8');
        const move = meter.slice(meter.indexOf('void dMeter_enemyMove('), meter.indexOf('void dMeter_zakoEnemyMove('));
        const names = fs.readFileSync(path.join(decomp, 'include/f_pc/f_pc_name.h'), 'utf8');
        const procs = [...move.matchAll(/pfVar3 = fopAcM_SearchByName\((fpcNm_\w+)\)/g)].map(m =>
            Number(new RegExp(`(0x[0-9A-F]+) \\*/ ${m[1]},`).exec(names)?.[1]));
        const byNumber = (a: number, b: number) => a - b;
        expect(procs.sort(byNumber)).toEqual(METERED.map(procOf).sort(byNumber));
    });
});
