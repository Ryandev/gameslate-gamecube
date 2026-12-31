import type { CollectibleSet } from '@mabelguide/sdk';
import { hasBeen } from '../flags.js';
import { AREAS } from '../stages.js';
import { GROUND_TREASURES, hasTreasure, unknownPin } from '../treasures.js';
import { TREASURE_NOTES } from './treasure-notes.js';

/*
 * The treasures still lying above ground, area by area. An area he hasn't been to isn't listed, nor
 * counted, and one he hasn't got has no name. Those down the caves are counted cave by cave in
 * Missions and Inventory.
 */
export const treasuresLeft: CollectibleSet = {
    id: 'ground-treasures',
    title: 'Treasures above ground',
    noun: 'treasure',
    entries: AREAS.flatMap(({ id: area, name }) =>
        TREASURE_NOTES.filter(t => t.area === area).flatMap(notes => {
            const treasure = GROUND_TREASURES.find(t => t.id === notes.id);
            return treasure ? [{ id: `left-${treasure.id}`, name: treasure.name, locationId: area, locationName: name, collectedBy: hasTreasure(treasure.id), when: hasBeen(area), revealWhen: hasTreasure(treasure.id), where: `${notes.where}.`, pinId: unknownPin(treasure.id) }] : [];
        }),
    ),
};
