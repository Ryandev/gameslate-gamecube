import { namesMatcher } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { PRIME2_UPGRADES } from '../items.js';
import { PRIME2_WORLDS } from '../worlds.js';
import { CREATURES } from './creatures.js';

describe('ECHOES-28: how each creature is beaten', () => {
    it.each(CREATURES.map(w => [w.title ?? w.of[0] ?? '', w.how] as const))('%s: names no upgrade she may lack, and no world', (title, how) => {
        const early = namesMatcher([...PRIME2_UPGRADES.map(i => i.name).filter(name => !title.includes(name)), ...PRIME2_WORLDS.flatMap(w => [w.name, w.darkName])]);
        expect(early(how), how).toBe(false);
    });
});
