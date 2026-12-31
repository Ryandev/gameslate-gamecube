import type { CollectibleSet } from '@mabelguide/sdk';
import { hasBeen, PARTS_COUNTER } from '../flags.js';
import { hasPart, PARTS, partSeen } from '../parts.js';
import { AREAS } from '../stages.js';
import { bringLine, PART_NOTES } from './part-notes.js';

/*
 * What is left, area by area. An area he hasn't been to isn't listed, nor counted; a part he hasn't
 * seen is one more left, with no name.
 */
export const partsList: CollectibleSet = {
    id: 'ship-parts',
    title: 'Ship parts',
    noun: 'ship part',
    counter: PARTS_COUNTER,
    entries: AREAS.flatMap(({ id: area, name }) =>
        PART_NOTES.filter(p => p.area === area).flatMap(notes => {
            const part = PARTS.find(p => p.id === notes.id);
            return part ? [{ id: `left-${part.id}`, name: part.name, locationId: area, locationName: name, collectedBy: hasPart(part.id), when: hasBeen(area), revealWhen: partSeen(part.id), where: `${notes.where}.`, needs: [[bringLine(notes)]], pinId: part.id }] : [];
        }),
    ),
};
