import type { Condition, Walkthrough, WalkthroughChapter, WalkthroughStep } from '@mabelguide/sdk';
import { COLOUR_NAMES, hasBeen, isOpen, NEXT_GROW, NEXT_GROW_CHOOSING, nextArea, nextFlag, nextGrow, nextLanding, nextOnion, findOnionPin, onionPin } from '../flags.js';
import { hasPart, partMoved, PARTS, partSeen, unseenPin } from '../parts.js';
import { AREAS, COLOURS } from '../stages.js';
import { bringLine, CAN_DO_WITHOUT, howLine, PART_NOTES, unseenTitle, type PartNotes } from './part-notes.js';

/*
 * Next: one step at a time, which the reader picks (next.ts) from the parts left, what he has to
 * fetch them with, what is near and which areas are open. Never a schedule: which day, and which area, is the player's.
 * Under it a chapter for each area he has been to, with the parts the ship can't fly without; the
 * others are side missions (missions.ts). Next never comes from those, for they are `optional`.
 */

const isNeeded = (id: string): boolean => PARTS.some(p => p.id === id && !p.optional);

const sentence = (bring: string): string => `Bring ${bring}.`;

/** A part's row: by its place until he has seen it, by name from then on, with a word more once it was moved. */
function steps(notes: PartNotes, prefix: string, shown: readonly Condition[]): WalkthroughStep[] {
    const { id, area, where, home } = notes;
    const part = PARTS.find(p => p.id === id);
    if (!part) return [];
    const optional = isNeeded(id) ? '' : CAN_DO_WITHOUT;
    const text = `${optional}${where}. ${sentence(bringLine(notes))} ${howLine(notes)}`;
    const shared = { done: hasPart(id), locationId: area };
    const lies = { not: partMoved(id) };
    return [
        { id: `${prefix}${id}_unseen`, title: unseenTitle(where), text, ...shared, revealWhen: hasBeen(area), pinId: unseenPin(id), when: { all: [...shown, { not: partSeen(id) }, lies] } },
        { id: `${prefix}${id}`, title: part.name, text, ...shared, revealWhen: partSeen(id), pinId: id, when: { all: [...shown, partSeen(id), lies] } },
        { id: `${prefix}${id}_moved`, title: `${part.name}, lying in the open`, text: `${optional}It lies where it was dropped or put down: the Map shows it while you are there. ${sentence(bringLine(notes))}${home === undefined ? '' : ` ${home}`}`, ...shared, revealWhen: partSeen(id), when: { all: [...shown, partMoved(id)] } },
    ];
}

const goes = (flag: string, title: string, text: string, revealWhen: Condition = { flag }): WalkthroughStep => ({ id: flag, title, text, done: { not: { flag } }, revealWhen, when: { flag } });

/* "The Forest of Hope" inside a sentence */
const inText = (name: string): string => name.replace(/^The /, 'the ');

/** None for an area that holds nothing the ship needs. */
function areaChapter({ id, name }: (typeof AREAS)[number]): WalkthroughChapter[] {
    const needed = PART_NOTES.filter(p => p.area === id && isNeeded(p.id));
    if (needed.length === 0) return [];
    return [{ id, title: name, locationId: id, optional: true, revealWhen: isOpen(id), when: hasBeen(id), steps: needed.flatMap(p => steps(p, '', [])) }];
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
                ...AREAS.flatMap(({ id, onion }) => (onion ? [{ ...goes(nextOnion(onion), `Find the ${COLOUR_NAMES[onion]} Onion`, `An Onion you haven’t found stands in this area: the Map shows where. Walk up to it, and it gives you your first ${COLOUR_NAMES[onion].toLowerCase()} Pikmin. Then grow more of them from the pellets around it.`), locationId: id, pinId: findOnionPin(onion) }] : [])),
                ...AREAS.flatMap(({ id, name }) => [
                    goes(nextArea(id), `${name} next`, `Nothing more can be fetched here with the Pikmin you have, but there is something to do in ${inText(name)}. Before you end the day, call every Pikmin or send it to its Onion.`, isOpen(id)),
                    goes(nextLanding(id), `Land in ${inText(name)}`, 'Of the areas open to you, this is where the Pikmin you have can do the most.', isOpen(id)),
                ]),
                ...COLOURS.map(c => ({ ...goes(nextGrow(c), `Grow more ${COLOUR_NAMES[c].toLowerCase()} Pikmin`, `You have too few to fetch any part that is left. Carry ${COLOUR_NAMES[c].toLowerCase()} pellets, and beaten creatures, to the ${COLOUR_NAMES[c]} Onion: each gives seeds. Missions says how many each part takes, and of which colour.`), pinId: onionPin(c) })),
                goes(NEXT_GROW, 'Grow more Pikmin', 'You have too few to fetch any part that is left. Carry pellets to the Onion of the same colour, and beaten creatures to any: each gives seeds. Missions says how many each part takes, and of which colour.'),
                goes(NEXT_GROW_CHOOSING, 'A day for growing Pikmin', 'You have too few to fetch any part that is left. Land where you know of pellets and of creatures you can beat, and grow the colour you are short of: Missions says how many each part takes.'),
            ],
        },
    ],
};
