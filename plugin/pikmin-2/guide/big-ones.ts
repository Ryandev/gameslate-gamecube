import type { CatalogueMission, Condition } from '@mabelguide/sdk';
import { CAVE_TREASURES } from '../cave-treasures.js';
import { BIG_ONES } from '../creatures.js';
import { beatenFlag, caveFlag, DAY_COUNTER, hasBeen, seenFlag } from '../flags.js';
import { AREAS, type Area } from '../stages.js';
import { BIG_WAITS, type BigOne } from './big-waits.js';
import { TREASURE_NOTES } from './treasure-notes.js';
import { BIG_HAVE, bigWorth } from './worth.js';
import { SURPRISE_NOTES } from './creature-notes.js';

/*
 * The big ones, each a row that ticks once the game's own log has one of its kind beaten. Until he
 * has met one there is only a row for where something big waits, in places he has been to: what it
 * is, never. Where each waits is the disc's (guide-disc.test.ts).
 */

/** The day from which the game puts one above ground now and then; the others there are placed at his first visit. */
export const SOME_DAYS: Readonly<Partial<Record<BigOne, Readonly<Record<string, number>>>>> = { 'burrowing-snagret': { tutorial: 6 }, 'beady-long-legs': { yakushima: 31 } };

export const bigTitle = (id: BigOne): string => SURPRISE_NOTES[id].title;
export const bossPin = (id: BigOne): string => `boss-${id}`;

export const BIG_SECTION = 'The big ones';

const isMet = (id: BigOne): Condition => ({ flag: seenFlag(id) });
const beaten = (id: BigOne): Condition => ({ flag: beatenFlag(id) });
/* the area above ground whose map has a pin for it: not where it comes and goes */
const marksOf = (id: BigOne) => AREAS.filter(a => a.folder in BIG_WAITS[id] && SOME_DAYS[id]?.[a.folder] === undefined);
export const isMarkedIn = (area: Area, kind: number): boolean => BIG_ONES.some(b => b.kind === kind && marksOf(b.id).includes(area));
const marked = (id: BigOne) => marksOf(id).map(a => ({ locationId: a.id, pinId: bossPin(id) }));

/** The treasures one of the big ones has in a place, on those sublevels of a cave. */
export const treasuresAt = (id: BigOne, place: string, levels: readonly number[]): string[] =>
    Object.keys(BIG_HAVE[id]).filter(t => CAVE_TREASURES.some(c => c.id === t && c.cave === place && c.sublevels.some(l => levels.includes(l))) || TREASURE_NOTES.some(n => n.id === t && n.area === place));
/* one that has nothing has no line: beating it only clears the way */
const rewardOf = (ids: readonly string[]): Pick<CatalogueMission, 'reward'> => (ids.length > 0 ? { reward: bigWorth(ids) } : {});

const known = ({ id }: { readonly id: BigOne }): CatalogueMission => {
    const { title, how } = SURPRISE_NOTES[id];
    const pins = marked(id);
    return { id: `big-${id}`, title, group: 'side', section: BIG_SECTION, done: beaten(id), when: isMet(id), revealWhen: isMet(id), detail: how, ...rewardOf(Object.keys(BIG_HAVE[id])), ...(pins.length > 0 ? { pins } : {}) };
};

const list = (all: readonly number[]): string => (all.length > 1 ? `sublevels ${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : `sublevel ${all[0]}`);

interface Waiting {
    readonly id: BigOne;
    readonly levels: readonly number[];
    /** the day from which it may be there; undefined for one that is there from the first */
    readonly from: number | undefined;
}

/* what an area's own row says, by the area; one that isn't there every day says the same anywhere */
const ABOVE: Readonly<Record<string, string>> = {
    forest: 'It lives in the ground at the south end. Keep the group well back until it has shown itself.',
    yakushima: 'It lives on the east side, south of the middle. Keep the group well back until you have seen what it does.',
};
const COMES_AND_GOES = 'It isn’t there every day. When it is, the Map has a "?" where it waits.';
const DOWN_THERE = 'Keep the group back until it has shown itself.';

/** One row for each place and sublevel something waits on, though two of them wait there; those that only come on some days have a row of their own. */
const unmet: readonly CatalogueMission[] = AREAS.flatMap(area => [{ code: area.folder, id: area.id, name: area.name, been: hasBeen(area.id), mouth: undefined }, ...area.caves.map(c => ({ code: c.code, id: c.id, name: c.name, been: { flag: caveFlag(c.id) }, mouth: { locationId: area.id, pinId: c.id } }))]).flatMap(place => {
    const here = BIG_ONES.flatMap(({ id }): Waiting[] => {
        const levels = BIG_WAITS[id][place.code];
        return levels ? [{ id, levels, from: SOME_DAYS[id]?.[place.code] }] : [];
    });
    const rowOf = ({ levels, from }: Waiting): string => [...levels, ...(from === undefined ? [] : ['some_days'])].join('-');
    return [...new Set(here.map(rowOf))].map((at): CatalogueMission => {
        const those = here.filter(h => rowOf(h) === at);
        const { levels = [], from } = those[0] ?? {};
        const pins = place.mouth ? [place.mouth] : those.flatMap(({ id }) => marked(id).filter(p => p.locationId === place.id));
        const when: Condition = { all: [place.been, ...(from === undefined ? [] : [{ counter: DAY_COUNTER, gte: from }]), { not: { all: those.map(({ id }) => isMet(id)) } }] };
        return {
            id: `big_${place.id}${at === '' ? '' : `_${at}`}`,
            title: `Something big ${place.mouth ? `on ${list(levels)} of ${place.name}` : `in ${place.name}${from === undefined ? '' : ' on some days'}`}`,
            group: 'side',
            section: BIG_SECTION,
            done: { all: those.map(({ id }) => beaten(id)) },
            when,
            revealWhen: place.been,
            detail: place.mouth ? DOWN_THERE : from === undefined ? (ABOVE[place.code] ?? DOWN_THERE) : COMES_AND_GOES,
            ...rewardOf(those.flatMap(({ id: big }) => treasuresAt(big, place.id, levels))),
            ...(pins.length > 0 ? { pins } : {}),
        };
    });
});

export const bigRows: readonly CatalogueMission[] = [...unmet, ...BIG_ONES.map(known)];
