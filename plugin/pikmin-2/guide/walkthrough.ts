import type { CatalogueMission, Condition, Walkthrough, WalkthroughStep } from '@mabelguide/sdk';
import { COLOUR_NAMES, hasBeen, hasMet, hasOnion } from '../flags.js';
import { NEXT_GROW, NEXT_GROW_CHOOSING, nextArea, nextCave, nextDown, nextFlag, nextFlower, nextGrow, nextLanding, nextOnion } from '../next-flags.js';
import { ONION_WAITS } from '../next.js';
import { AREAS, ONION_COLOURS, type Area, type Colour, type ShipColour } from '../stages.js';
import { onionIcon, pikminIcon, SHIP_ICON } from '../icons.js';
import { treasureIcon } from '../kit.js';
import { GROUND_TREASURES } from '../treasures.js';
import { missions } from './missions.js';
import { FLOWER_CAVES, FLOWERS_STOP } from './next-needs.js';

/*
 * Next: one step at a time, which the reader picks (next.ts) from what is left, whom he has to fetch
 * it with and which areas are open. Never a schedule: which day, and which area, is the player's.
 * Under it a chapter for each area he has been to, its Onion, treasures and caves in the rows of
 * Missions, each ticked by the game.
 */

/** A row of Missions as a step: the same words, its place and its pin. */
function stepOf({ id, title, needsText, detail, done, revealWhen, when, pins }: CatalogueMission, prefix: string, shown: readonly Condition[]): WalkthroughStep {
    const [pin] = pins ?? [];
    /* only the row of one the ship has goes by its own id, and shows what it is */
    const known = GROUND_TREASURES.find(t => t.id === id);
    return {
        id: `${prefix}${id}`,
        title,
        text: [...(needsText ? [`Bring: ${needsText}.`] : []), ...(detail ? [detail] : [])].join(' ') || 'The ship has it.',
        done,
        ...(revealWhen ? { revealWhen } : {}),
        when: { all: [...shown, ...(when ? [when] : [])] },
        ...(known ? { shows: [{ icon: treasureIcon(known) }] } : {}),
        ...(pin ? { locationId: pin.locationId, pinId: pin.pinId } : {}),
    };
}

const rowsFor = (id: string): CatalogueMission[] => missions.filter(m => m.id === id || m.id === `${id}_unknown` || m.id === `${id}_later`);
/* the reader never picks a treasure that has to wait */
const toDo = (id: string): CatalogueMission[] => rowsFor(id).filter(m => !m.id.endsWith('_later'));
const treasuresOf = ({ name }: Area): string[] => [...new Set(missions.filter(m => m.section === name && /^(treasure|kit)-/.test(m.id)).map(m => m.id.replace(/_.*/, '')))];

const lower = (colour: Colour): string => COLOUR_NAMES[colour].toLowerCase();

function onionStep(colour: Colour, id: string, when: Condition, done: Condition): WalkthroughStep {
    const wait = ONION_WAITS.find(o => o.colour === colour);
    const needs = wait?.needs ? ` An electric gate stands in the way, and ${lower(wait.needs)} Pikmin knock it down.` : '';
    return { id, title: `Find the ${COLOUR_NAMES[colour]} Onion`, text: `An Onion you haven’t found stands in this area: the Map shows where.${needs} Call the Pikmin you find by it, and it comes along from then on.`, shows: [{ icon: onionIcon(colour) }], done, when, ...(wait ? { locationId: wait.area, pinId: `${colour}-onion-waiting` } : {}) };
}

const goes = (flag: string, title: string, text: string, icon?: string): WalkthroughStep => ({ id: flag, title, text, done: { not: { flag } }, when: { flag }, ...(icon ? { shows: [{ icon }] } : {}) });

/** A way to an area: by its name once he has been there, for the game gives it only as he chooses it. */
function goesTo(id: string, flag: string, [known, unknown]: readonly [title: string, title: string], text: string): WalkthroughStep[] {
    const been = hasBeen(id);
    return [
        { ...goes(flag, known, text, SHIP_ICON), revealWhen: been, when: { all: [{ flag }, been] } },
        { ...goes(flag, unknown, text, SHIP_ICON), id: `${flag}_new`, when: { all: [{ flag }, { not: been }] } },
    ];
}

const FEWER = 'You have too few Pikmin for anything that is left. Carry pellets to the Onion of the same colour, and beaten creatures to any: each gives seeds. Missions says how many each treasure takes.';

/* the reader says it only once he has been down that cave, so it may be named */
const FLOWERS: Readonly<Record<ShipColour, string>> = {
    purple: `Go down the Hole of Beasts again with Pikmin of other colours, and throw them into the flowers on sublevels 2 and 4: each comes back out as the other kind. With ${FLOWERS_STOP} or more of that kind, only the one on sublevel 4 still grows.`,
    white: 'Go down the White Flower Garden again with Pikmin of other colours, and throw them into the flowers on sublevel 3: each comes back out as the other kind.',
};

/** More of a colour that has no Onion, which goes by its name once he has met it. */
function flowerSteps(colour: ShipColour): WalkthroughStep[] {
    const flag = nextFlower(colour);
    const { area, cave } = FLOWER_CAVES[colour];
    const pin = { locationId: area, pinId: cave };
    const name = `${lower(colour)} Pikmin`;
    return [
        { ...goes(flag, 'Get more of a kind that has no Onion', `What is left takes Pikmin that no Onion grows. ${FLOWERS[colour]}`), id: `${flag}_new`, ...pin, when: { all: [{ flag }, { not: hasMet(colour) }] } },
        { ...goes(flag, `Get more ${name}`, `What is left takes more ${name} than you have, and no Onion grows them. ${FLOWERS[colour]}`, pikminIcon(colour)), ...pin, revealWhen: hasMet(colour), when: { all: [{ flag }, hasMet(colour)] } },
    ];
}

export const walkthrough: Walkthrough = {
    chapters: [
        ...AREAS.map(area => ({
            id: area.id,
            title: area.name,
            locationId: area.id,
            optional: true,
            when: hasBeen(area.id),
            steps: [
                ...ONION_WAITS.filter(o => o.area === area.id).map(o => onionStep(o.colour, `find-onion-${o.colour}`, hasBeen(area.id), hasOnion(o.colour))),
                ...[...treasuresOf(area), ...area.caves.map(c => c.id)].flatMap(rowsFor).map(m => stepOf(m, 'in_', [])),
            ],
        })),
        /* last, for the page draws the chapter he is in and then the ones before it, with no "Still ahead" */
        {
            id: 'next',
            title: 'What you can do now',
            steps: [
                ...ONION_COLOURS.map(c => onionStep(c, nextOnion(c), { flag: nextOnion(c) }, hasOnion(c))),
                ...AREAS.flatMap(treasuresOf).flatMap(id => toDo(id).filter(m => m.pins).map(m => stepOf(m, 'next_', [{ flag: nextFlag(id) }]))),
                ...AREAS.flatMap(a => a.caves).flatMap(({ id }) => [
                    ...toDo(id).map(m => stepOf(m, 'next_', [{ flag: nextCave(id) }])),
                    goes(nextDown(id), 'While you are down here', `The ship gets what the pod holds once you leave by a geyser. ${toDo(id)[0]?.detail ?? ''}`),
                ]),
                ...AREAS.flatMap(({ id, name }) => [
                    ...goesTo(id, nextArea(id), [`${name} next`, 'On to the new area'], 'Nothing more can be fetched here with the Pikmin you have, but there is something to do over there. Before you end the day, call every Pikmin to you or send it home.'),
                    ...goesTo(id, nextLanding(id), [`Land in ${name}`, 'Land in the area you haven’t been to'], 'Of the areas open to you, this is where the Pikmin you have can do the most.'),
                ]),
                ...ONION_COLOURS.map(c => ({ ...goes(nextGrow(c), `Grow more ${lower(c)} Pikmin`, FEWER, pikminIcon(c)), pinId: `${c}-onion` })),
                ...flowerSteps('purple'),
                ...flowerSteps('white'),
                goes(NEXT_GROW, 'Grow more Pikmin', FEWER),
                goes(NEXT_GROW_CHOOSING, 'A day for growing Pikmin', `${FEWER} Land where you know of pellets, and of creatures you can beat.`),
            ],
        },
    ],
};
