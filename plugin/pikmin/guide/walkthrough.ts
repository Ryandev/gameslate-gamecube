import type { Condition, Walkthrough, WalkthroughChapter, WalkthroughStep } from '@mabelguide/sdk';
import { hasBeen, NEXT_AREA, NEXT_GROW, nextFlag } from '../flags.js';
import { hasPart, partMoved, PARTS, partSeen, unseenPin } from '../parts.js';
import { AREAS } from '../stages.js';
import { bringLine, PART_NOTES, unseenTitle, type PartNotes } from './part-notes.js';

/*
 * Next: one step at a time, which the reader picks (next.ts) from the parts left, what he has to
 * fetch them with and what is near. Never a schedule: which day, and which area, is the player's.
 * Under it a chapter for each area he has been to, with the parts the ship can't fly without; the
 * others are side missions (missions.ts). Next never comes from those, for they are `optional`.
 */

const isNeeded = (id: string): boolean => PARTS.some(p => p.id === id && !p.optional);

const sentence = (bring: string): string => `Bring ${bring}.`;

/** A part's row: by its place until he has seen it, by name from then on, with a word more once it was moved. */
function steps(notes: PartNotes, prefix: string, shown: readonly Condition[]): WalkthroughStep[] {
    const { id, area, where, how } = notes;
    const part = PARTS.find(p => p.id === id);
    if (!part) return [];
    const text = `${where}. ${sentence(bringLine(notes))} ${how}`;
    const shared = { done: hasPart(id), locationId: area };
    const lies = { not: partMoved(id) };
    return [
        { id: `${prefix}${id}_unseen`, title: unseenTitle(where), text, ...shared, revealWhen: hasBeen(area), pinId: unseenPin(id), when: { all: [...shown, { not: partSeen(id) }, lies] } },
        { id: `${prefix}${id}`, title: part.name, text, ...shared, revealWhen: partSeen(id), pinId: id, when: { all: [...shown, partSeen(id), lies] } },
        { id: `${prefix}${id}_moved`, title: `${part.name}, left on the way`, text: `It lies where it was put down, nearer the ship. ${sentence(bringLine(notes))}`, ...shared, revealWhen: partSeen(id), when: { all: [...shown, partMoved(id)] } },
    ];
}

const goes = (flag: string, title: string, text: string): WalkthroughStep => ({ id: flag, title, text, done: { not: { flag } }, revealWhen: { flag }, when: { flag } });

/** None for an area that holds nothing the ship needs. */
function areaChapter({ id, name }: (typeof AREAS)[number]): WalkthroughChapter[] {
    const needed = PART_NOTES.filter(p => p.area === id && isNeeded(p.id));
    if (needed.length === 0) return [];
    return [{ id, title: name, locationId: id, optional: true, revealWhen: hasBeen(id), when: hasBeen(id), steps: needed.flatMap(p => steps(p, '', [])) }];
}

export const walkthrough: Walkthrough = {
    chapters: [
        ...AREAS.flatMap(areaChapter),
        /* last, for the page draws the chapter he is in and then the ones before it, with no "Still ahead" */
        {
            id: 'next',
            title: 'What you can do now',
            steps: [
                ...PART_NOTES.flatMap(p => steps(p, 'next_', [{ flag: nextFlag(p.id) }])),
                goes(NEXT_GROW, 'Grow more Pikmin', 'No part you know of can be fetched with the Pikmin you have. Carry pellets to the Onion of the same colour, and beaten creatures to any: each gives seeds. Missions says how many each part takes, and of which colour.'),
                goes(NEXT_AREA, 'Another area', 'Nothing more can be fetched here with the Pikmin you have. In another area something can, or a new one is open. Before you leave, call every Pikmin or send it to its Onion.'),
            ],
        },
    ],
};
