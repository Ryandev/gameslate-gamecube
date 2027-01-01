import { createEvaluationContext, findNextStep, type Condition, type GameState } from '@mabelguide/sdk';
import { playAsNext } from '@mabelguide/sdk/testing';
import { describe, expect, it } from 'vitest';
import { fakeRe4Mem1, fakeRe4Memory } from '../fixtures/fake-re4.js';
import { RE4_KEYS, RE4_TREASURES, RE4_WEAPONS } from '../items.js';
import { DOORS_SET, doneIn, doorOpened, holds, STORY_SET, told, took } from '../marks.js';
import { catalogue } from '../pack.js';
import { findRoom, roomFlagsSet, ROOMS, roomId, TAKEN_SET } from '../rooms.js';
import { re4State, readRe4Raw } from '../source.js';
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
    get next(): string | undefined {
        const s = this.state();
        return findNextStep(walkthrough, s, createEvaluationContext(catalogue, s))?.step.id;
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
        ['the stone of sacrifice, while the door still opens', 12, 'stone-of-sacrifice', doneIn(0x225, 1), 'lion-door'],
    ] as const)('%s', (_, chapter, item, mark, next) => {
        const play = inChapter(chapter, holds(item));
        expect(play.next).toBe(next);
        use(play, item, mark);
        expect(play.next).toBe(next);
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
        expect([at().next, at(0x11d).next, at(0x11e).next, at(0x11d, 0x11e).next]).toEqual(['two-paths', 'path-end-left', 'path-end-right', 'path-end-right']);
        const past = at(0x11e);
        past.make(doorOpened(15));
        expect(past.next).toBe('cable-car');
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

    it('the ride out has a Next until it is over', () => {
        const play = new Play();
        play.chapter = 18;
        play.entered.add(0x333);
        expect(play.next).toBe('sea-cave');
        play.make(doneIn(0x333, 0));
        expect(play.next).toBe('sea-cave');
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
            'gallery-pictures': ['gallery-key'],
            'maze-door': ['blue-moonstone'],
            'tile-picture': ['stone-tablet'],
            'back-to-leon': ['salazar-family-insignia'],
            'mine-door': ['key-to-the-mine'],
            'lion-door': ['stone-of-sacrifice'],
            freezer: ['freezer-card-key'],
            'waste-disposal': ['waste-disposal-card-key'],
            'open-cell': ['storage-room-card-key'],
            'emergency-lock': ['emergency-lock-card-key'],
            'sea-cave': ['jet-ski-key'],
        });
    });

    it('shows the thing it is to bring home', () => {
        const shows = (id: string) => walkthrough.chapters.flatMap(c => c.steps).find(s => s.id === id)?.shows;
        expect(shows('barn')).toEqual([{ item: 'false-eye' }]);
        expect(shows('forest-road')).toBeUndefined();
    });

    it('needs nothing that is set in place one at a time: a set one would read as missing', () => {
        const oneAtATime = ['-sword$', '-ornament$', '-grail$', '^piece-of-the-holy-beast-'].map(p => new RegExp(p));
        expect(STEPS.flatMap(s => s.needs ?? []).filter(id => oneAtATime.some(p => p.test(id)))).toEqual([]);
    });

    it('starts from a place the player knows: its room is one the map has', () => {
        expect(walkthrough.chapters.flatMap(c => c.steps).every(s => ROOMS.some(r => roomId(r.no) === s.locationId))).toBe(true);
    });
});
