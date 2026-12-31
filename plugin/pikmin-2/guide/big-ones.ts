import { guardNotNull, type CatalogueMission, type Condition } from '@mabelguide/sdk';
import { BIG_ONES, TOADY } from '../creatures.js';
import { beatenFlag, caveFlag, DAY_COUNTER, hasBeen, seenFlag } from '../flags.js';
import { AREAS, type Area } from '../stages.js';
import { FOES, SURPRISE_NOTES } from './creature-notes.js';

/*
 * The big ones, each a row that ticks once the game's own log has one of its kind beaten. Until he
 * has met one there is only a row for where something big waits, in places he has been to: what it
 * is, never. Where each waits is the disc's (guide-disc.test.ts).
 */

export type BigOne = (typeof BIG_ONES)[number]['id'];

/** By the game's four letters for a cave, or an area's folder, and there the sublevels. */
export const BIG_WAITS: Readonly<Record<BigOne, Readonly<Record<string, readonly number[]>>>> = {
    empress: { t_03: [8], f_01: [5], l_02: [11] },
    'burrowing-snagret': { tutorial: [], forest: [], f_02: [5], f_04: [3, 6], l_02: [4] },
    'giant-breadbug': { y_02: [6] },
    emperor: { f_03: [7], l_01: [4], l_02: [10] },
    'beady-long-legs': { yakushima: [], y_01: [5], l_02: [14] },
    'man-at-legs': { t_02: [9], l_02: [13] },
    'raging-long-legs': { l_02: [15] },
    'pileated-snagret': { f_04: [7], l_02: [4] },
    'ranging-bloyster': { y_03: [7], l_02: [7] },
    'titan-dweevil': { l_03: [14] },
    'segmented-crawbster': { l_01: [10] },
    waterwraith: { y_04: [1, 2, 3, 4, 5] },
    'toady-bloyster': { yakushima: [] },
};

/** The day from which the game puts one above ground now and then; the others there are placed at his first visit. */
export const SOME_DAYS: Readonly<Partial<Record<BigOne, Readonly<Record<string, number>>>>> = { 'burrowing-snagret': { tutorial: 6 }, 'beady-long-legs': { yakushima: 31 } };

const pageOf = (id: BigOne): { readonly title: string; readonly how: string } => {
    const page = id === TOADY.id ? FOES.find(f => f.id === id) : SURPRISE_NOTES[id];
    guardNotNull(page, () => `no page on ${id}`);
    return page;
};
export const bigTitle = (id: BigOne): string => pageOf(id).title;
export const bossPin = (id: BigOne): string => `boss-${id}`;

export const BIG_SECTION = 'The big ones';

/* the toady one as Ref has it: once he has been where it lives */
const isMet = (id: BigOne): Condition => (id === TOADY.id ? { any: [hasBeen('perplexing-pool')] } : { flag: seenFlag(id) });
const beaten = (id: BigOne): Condition => ({ flag: beatenFlag(id) });
/* the area above ground whose map has a pin for it: not where it comes and goes */
const marksOf = (id: BigOne) => AREAS.filter(a => a.folder in BIG_WAITS[id] && SOME_DAYS[id]?.[a.folder] === undefined);
export const isMarkedIn = (area: Area, kind: number): boolean => BIG_ONES.some(b => b.kind === kind && marksOf(b.id).includes(area));
const marked = (id: BigOne) => marksOf(id).map(a => ({ locationId: a.id, pinId: bossPin(id) }));

const known = ({ id }: { readonly id: BigOne }): CatalogueMission => {
    const { title, how } = pageOf(id);
    const pins = marked(id);
    return { id: `big-${id}`, title, group: 'side', section: BIG_SECTION, done: beaten(id), when: isMet(id), revealWhen: isMet(id), detail: how, ...(pins.length > 0 ? { pins } : {}) };
};

const list = (all: readonly number[]): string => (all.length > 1 ? `sublevels ${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : `sublevel ${all[0]}`);

/** One row for each place and sublevel something waits on, though two of them wait there. */
const unmet: readonly CatalogueMission[] = AREAS.flatMap(area => [{ code: area.folder, id: area.id, name: area.name, been: hasBeen(area.id), cave: false }, ...area.caves.map(c => ({ code: c.code, id: c.id, name: c.name, been: { flag: caveFlag(c.id) }, cave: true }))]).flatMap(place => {
    const here = BIG_ONES.filter(b => b.id !== TOADY.id).flatMap(({ id }) => {
        const levels = BIG_WAITS[id][place.code];
        return levels ? [{ id, levels }] : [];
    });
    return [...new Set(here.map(h => h.levels.join('-')))].map((at): CatalogueMission => {
        const those = here.filter(h => h.levels.join('-') === at);
        const levels = those[0]?.levels ?? [];
        const pins = those.flatMap(({ id }) => marked(id).filter(p => p.locationId === place.id));
        const from = those.map(({ id }) => SOME_DAYS[id]?.[place.code]).find(day => day !== undefined);
        const when: Condition = { all: [place.been, ...(from === undefined ? [] : [{ counter: DAY_COUNTER, gte: from }]), { not: { all: those.map(({ id }) => isMet(id)) } }] };
        return {
            id: `big_${place.id}${place.cave ? `_${at}` : ''}`,
            title: `Something big ${place.cave ? `on ${list(levels)} of ${place.name}` : `in ${place.name}`}`,
            group: 'side',
            section: BIG_SECTION,
            done: { all: those.map(({ id }) => beaten(id)) },
            when,
            revealWhen: place.been,
            detail: place.cave ? 'Keep the group back until it has shown itself.' : from === undefined ? 'It lives in the ground at the south end. Keep the group well back until it has shown itself.' : 'It isn’t there every day. When it is, the Map has a "?" where it waits.',
            ...(pins.length > 0 ? { pins } : {}),
        };
    });
});

export const bigRows: readonly CatalogueMission[] = [...unmet, ...BIG_ONES.map(known)];
