import { createEvaluationContext, findNextStep, type Condition, type GameState } from '@mabelguide/sdk';
import { playAsNext } from '@mabelguide/sdk/testing';
import { describe, expect, it } from 'vitest';
import { fakeRe4Mem1, fakeRe4Memory } from '../fixtures/fake-re4.js';
import { USED } from '../fixtures/used-marks.js';
import { RE4_KEYS, RE4_TREASURES, RE4_WEAPONS } from '../items.js';
import { DOORS_SET, doneIn, doorOpened, holds, STORY_SET, told, took } from '../marks.js';
import { nextFlag } from '../next-flag.js';
import { catalogue } from '../pack.js';
import { findRoom, roomFlagsSet, ROOMS, roomId, TAKEN_SET, WITHOUT_MAP } from '../rooms.js';
import { re4State, readRe4Raw } from '../source.js';
import { pictureId } from './enemies.js';
import { ABOUT } from './step-pictures.js';
import { STORY, type StoryStep } from './story.js';
import { walkthrough } from './walkthrough.js';

/* REFOUR-21: the story played through the pack's own reader, on hand-made memory: each step's own mark is
 * made as the game makes it, in the story's order. */

const numberOf = (id: string): number => {
    const no = [...RE4_WEAPONS, ...RE4_KEYS, ...RE4_TREASURES].find(i => i.id === id)?.nos[0];
    if (no === undefined) throw new Error(`no thing ${id}`);
    return no;
};

class Play {
    readonly sets: Record<string, number[]> = { [TAKEN_SET]: Array(32).fill(0), [STORY_SET]: Array(32).fill(0), [DOORS_SET]: Array(8).fill(0), ...Object.fromEntries(ROOMS.map(r => [roomFlagsSet(r.no), [0, 0, 0, 0]])) };
    readonly held = new Set<string>();
    readonly entered = new Set<number>([0x100]);
    chapter = 0;
    /** Makes what the condition asks for; of several ways, the first. */
    make(c: Condition): void {
        if ('any' in c && c.any[0]) this.make(c.any[0]);
        else if ('all' in c) c.all.forEach(part => this.make(part));
        else if ('has' in c) this.held.add(c.has);
        else if ('flag' in c) this.entered.add(parseInt(c.flag.slice(c.flag.indexOf('.r') + 2), 16));
        else if ('counter' in c && 'gte' in c) this.chapter = Number(c.gte);
        else if ('bit' in c) {
            const set = this.sets[c.bit.set];
            if (!set) throw new Error(`no set ${c.bit.set}`);
            set[c.bit.index] = (set[c.bit.index] ?? 0) | c.bit.mask;
        } else throw new Error(`nothing makes ${JSON.stringify(c)}`);
    }
    state(room = 0x100): GameState {
        const raw = readRe4Raw(
            fakeRe4Memory(
                fakeRe4Mem1({
                    room,
                    chapter: this.chapter,
                    taken: this.sets[TAKEN_SET] ?? [],
                    story: this.sets[STORY_SET] ?? [],
                    doors: this.sets[DOORS_SET] ?? [],
                    held: [...this.held].map(id => ({ no: numberOf(id), count: 1 })),
                    rooms: ROOMS.map(r => ({ room: r.no, entered: this.entered.has(r.no) ? 0x80 : 0, flags: this.sets[roomFlagsSet(r.no)] ?? [] })),
                }),
            ),
        );
        if (!raw) throw new Error('no read');
        return re4State(raw, 1);
    }
    nextIn(room: number) {
        const s = this.state(room);
        return findNextStep(walkthrough, s, createEvaluationContext(catalogue, s))?.step;
    }
    get next(): string | undefined {
        return this.nextIn(0x100)?.id;
    }
}

const STEPS: readonly StoryStep[] = STORY.flatMap(c => c.steps);
const LAST = STEPS.at(-1)?.id;
/* at the lever, Play makes the first of the two: the left-hand path */
const LEFT_WAY = STEPS.filter(s => s.id !== 'path-end-right');

describe('REFOUR-21: what Next says', () => {
    it('follows the story a step at a time, each ended by its own mark', () => {
        const play = new Play();
        for (const [i, step] of LEFT_WAY.entries()) {
            expect(play.next).toBe(step.id);
            play.make(step.mark);
            if (step.id !== LAST) expect(play.next).toBe(LEFT_WAY[i + 1]?.id);
        }
        expect(play.next).toBeUndefined();
    });

    it('goes on past what an easier game leaves out, and past keys that are used up', () => {
        const play = new Play();
        play.chapter = 6;
        expect(play.next).toBe('ramparts');
        play.entered.add(0x208);
        expect(play.next).toBe('hall-of-water');
        play.chapter = 8;
        expect(play.next).toBe('dining');
    });

    it('is the chapter’s first step again only in a new game', () => {
        const play = new Play();
        play.chapter = 12;
        expect(play.next).toBe('ruins-hatch');
        play.chapter = 0;
        play.entered.clear();
        expect(play.next).toBe('forest-road');
    });

    it('names nothing the pack still holds back', () => {
        const { seen, told } = playAsNext(catalogue);
        expect(seen).toHaveLength(LEFT_WAY.length);
        expect(told).toEqual([]);
    });
});

describe('REFOUR-21: a thing that is used up', () => {
    const inChapter = (chapter: number, ...marks: Condition[]): Play => {
        const play = new Play();
        play.chapter = chapter;
        marks.forEach(m => play.make(m));
        return play;
    };
    /** Uses it: gone from the case, and the game's own mark of where it went. */
    const use = (play: Play, item: string, mark: Condition): void => {
        expect(play.held.delete(item)).toBe(true);
        play.make(mark);
    };

    it('the queen’s grail, set before the king’s is fetched, is not asked for again', () => {
        const play = inChapter(10, told(69), holds('queens-grail'));
        expect(play.next).toBe('kings-grail');
        use(play, 'queens-grail', doneIn(0x211, 1));
        expect(play.next).toBe('kings-grail');
        play.make(took(10));
        expect(play.next).toBe('grails');
    });

    it('the king’s grail, fetched or set first, leaves the queen’s to fetch', () => {
        const play = inChapter(10, told(69), took(10), holds('kings-grail'));
        expect(play.next).toBe('queens-grail');
        use(play, 'kings-grail', doneIn(0x211, 0));
        expect(play.next).toBe('queens-grail');
        play.make(holds('queens-grail'));
        expect(play.next).toBe('grails');
        use(play, 'queens-grail', doneIn(0x211, 1));
        play.make(told(123));
        expect(play.next).toBe('drawbridge-hall');
    });

    it.each([
        ['the lion, set in the castle hall before the other two', 10, 'lion-ornament', doneIn(0x201, 6), 'ornaments'],
        ['the eagle, set in the door before the last piece is won', 16, 'piece-of-the-holy-beast-eagle', doneIn(0x31c, 5), 'ruins-tower'],
        ['the last piece, set in the door before the others', 16, 'piece-of-the-holy-beast-serpent', doneIn(0x31c, 4), 'ruins-door'],
        ['the stone tablet, while the picture still opens the way', 9, 'stone-tablet', doneIn(0x20e, 4), 'tile-picture'],
        ['the stone of sacrifice, in the lion’s door', 12, 'stone-of-sacrifice', doneIn(0x225, 1), 'lion-door', 'lion-lift'],
    ] as const)('%s', (_, chapter, item, mark, next, then: string = next) => {
        const play = inChapter(chapter, holds(item));
        expect(play.next).toBe(next);
        use(play, item, mark);
        expect(play.next).toBe(then);
    });

    it('nothing is asked for again as it is used: every step ended by holding a thing has a mark for its use', () => {
        const endsByHolding = (c: Condition): boolean => ('any' in c ? c.any.every(endsByHolding) : 'all' in c ? c.all.some(endsByHolding) : 'has' in c);
        expect(STEPS.filter(s => endsByHolding(s.mark)).map(s => s.id)).toEqual([]);
    });
});

describe('REFOUR-21: what can be done in another order', () => {
    it('the church reached by the swamp, without what opens it: the waterfall is still to do', () => {
        const play = new Play();
        play.chapter = 3;
        [0x10b, 0x11b, 0x11a, 0x119, 0x118].forEach(no => play.entered.add(no));
        expect(play.next).toBe('to-waterfall');
        play.entered.add(0x10c);
        expect(play.next).toBe('waterfall');
        play.make(took(9));
        expect(play.next).toBe('church-open');
        play.make(doorOpened(3));
        expect(play.next).toBe('church-lights');
    });

    it('REFOUR-33: of the two paths, it asks for the key of the one he is on', () => {
        const at = (...rooms: number[]) => {
            const play = new Play();
            play.chapter = 5;
            rooms.forEach(no => play.entered.add(no));
            return play;
        };
        const [LEVER, LEFT, RIGHT] = [0x11c, 0x11d, 0x11e];
        expect(at().nextIn(LEVER)?.id).toBe('two-paths');
        expect([at(LEFT), at(RIGHT), at(LEFT, RIGHT)].map(p => p.nextIn(LEVER)?.id)).toEqual(['path-end-left', 'path-end-right', 'path-end-right']);
        /* he looked at one and came back for the other: where he stands says which */
        expect([LEFT, RIGHT].map(no => at(LEFT, RIGHT).nextIn(no)?.id)).toEqual(['path-end-left', 'path-end-right']);
        const past = at(RIGHT);
        past.make(doorOpened(15));
        expect(past.next).toBe('cable-car');
        /* at the lever again with both behind him, he goes back for the one he has the key to */
        for (const won of [holds('camp-key'), doorOpened(11)]) {
            const back = at(LEFT, RIGHT);
            back.make(won);
            expect(back.nextIn(LEVER)?.id).not.toBe('path-end-right');
            expect(back.nextIn(RIGHT)?.id).not.toBe('path-end-left');
        }
        const needs = (id: string) => walkthrough.chapters.flatMap(c => c.steps).find(s => s.id === id)?.needs;
        expect([needs('path-end-left'), needs('path-end-right')]).toEqual([['camp-key'], ['old-key']]);
    });

    it('the garden reached without the goat: it is still to fetch', () => {
        const play = new Play();
        play.chapter = 7;
        play.make(doneIn(0x209, 6));
        [0x209, 0x20a, 0x20b].forEach(no => play.entered.add(no));
        play.make(took(18));
        play.make(holds('blue-moonstone'));
        expect(play.next).toBe('goat');
        play.make(holds('goat-ornament'));
        expect(play.next).toBe('maze-door');
        play.held.delete('goat-ornament');
        play.make(doneIn(0x201, 7));
        expect(play.next).toBe('maze-door');
    });

    it('the infrared scope taken first: the card is still to be written anew', () => {
        const play = new Play();
        play.chapter = STORY.findIndex(c => c.steps.some(s => s.id === 'freezer'));
        const steps = STORY[play.chapter]?.steps ?? [];
        steps.slice(0, steps.findIndex(s => s.id === 'freezer')).forEach(s => play.make(s.mark));
        play.make(took(26));
        expect(play.next).toBe('freezer');
        play.make(holds('waste-disposal-card-key'));
        expect(play.next).toBe('waste-door');
    });

    it('the ride out has a Next until it is over', () => {
        const play = new Play();
        play.chapter = 18;
        play.entered.add(0x333);
        expect(play.next).toBe('sea-cave');
        play.make(doneIn(0x333, 0));
        expect(play.next).toBe('ride-out');
        play.make(doneIn(0x333, 1));
        expect(play.next).toBeUndefined();
    });
});

describe('the steps', () => {
    it.each(STEPS.map(s => [s.id, s] as const))('%s: is in a room of the game, and needs what the game has', (_, step) => {
        expect(findRoom(step.room)).toBeDefined();
        for (const id of step.needs ?? []) expect(catalogue.items.map(i => i.id)).toContain(id);
    });

    it('a chapter has the game’s own number and waits for the one before it', () => {
        expect(STORY.map(c => c.no)).toEqual(['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '3-1', '3-2', '3-3', '3-4', '4-1', '4-2', '4-3', '4-4', '5-1', '5-2', '5-3', '5-4', 'Final']);
        expect(walkthrough.chapters.map(c => c.revealWhen)).toEqual([undefined, ...Array.from({ length: 18 }, (_, i) => ({ counter: 'chaptersDone', gte: i + 1 }))]);
    });

    it('REFOUR-33: lists the thing it uses up', () => {
        const needs = Object.fromEntries(walkthrough.chapters.flatMap(c => c.steps).flatMap(s => (s.needs ? [[s.id, s.needs]] : [])));
        expect(needs).toEqual({
            'valley-gate': ['hexagonal-emblem'],
            'village-door': ['insignia-key'],
            'church-open': ['round-insignia'],
            'path-end-left': ['camp-key'],
            'path-end-right': ['old-key'],
            'eye-gate': ['false-eye'],
            dungeon: ['prison-key'],
            'gallery-upstairs': ['gallery-key'],
            'tile-picture': ['stone-tablet'],
            'back-to-leon': ['salazar-family-insignia'],
            'mine-door': ['key-to-the-mine'],
            'lion-door': ['stone-of-sacrifice'],
            freezer: ['freezer-card-key'],
            'waste-door': ['waste-disposal-card-key'],
            'open-cell': ['storage-room-card-key'],
            'emergency-lock': ['emergency-lock-card-key'],
            'sea-cave': ['jet-ski-key'],
        });
    });

    it.each(STEPS.filter(s => s.needs).map(s => [s.id, s] as const))('REFOUR-33: %s: what it used up is not asked for again', (id, step) => {
        const play = new Play();
        play.chapter = STORY.findIndex(c => c.steps.some(s => s.id === id));
        const before = STORY[play.chapter]?.steps ?? [];
        before.slice(0, before.findIndex(s => s.id === id)).filter(s => s.id !== 'path-end-left').forEach(s => play.make(s.mark));
        if (id === 'path-end-right') play.entered.add(0x11e);
        step.needs?.forEach(n => play.held.add(n));
        expect(play.next).toBe(id);
        expect(play.state().flags[nextFlag(id)]).toBe(true);
        const used = USED[id];
        if (!used) throw new Error(`nothing says ${id}'s thing was used`);
        play.make(used);
        step.needs?.forEach(n => play.held.delete(n));
        const next = play.nextIn(0x100);
        expect(next?.id).not.toBe(id);
        expect((next?.needs ?? []).filter(n => step.needs?.includes(n))).toEqual([]);
    });

    it('shows the thing it is to bring home', () => {
        const shows = (id: string) => walkthrough.chapters.flatMap(c => c.steps).find(s => s.id === id)?.shows;
        expect(shows('barn')).toEqual([{ item: 'false-eye' }]);
        expect(shows('forest-road')).toBeUndefined();
    });

    it('REFOUR-34: each has a picture of its own: the thing it is about, or the built map of its place', () => {
        const steps = walkthrough.chapters.flatMap(c => c.steps);
        expect(steps.filter(s => !s.shows && ROOMS.some(r => roomId(r.no) === s.locationId && WITHOUT_MAP.has(r.no))).map(s => s.id)).toEqual([]);
        /* a slip in a step's name in the list of pictures would leave it with none */
        expect(Object.keys(ABOUT).filter(id => !steps.some(s => s.id === id))).toEqual([]);
        const pictured = new Set(catalogue.items.filter(i => i.icon).map(i => i.id));
        const items = steps.flatMap(s => (s.shows ?? []).flatMap(p => ('item' in p && p.item ? [p.item] : [])));
        expect(items.length).toBeGreaterThan(30);
        expect(items.filter(id => !pictured.has(id))).toEqual([]);
    });

    it('REFOUR-34: shows nobody, but the soldiers he has fought since he landed', () => {
        const people = walkthrough.chapters.flatMap(c => c.steps).flatMap(s => (s.shows ?? []).flatMap(p => ('actor' in p && p.actor ? [[s.id, p.actor]] : [])));
        expect(people).toEqual([['lorry', pictureId('Soldier Ganado')]]);
    });

    it('needs nothing that is set in place one at a time: a set one would read as missing', () => {
        const oneAtATime = ['-sword$', '-ornament$', '-grail$', '^piece-of-the-holy-beast-'].map(p => new RegExp(p));
        expect(STEPS.flatMap(s => s.needs ?? []).filter(id => oneAtATime.some(p => p.test(id)))).toEqual([]);
    });

    it('starts from a place the player knows: its room is one the map has', () => {
        expect(walkthrough.chapters.flatMap(c => c.steps).every(s => ROOMS.some(r => roomId(r.no) === s.locationId))).toBe(true);
    });
});
