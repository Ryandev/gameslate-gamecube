import { describe, expect, it } from 'vitest';
import { NEXT_GROW, NEXT_GROW_CHOOSING, nextArea, nextFlag, nextLanding, nextOnion } from './flags.js';
import { PART_NOTES } from './guide/part-notes.js';
import { canFetch, NEXT_FLAGS, pickNext, type Now, type Pikmin } from './next.js';
import { PARTS } from './parts.js';
import { AREAS, COLOURS, type Colour } from './stages.js';

const OPTIONAL = PARTS.filter(p => p.optional).map(p => p.id);
/* how many parts open each area (the disc's aiconst.bin) */
const OPENS = [0, 1, 5, 12, 29];
const areaAt = (stage: number): string => {
    const area = AREAS.find(a => a.stage === stage);
    if (!area) throw new Error(`no area ${stage}`);
    return area.id;
};
const openAt = (parts: number): Set<string> => new Set(OPENS.flatMap((from, stage) => (parts >= from ? [areaAt(stage)] : [])));
const none: Pikmin = { blue: 0, red: 0, yellow: 0 };

/** He is in the area, or choosing one, with these; every part as far from the ship as it is in the list. */
const pick = (area: string | undefined, has: Partial<Pikmin>, more: { ship?: readonly string[]; onions?: readonly Colour[]; far?: Readonly<Record<string, number>> } = {}): string | undefined => {
    const ship = more.ship ?? [];
    const now: Now = { area, open: openAt(ship.length), onions: new Set(more.onions ?? COLOURS), has: { ...none, ...has }, onShip: id => ship.includes(id), fromShip: id => more.far?.[id] ?? PART_NOTES.findIndex(p => p.id === id) };
    return pickNext(now);
};
const partsOf = (...areas: string[]): string[] => PART_NOTES.filter(p => areas.includes(p.area)).map(p => p.id);

describe('what to do next, case by case', () => {
    it('PIKMIN-36: a part waits until he has as many of each colour as its way takes', () => {
        const can = (id: string, has: Partial<Pikmin>): boolean => PART_NOTES.some(p => p.id === id && canFetch(p, { ...none, ...has }));
        /* thrown up a ledge no other colour reaches */
        expect([can('un14', { yellow: 9, blue: 90 }), can('un14', { yellow: 10 })]).toEqual([false, true]);
        expect([can('un13', { blue: 40, red: 19 }), can('un13', { blue: 40, red: 20 })]).toEqual([false, true]);
        expect([can('uf03', { blue: 40, yellow: 40, red: 19 }), can('uf03', { yellow: 1, red: 20 })]).toEqual([false, true]);
        expect([can('uf07', { red: 40 }), can('uf07', { red: 19, blue: 1 })]).toEqual([false, true]);
    });

    it('PIKMIN-36: day 2 with only the first part: the Forest of Hope, whether he is choosing or still there', () => {
        const only = { ship: ['ust5'], onions: ['red'] as const };
        expect(pick(undefined, { red: 25 }, only)).toBe(nextLanding('forest-of-hope'));
        expect(pick('impact-site', { red: 25 }, only)).toBe(nextArea('forest-of-hope'));
    });

    it('PIKMIN-36: where a new colour waits, its Onion comes first', () => {
        expect(pick('forest-of-hope', { red: 60 }, { ship: ['ust5'], onions: ['red'] })).toBe(nextOnion('yellow'));
        expect(pick('forest-navel', { red: 60, yellow: 60 }, { ship: partsOf('forest-of-hope'), onions: ['red', 'yellow'] })).toBe(nextOnion('blue'));
        expect(pick(undefined, { red: 60, yellow: 60 }, { ship: [...partsOf('forest-of-hope').slice(0, 4), 'ust5'], onions: ['red', 'yellow'] })).toBe(nextLanding('forest-navel'));
    });

    it('PIKMIN-36: all done there that needs no blue: the next area', () => {
        const noBlue = ['ust5', 'ust4', 'uf01', 'un07', 'un01', 'un04'];
        expect(pick('forest-of-hope', { red: 80, yellow: 40 }, { ship: noBlue, onions: ['red', 'yellow'] })).toBe(nextArea('forest-navel'));
    });

    it('PIKMIN-36: a part the ship needs before one it can do without, however near', () => {
        const near = { un04: 1, uf01: 900, un07: 800 };
        const has = { red: 40, yellow: 20 };
        const but = { onions: ['red', 'yellow'] as const, far: near };
        expect(pick('forest-of-hope', has, { ...but, ship: ['ust5', 'ust4', 'un01'] })).toBe(nextFlag('un07'));
        expect(pick('forest-of-hope', has, { ...but, ship: ['ust5', 'ust4', 'un01', 'un07', 'uf01'] })).toBe(nextFlag('un04'));
    });

    it('PIKMIN-36: of the areas he may choose, the one where most of what the ship needs can be fetched', () => {
        const ship = [...partsOf('forest-of-hope'), 'ust5'];
        /* the Impact Site has one for these, the Forest Navel many */
        expect(pick(undefined, { red: 40, yellow: 40, blue: 40 }, { ship })).toBe(nextLanding('forest-navel'));
        /* with too few red for the fire there, the one in the pond */
        expect(pick(undefined, { yellow: 1, blue: 20 }, { ship: [...ship, 'un05', 'uf10'] })).toBe(nextLanding('impact-site'));
        /* one it needs before two it can do without */
        const but = PARTS.map(p => p.id).filter(id => !['un10', 'un14', 'un12'].includes(id));
        expect(pick('forest-navel', { red: 40, yellow: 40, blue: 40 }, { ship: but })).toBe(nextArea('impact-site'));
        /* where only what it can do without is left, that */
        const all = PARTS.map(p => p.id).filter(id => id !== 'un09' && id !== 'un11');
        expect(pick('impact-site', { red: 60 }, { ship: all })).toBe(nextArea('forest-navel'));
    });

    it('PIKMIN-36: more Pikmin only when nothing anywhere can be done with those he has', () => {
        expect(pick('impact-site', { red: 5 }, { onions: ['red'] })).toBe(NEXT_GROW);
        const ship = [...partsOf('forest-of-hope'), 'ust5'];
        expect(pick('distant-spring', { red: 9 }, { ship })).toBe(NEXT_GROW);
        expect(pick(undefined, { red: 9 }, { ship })).toBe(NEXT_GROW_CHOOSING);
        expect(pick('final-trial', none, { ship: PARTS.map(p => p.id) })).toBeUndefined();
    });
});

interface Played {
    readonly day: number;
    readonly steps: readonly string[];
}

/**
 * A whole game, day after day, by a player who does what Next says and nothing else. An Onion
 * found gives its first Pikmin, a day grows `grows` of every colour he has, and `aDay` parts at
 * most come home before the sun sets.
 */
function play({ grows, aDay }: { readonly grows: number; readonly aDay: number }): { days: Played[]; ship: string[] } {
    const ship: string[] = [];
    const onions = new Set<Colour>(['red']);
    const has: Record<Colour, number> = { ...none };
    const days: Played[] = [];
    const now = (area: string | undefined): Now => ({ area, open: openAt(ship.length), onions, has, onShip: id => ship.includes(id), fromShip: id => PART_NOTES.findIndex(p => p.id === id) });
    /* nothing he could do is ever passed over for growing */
    const idle = (): boolean => PART_NOTES.every(p => ship.includes(p.id) || !openAt(ship.length).has(p.area) || !canFetch(p, has)) && AREAS.every(a => !a.onion || onions.has(a.onion) || !openAt(ship.length).has(a.id));
    for (let day = 1; day <= 90 && ship.length < PARTS.length; day++) {
        const steps: string[] = [];
        const step = (area: string | undefined): string => {
            const next = pickNext(now(area));
            if (next === undefined) throw new Error(`day ${day}: nothing to do with ${ship.length} parts`);
            expect(NEXT_FLAGS).toContain(next);
            if (next === NEXT_GROW || next === NEXT_GROW_CHOOSING) expect(idle(), `day ${day}: told to grow`).toBe(true);
            steps.push(next);
            return next;
        };
        const landing = day === 1 ? nextLanding('impact-site') : step(undefined);
        const area = AREAS.find(a => nextLanding(a.id) === landing)?.id ?? 'impact-site';
        expect(openAt(ship.length).has(area)).toBe(true);
        if (day === 1) COLOURS.forEach(c => onions.has(c) && (has[c] += grows));
        for (let home = 0; home < aDay && ship.length < PARTS.length; ) {
            const next = step(area);
            const colour = COLOURS.find(c => nextOnion(c) === next);
            const part = PART_NOTES.find(p => nextFlag(p.id) === next);
            if (colour) {
                expect(AREAS.find(a => a.id === area)?.onion).toBe(colour);
                onions.add(colour);
                has[colour] += 5;
            } else if (part) {
                expect(part.area).toBe(area);
                expect(canFetch(part, has)).toBe(true);
                /* never one the ship can do without while one it needs could be fetched here */
                if (OPTIONAL.includes(part.id)) expect(PART_NOTES.filter(p => p.area === area && !OPTIONAL.includes(p.id) && !ship.includes(p.id) && canFetch(p, has))).toEqual([]);
                ship.push(part.id);
                home++;
            } else break;
        }
        COLOURS.forEach(c => onions.has(c) && (has[c] += grows));
        days.push({ day, steps });
    }
    return { days, ship };
}

describe('what to do next, over whole games', () => {
    it.each([{ grows: 25, aDay: 2 }, { grows: 40, aDay: 3 }, { grows: 60, aDay: 1 }, { grows: 8, aDay: 2 }, { grows: 3, aDay: 3 }])('PIKMIN-36: a player who only does what it says brings home every part ($grows a day, $aDay parts)', ({ grows, aDay }) => {
        const { ship } = play({ grows, aDay });
        expect([...ship].sort()).toEqual(PARTS.map(p => p.id).sort());
        expect(ship.at(-1)).toBe('un11');
    });

    it('PIKMIN-36: at an ordinary pace the 25 the ship needs are home well before day 30', () => {
        const { days, ship } = play({ grows: 25, aDay: 2 });
        expect(days.length).toBeLessThanOrEqual(25);
        expect(days.slice(0, 4).map(d => d.steps)).toEqual([
            [nextFlag('ust5'), nextArea('forest-of-hope')],
            [nextLanding('forest-of-hope'), nextOnion('yellow'), nextFlag('ust4'), nextFlag('uf01')],
            [nextLanding('forest-of-hope'), nextFlag('un07'), nextFlag('un01')],
            [nextLanding('forest-navel'), nextOnion('blue'), nextFlag('un02'), nextFlag('un05')],
        ]);
        expect(ship).toHaveLength(30);
    });
});
