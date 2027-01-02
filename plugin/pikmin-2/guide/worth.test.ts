import type { CatalogueMission } from '@mabelguide/sdk';
import { expect, it } from 'vitest';
import { CAVE_TREASURES } from '../cave-treasures.js';
import { AREAS } from '../stages.js';
import { GROUND_TREASURES } from '../treasures.js';
import { bigRows, treasuresAt } from './big-ones.js';
import { missions } from './missions.js';
import { BIG_HAVE } from './worth.js';

const row = (id: string): CatalogueMission => missions.find(m => m.id === id) ?? expect.fail(id);
const names = [...GROUND_TREASURES, ...CAVE_TREASURES].map(t => t.name);

it('PIKTWO-82: a treasure’s row says what it is worth, a cave’s how many it has and their worth, and none names one', () => {
    expect(row('treasure-142_unknown').reward).toBe('280 Pokos for the ship.');
    expect(row('treasure-76').reward).toBe('3,000 Pokos for the ship.');
    expect(row('emergence-cave_unknown').reward).toBe('3 treasures, 480 Pokos in all.');
    const due = missions.filter(m => /^(treasure|kit)-/.test(m.id) || AREAS.some(a => a.caves.some(c => m.id.startsWith(c.id))));
    expect(due.filter(m => m.reward === undefined).map(m => m.id)).toEqual([]);
    expect(missions.filter(m => names.some(n => JSON.stringify(m.reward ?? '').includes(n))).map(m => m.id)).toEqual([]);
});

it('PIKTWO-82: a big one’s row says what it has where he is to find it; one that has nothing says nothing', () => {
    expect(row('big_hole-of-beasts_5').reward).toBe('A treasure worth 200 Pokos.');
    /* two of the big ones on one sublevel, and a treasure between them */
    expect(row('big_hole-of-heroes_4').reward).toBe('A treasure worth 1,000 Pokos.');
    expect(row('big_dream-den_14').reward).toBe('5 treasures, 4,010 Pokos in all.');
    expect(row('big-empress').reward).toBe('3 treasures, 380 Pokos in all.');
    expect(bigRows.filter(m => m.reward === undefined).map(m => m.id)).toEqual(['big_valley-of-repose_some_days', 'big_awakening-wood', 'big_perplexing-pool_some_days']);
    /* each is a treasure the pack knows, and one a creature has */
    const known = new Set([...GROUND_TREASURES, ...CAVE_TREASURES.filter(t => t.held)].map(t => t.id));
    expect(Object.values(BIG_HAVE).flatMap(has => Object.keys(has)).filter(id => !known.has(id))).toEqual([]);
    const levels = [1, 2, 3, 4, 5];
    expect(treasuresAt('waterwraith', 'submerged-castle', levels)).toEqual(['kit-3']);
});

it('PIKTWO-83: what the game counts shows how far it is: the debt and every cave', () => {
    const counted = missions.filter(m => m.progress !== undefined).map(m => m.id);
    expect(counted).toEqual(['debt', ...AREAS.flatMap(a => a.caves.flatMap(c => [`${c.id}_unknown`, c.id]))]);
    expect(row('emergence-cave').progress).toEqual({ counter: 'cave-emergence-cave', target: 3 });
});
