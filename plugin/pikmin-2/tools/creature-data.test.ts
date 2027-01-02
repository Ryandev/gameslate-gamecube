import { guardNotNull } from '@mabelguide/sdk';
import { expect, it } from 'vitest';
import { buildDisc, buildRarc, inputFile } from '../../gamecube/fixtures/fake-disc.js';
import { openGcDisc } from '../../gamecube/disc.js';
import { creatureFacts } from '../guide/creature-notes.js';
import { KIND_NAMES } from '../kind-names.js';
import { PIKMIN2_US_BUILD } from '../stages.js';
import { readCreatureData } from './creature-data.js';

const text = (s: string): Uint8Array => new TextEncoder().encode(s);
const nameOf = (kind: number): string => {
    const name = KIND_NAMES[kind];
    guardNotNull(name, () => `no kind ${kind}`);
    return name;
};
/* three groups: what every thing that moves has, every creature, and its own; the first two share a code */
const numbers = (health: number, own = 0): Uint8Array => text(`# Creature\n{\n {fp00} 4 1.5 # other\n {_eof}\n}\n# Enemy\n{\n {fp00} 4 ${health}.000000\n {_eof}\n}\n# Own\n{\n {fp11} 4 ${own}.000000\n {_eof}\n}\n`);
const [RED, DWARF, BEETLE, EMPRESS] = [2, 1, 9, 30] as const;

const discWith = (kinds: Readonly<Record<number, Uint8Array>>) => openGcDisc(inputFile('mine.iso', buildDisc(PIKMIN2_US_BUILD, new Map([
    ['enemy/parm/enemyParms.szs', buildRarc('arc', new Map(Object.entries(kinds).map(([kind, file]): [string, Uint8Array] => [`${nameOf(Number(kind)).toLowerCase()}/enemyparm.txt`, file])))],
    ['user/Abe/Pellet/us/carcass_config.txt', text(`2\n{\n name ${nameOf(RED)}\n min 5\n max 10\n pikicountmax 12\n money 8\n end\n}\n{\n name ${nameOf(DWARF)}\n min 1\n max 3\n pikicountmax 1\n money 1\n end\n}\n`)],
]))));

it('PIKTWO-84: each creature’s page has its health and what its body gives, as the player’s disc has them', () => {
    const facts = creatureFacts(readCreatureData(discWith({ [RED]: numbers(750), [DWARF]: numbers(45) }), [RED, DWARF, BEETLE]));
    expect(facts.red_bulborb).toMatchObject({ hp: 750, drops: [{ item: 'Its body: 5 Pikmin carry it, for 12 new ones or 8 Pokos' }] });
    expect(facts.dwarf_red_bulborb?.drops).toEqual([{ item: 'Its body: one Pikmin carries it, for one new one or one Poko' }]);
    /* one that only runs off has no health, and none is made up */
    expect(facts.iridescent_flint_beetle).not.toHaveProperty('hp');
});

it('PIKTWO-84: one that is weaker in one cave has both, as from and to; a number that isn’t there stops the build', () => {
    const facts = creatureFacts(readCreatureData(discWith({ [EMPRESS]: numbers(3000, 1500) }), [EMPRESS]));
    expect(facts.empress_bulblax).toMatchObject({ stats: [{ label: 'Health', value: '1500 to 3000' }] });
    expect(() => readCreatureData(discWith({ [EMPRESS]: text('# a\n{ }\n# b\n{ }\n') }), [EMPRESS])).toThrow('no fp00');
});
