import type { CollectibleEntry, CollectibleSet, Condition } from '@mabelguide/sdk';
import { groundCounter, hasBeen, hasMet } from '../flags.js';
import { AREAS } from '../stages.js';
import { GROUND_TREASURES, hasTreasure, unknownPin } from '../treasures.js';
import { bringLine, lower, NOT_YET } from './missions.js';
import { TREASURE_NOTES } from './treasure-notes.js';

/*
 * The treasures still lying above ground, a list for each area: tapping the area's "Above ground" in
 * Inventory opens it. A list no counter totals is drawn nowhere. As in Missions, one goes by its
 * place until the ship has it. Those down the caves are in cave-treasures-left.ts.
 */
export const treasuresLeft: readonly CollectibleSet[] = AREAS.map(({ id: area, name }) => ({
    id: `treasures-${area}`,
    title: `Treasures above ground: ${name}`,
    noun: 'treasure',
    counter: groundCounter(area),
    revealWhen: hasBeen(area),
    entries: TREASURE_NOTES.filter(t => t.area === area).flatMap(notes => {
        const treasure = GROUND_TREASURES.find(t => t.id === notes.id);
        if (!treasure) return [];
        const [been, has] = [hasBeen(area), hasTreasure(treasure.id)];
        const here = { locationId: area, locationName: name, collectedBy: has };
        /* a colour he hasn't met is not named */
        const still = (id: string, needs: string, met?: Condition): CollectibleEntry => ({ id: `left-${treasure.id}_${id}`, name: `A treasure ${lower(notes.where)}`, ...here, when: { all: met ? [been, { not: has }, met] : [been, { not: has }] }, revealWhen: been, needs: [[needs]], pinId: unknownPin(treasure.id) });
        return [
            ...(notes.only ? [still('later', NOT_YET, { not: hasMet(notes.only) })] : []),
            still('unknown', bringLine(notes), notes.only && hasMet(notes.only)),
            { id: `left-${treasure.id}`, name: treasure.name, ...here, when: has, where: `${notes.where}.`, pinId: treasure.id },
        ];
    }),
}));
