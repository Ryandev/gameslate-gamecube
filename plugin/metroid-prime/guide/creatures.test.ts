import { namesMatcher } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { PRIME_UPGRADES } from '../items.js';
import { PRIME_WORLDS } from '../worlds.js';
import { CREATURES } from './creatures.js';

describe('PRIME-28: how each creature is beaten', () => {
    it.each(CREATURES.map(w => [w.title ?? w.of[0] ?? '', w.how] as const))('%s: names no upgrade she may lack, and no world', (title, how) => {
        const early = namesMatcher([...PRIME_UPGRADES.map(i => i.name).filter(name => !title.includes(name)), ...PRIME_WORLDS.map(w => w.name)]);
        expect(early(how), how).toBe(false);
    });
});
