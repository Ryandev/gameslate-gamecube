import type { CollectibleSet } from '@mabelguide/sdk';
import { CAVE_TREASURES, hasCaveTreasure, type CaveTreasure } from '../cave-treasures.js';
import { caveCounter, caveFlag } from '../flags.js';
import { AREAS } from '../stages.js';

const levels = ({ sublevels: [first, ...more] }: CaveTreasure): string => (more.length === 0 ? `sublevel ${first}` : `sublevels ${first} to ${more.at(-1)}`);

/*
 * The treasures of each cave he has been down, by sublevel: its counter in Inventory opens the list. As
 * above ground, one goes by where it is until he has it, and the cave itself stays a "?" until then.
 */
export const caveTreasuresLeft: readonly CollectibleSet[] = AREAS.flatMap(a => a.caves).map(({ id: cave, name }) => ({
    id: `cave-treasures-${cave}`,
    title: `Treasures: ${name}`,
    noun: 'treasure',
    counter: caveCounter(cave),
    revealWhen: { flag: caveFlag(cave) },
    entries: CAVE_TREASURES.filter(t => t.cave === cave).flatMap(t => {
        const has = hasCaveTreasure(t.id);
        const here = { locationId: cave, locationName: name, collectedBy: has };
        return [
            { id: `left-${t.id}_unknown`, name: `A treasure on ${levels(t)}`, ...here, when: { not: has }, revealWhen: { flag: caveFlag(cave) }, ...(t.held ? { where: 'A creature there has it.' } : {}) },
            { id: `left-${t.id}`, name: t.name, ...here, when: has, where: levels(t).replace('s', 'S') + '.' },
        ];
    }),
}));
