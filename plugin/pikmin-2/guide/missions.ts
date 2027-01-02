import { guardNotNull, type CatalogueMission, type Condition } from '@mabelguide/sdk';
import { levelIs } from '../challenge.js';
import { caveCounter, caveFlag, COLOUR_NAMES, DEBT_COUNTER, hasBeen, hasMet, POKOS_COUNTER, readable } from '../flags.js';
import { DEBT } from '../source.js';
import { AREAS, type Cave } from '../stages.js';
import { GROUND_TREASURES, hasTreasure, unknownPin } from '../treasures.js';
import { bigRows } from './big-ones.js';
import { CHALLENGE_SECTION, challengeRows } from './challenge-rows.js';
import { CAVE_NOTES, DANGERS, type CaveNotes, type Danger } from './cave-notes.js';
import { caveWorth, treasureWorth } from './worth.js';
import { TREASURE_NOTES, type TreasureNotes } from './treasure-notes.js';

/*
 * The treasures above ground and the caves, under their area, once he has been there. A treasure
 * goes by its place until the ship has it and a cave until he has been down it, as on the Map. A
 * colour he has not met is not named: until then a row says that it can't be done yet.
 */

const MOST_OUT = 100;
export const NOT_YET = 'Pikmin of a colour you haven’t met yet';

/** What to bring, in a line. */
export function bringLine({ least, only, wet, up }: TreasureNotes): string {
    if (only === 'purple') return `The strength of ${readable(least)}: a purple one has the strength of ten`;
    if (only === 'white') return wet ? `Some white ones to dig, and ${least} blue Pikmin to carry` : `${least} Pikmin, white ones to dig among them`;
    if (up === 'yellow') return `${least} yellow Pikmin`;
    return wet ? `${least} blue Pikmin` : `${least} Pikmin`;
}

export const lower = (text: string): string => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
const HOME_WET = ' The way home goes through water that stays.';

function treasureRows(notes: TreasureNotes, section: string): CatalogueMission[] {
    const { id, area, where, least, only, wet, how } = notes;
    const known = GROUND_TREASURES.find(t => t.id === id);
    guardNotNull(known, () => `no treasure ${id}`);
    const [been, has] = [hasBeen(area), hasTreasure(id)];
    const shared = { group: 'main' as const, section, done: has, reward: treasureWorth(id) };
    const pins = [{ locationId: area, pinId: unknownPin(id) }];
    const still = (...more: Condition[]): Condition => ({ all: [been, { not: has }, ...more] });
    const title = `A treasure ${lower(where)}`;
    const now = { id: `${id}_unknown`, title, ...shared, revealWhen: been, needsText: bringLine(notes), detail: wet ? how + HOME_WET : how, when: only ? still(hasMet(only)) : still(), pins };
    const later = only && { id: `${id}_later`, title, ...shared, revealWhen: been, needsText: NOT_YET, detail: least > MOST_OUT ? `It takes the strength of ${readable(least)}, and no more than ${MOST_OUT} can be out at once: leave it until you have met stronger ones.` : 'It is wholly in the ground, where none of the Pikmin you know find it. Leave it until you have met some that do.', when: still({ not: hasMet(only) }), pins };
    return [...(later ? [later] : []), now, { id, title: known.name, ...shared, revealWhen: has, where, when: has, pins: [{ locationId: area, pinId: id }] }];
}

const list = (all: readonly (number | string)[]): string => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : `${all[0]}`);
const onLevels = (levels: readonly number[]): string => `on sublevel${levels.length > 1 ? 's' : ''} ${list(levels)}`;

const DANGER_NAMES: Readonly<Record<Danger, string>> = { fire: 'Fire', water: 'Creatures that spit water', electric: 'Electricity', gas: 'Poison gas', bombs: 'Bomb rocks', pool: 'Pools' };
const HARMLESS_TO: readonly (readonly [Danger, keyof typeof COLOUR_NAMES])[] = [['fire', 'red'], ['electric', 'yellow'], ['water', 'blue'], ['pool', 'blue']];

/** Whom to bring: those who get in at all, else the colours its dangers do nothing to, but for the one he may not have met. */
export function caveBring({ dangers, blueOnly }: CaveNotes): string | undefined {
    if (blueOnly) return 'Blue Pikmin, and no others';
    const colours = [...new Set(HARMLESS_TO.flatMap(([danger, colour]) => (dangers[danger] ? [colour] : [])))].map(c => COLOUR_NAMES[c].toLowerCase());
    return colours.length === 0 ? undefined : `${list(colours).replace(/^./, c => c.toUpperCase())} Pikmin`;
}

export function caveDetail({ sublevels, dangers, geysers, big, advice }: CaveNotes): string {
    const met = DANGERS.flatMap(d => {
        const levels = dangers[d];
        return levels ? [`${DANGER_NAMES[d]} ${onLevels(levels)}.`] : [];
    });
    return [
        `${sublevels} sublevels. The day’s clock stands still down there.`,
        ...met,
        ...(big.length > 0 ? [`Something big waits ${onLevels(big)}.`] : []),
        `A geyser takes you back up ${onLevels(geysers)}.`,
        ...(advice ? [advice] : []),
    ].join(' ');
}

function caveRows(cave: Cave, area: string, section: string): CatalogueMission[] {
    const notes = CAVE_NOTES.find(c => c.id === cave.id);
    guardNotNull(notes, () => `no notes on ${cave.name}`);
    const [been, down] = [hasBeen(area), { flag: caveFlag(cave.id) }];
    const bring = caveBring(notes);
    const shared = { group: 'main' as const, section, done: { counter: caveCounter(cave.id), gte: cave.treasures }, progress: { counter: caveCounter(cave.id), target: cave.treasures }, reward: caveWorth(cave.id), detail: `${notes.way} ${caveDetail(notes)}`, ...(bring ? { needsText: bring } : {}) };
    return [
        { id: `${cave.id}_unknown`, title: `A cave ${notes.where}`, ...shared, revealWhen: been, when: { all: [been, { not: down }] }, pins: [{ locationId: area, pinId: `${cave.id}-unknown` }] },
        { id: cave.id, title: cave.name, ...shared, revealWhen: down, where: notes.where.replace(/^./, c => c.toUpperCase()), when: down, pins: [{ locationId: area, pinId: cave.id }] },
    ];
}

const DEBT_ROW: CatalogueMission = {
    id: DEBT_COUNTER,
    title: `Pay the company’s debt of ${readable(DEBT)} Pokos`,
    group: 'main',
    done: { counter: POKOS_COUNTER, gte: DEBT },
    progress: { counter: POKOS_COUNTER, target: DEBT },
    detail: 'Every treasure the ship takes in is worth some, and so is a beaten creature that is carried to the pod down a cave. There is no last day: take the time you need.',
};

export const missionSections = [...AREAS.map(a => ({ section: a.name, revealWhen: hasBeen(a.id) })), { section: CHALLENGE_SECTION, revealWhen: levelIs(0, 'open') }];

export const missions: readonly CatalogueMission[] = [
    DEBT_ROW,
    ...AREAS.flatMap(({ id, name, caves }) => [
        ...TREASURE_NOTES.filter(t => t.area === id).flatMap(t => treasureRows(t, name)),
        ...caves.flatMap(c => caveRows(c, id, name)),
    ]),
    ...bigRows,
    ...challengeRows,
];
