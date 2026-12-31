import { describe, expect, it } from 'vitest';
import { PRIME2_KEYS, PRIME2_UPGRADES } from './items.js';
import { PRIME2_PICKUPS } from './pickups.js';

/* what the disc's spawn points leave Samus after the theft, and what its scripts give without a pickup */
const KEPT = ['power-beam', 'combat-visor', 'scan-visor', 'varia-suit', 'morph-ball', 'charge-beam'];
const GIVEN = ['violet-translator', 'amber-translator', 'emerald-translator', 'cobalt-translator', 'energy-transfer-module'];

describe('ECHOES-07: every item listed', () => {
    it('can be had: a pickup of the table gives it, or it is one Samus keeps or is given', () => {
        const lying = new Set(Object.values(PRIME2_PICKUPS).flatMap(list => list.map(p => p.item)));
        const noPickup = [...PRIME2_UPGRADES, ...PRIME2_KEYS].filter(i => !lying.has(i.no)).map(i => i.id);
        expect(noPickup.sort()).toEqual([...KEPT, ...GIVEN].sort());
    });
});
