import { createEvaluationContext, evaluate, findNextStep, getMissionStatus, isMissionAvailable, namesMatcher, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { HOW_TO_WIN } from '../../metroid/fixtures/fights.js';
import { HINT_STATE } from '../../metroid/hints.js';
import { HINT_TURNS } from '../fixtures/hint-turns.js';
import { errandOf, placeOf, Play } from '../fixtures/play.js';
import { PRIME2_KEYS, PRIME2_SKY_KEYS, PRIME2_UPGRADES } from '../items.js';
import { catalogue } from '../pack.js';
import { namePickup, pickupsIn } from '../pickups.js';
import { HINT_COUNT } from '../source.js';
import { PRIME2_WORLDS } from '../worlds.js';
import { CREATURES } from './creatures.js';
import { ERRANDS, laterHints, placeNamed, SAVE_STATION_HINTS, STORY } from './story.js';
import { walkthrough } from './walkthrough.js';

/* the story played through the pack's own source, on hand-made memory */
const steps = walkthrough.chapters.flatMap(c => c.steps);
const ITEMS = [...PRIME2_UPGRADES, ...PRIME2_KEYS];
const next = (play: Play): string | undefined => {
    const s = play.state();
    return findNextStep(walkthrough, s, createEvaluationContext(catalogue, s))?.step.id;
};
const missionIn = (s: GameState, id: string) => {
    const mission = catalogue.missions.find(m => m.id === id);
    if (!mission) throw new Error(`no mission ${id}`);
    const ctx = createEvaluationContext(catalogue, s);
    return isMissionAvailable(mission, s, ctx) ? getMissionStatus(mission, s, ctx) : 'locked';
};
const missed = (play: Play) => {
    const s = play.state();
    return catalogue.missions.filter(m => m.id.startsWith('missed-') && missionIn(s, m.id) !== 'locked').map(m => m.id);
};
const met = (c: Condition, s: GameState) => evaluate(c, s, createEvaluationContext(catalogue, s)) === 'met';

/* what a tip can say, and the item that takes */
const ASKS_FOR: ReadonlyArray<readonly [RegExp, string]> = [
    [/\ba missile\b/i, 'missile-launcher'],
    [/super missile/i, 'super-missile'],
    [/seeker/i, 'seeker-launcher'],
    [/(?<!power )\bbombs?\b/i, 'morph-ball-bomb'],
    [/power bomb/i, 'power-bomb'],
    [/\bboost/i, 'boost-ball'],
    [/spider ball|magnetic/i, 'spider-ball'],
    [/roll up|morph ball/i, 'morph-ball'],
    [/second jump/i, 'space-jump-boots'],
    [/deep water/i, 'gravity-boost'],
    [/\bswing/i, 'grapple-beam'],
    [/screw attack|somersault/i, 'screw-attack'],
    [/dark beam|black door/i, 'dark-beam'],
    [/light beam|white door/i, 'light-beam'],
    [/annihilator|grey door/i, 'annihilator-beam'],
    [/echo visor/i, 'echo-visor'],
    [/dark visor/i, 'dark-visor'],
    [/violet gate/i, 'violet-translator'],
    [/amber (translator|gate)/i, 'amber-translator'],
    [/green shield/i, 'super-missile'],
    [/purple (shield|one)/i, 'seeker-launcher'],
];
const asked = (words: string): string[] => ASKS_FOR.filter(([phrase]) => phrase.test(words)).map(([, item]) => item);

describe('the table of places', () => {
    it("gives each of the game's 44 hints one place", () => {
        const all = [...STORY.flatMap(p => (p.hint === undefined ? [] : [p.hint])), ...SAVE_STATION_HINTS];
        expect(all.sort((a, b) => a - b)).toEqual(Array.from({ length: HINT_COUNT }, (_, i) => i));
    });

    it('takes no hint as a sign a place is behind that something at or before it raises', () => {
        for (const [i, p] of STORY.entries()) {
            const later = laterHints(p);
            for (const t of HINT_TURNS.filter(t => later.includes(t.hint) && t.turn === 'raise')) {
                const why = `${p.id}: hint ${t.hint} by ${t.world} ${t.room}`;
                const by = STORY.filter(q => (t.when === 'take' ? q.upgrade?.object === t.taken : q.world === t.world && q.room === t.room));
                /* a room she comes to several times raises one hint each time */
                expect(by.length === 0 || by.some(q => STORY.indexOf(q) >= i), why).toBe(true);
                if (t.when === 'visit') expect.fail(`${why}: only walking in raises it`);
            }
        }
    });

    it.each([...STORY, ...ERRANDS].map(p => [p.id, p] as const))('%s: lists what its own words ask for', (_, p) => {
        const words = `${p.title} ${p.text}`.replaceAll(p.name, '');
        for (const item of asked(words)) expect(p.needs ?? [], words).toContain(item);
    });

    it('names every upgrade there as the pickups do, in its own room', () => {
        for (const p of [...STORY, ...ERRANDS]) {
            if (!p.upgrade) continue;
            const { item, object } = p.upgrade;
            const found = pickupsIn(p.world).find(a => a.object === object);
            expect([found?.room, found && namePickup(found).itemId], p.id).toEqual([p.room, item]);
        }
    });

    it('leads to every key of the dark temples, and to every upgrade but four no hint tells of', () => {
        const led = new Set([...STORY, ...ERRANDS].flatMap(p => (p.upgrade ? [p.upgrade.item] : [])));
        const lying = PRIME2_WORLDS.flatMap(w => pickupsIn(w.id)).flatMap(p => namePickup(p).itemId ?? []);
        const sky = new Set(PRIME2_SKY_KEYS.map(k => k.id));
        expect(lying.filter(id => !led.has(id) && !sky.has(id)).sort()).toEqual(['darkburst', 'sonic-boom', 'sunburst']);
    });
});

describe('ECHOES-08: Next names a place once the game has sent her there', () => {
    it('goes through every place in its turn, and is asked for nothing she lacks', () => {
        const play = new Play().visit('temple-grounds', 0);
        const seen: string[] = [];
        const see = () => seen.push(next(play) ?? 'none');
        const has = (ids: readonly string[] = []) => ids.filter(id => !play.state().inventory?.includes(id));
        for (const p of STORY) {
            /* the compound is named as she goes through the hive */
            if (p.id === 'gfmc-compound') {
                see();
                play.visit('temple-grounds', 17);
            }
            if (p.id === 'sky-temple-gateway') {
                see();
                for (const w of PRIME2_WORLDS) for (const k of pickupsIn(w.id)) if (namePickup(k).kind === 'sky-temple-keys') play.take(w.id, k.object);
            }
            for (const e of p.errands ?? []) {
                see();
                expect(has(e.needs), e.id).toEqual([]);
                play.fetch(e);
            }
            see();
            expect(met(placeNamed(p), play.state()), p.id).toBe(true);
            const now = next(play);
            for (const s of steps.find(s => s.id === now)?.shows ?? []) if ('item' in s && PRIME2_UPGRADES.some(u => u.id === s.item)) expect(has([s.item]), `ECHOES-27: the picture of ${p.id}`).toEqual([]);
            /* the dark temples' own prize opens the door past them */
            expect(has(p.needs), p.id).toEqual([]);
            play.reach(p);
        }
        see();
        const shown = steps.map(s => s.id).filter(id => !id.endsWith('-prize') && id !== 'before-great-temple');
        expect(seen).toEqual(shown);
    });

    it('has a pin for every step but those that name no one place', () => {
        expect(steps.filter(s => s.pinId === undefined).map(s => s.id)).toEqual(['before-gfmc-compound', 'before-great-temple', 'find-sky-temple-keys']);
    });

    it('has a title of its own for each time she is sent to one room', () => {
        const titles = steps.map(s => s.title);
        expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
    });

    it.each(STORY.filter(p => p.prize).map(p => p.id))('stays at %s between the fight and its prize', id => {
        const place = placeOf(id);
        const play = new Play().upTo(id).do(place);
        expect(next(play)).toBe(`${id}-prize`);
        expect(missed(play)).toEqual([]);
        if (place.upgrade) play.take(place.world, place.upgrade.object);
        expect(next(play)).toBe(id === 'hive-temple' ? 'hive-energy' : 'dark-torvus-energy');
    });

    it('sends her for the launcher she walked past, not to the temple it opens the way to', () => {
        const play = new Play().visit('temple-grounds', 17).visit('temple-grounds', 43);
        expect(next(play)).toBe('gfmc-compound');
        /* its fight won: the temple's hint is up, and a red shield bars the way there */
        play.do(placeOf('gfmc-compound'));
        expect(play.hints[3]).toBe(HINT_STATE.waiting);
        expect(next(play)).toBe('gfmc-compound');
        expect(next(play.take('temple-grounds', 0x242b01ec))).toBe('great-temple');
    });
});

describe('ECHOES-11: the last fights', () => {
    it('are told of by the bosses’ own pages, and by no step on the way there', () => {
        const last = walkthrough.chapters.at(-1)?.steps.filter(s => ['sanctum', 'way-out'].includes(s.id)) ?? [];
        expect(last).toHaveLength(2);
        for (const s of last) expect(s.text, s.id).not.toMatch(HOW_TO_WIN);
        const pages = CREATURES.filter(c => c.isBoss && ['Emperor Ing 1', 'Dark Samus 4'].some(key => c.of.includes(key)));
        expect(pages).toHaveLength(2);
        for (const p of pages) expect(p.how).toMatch(HOW_TO_WIN);
        /* and the page she reads from the reactor on doesn't tell of the end */
        expect(CREATURES.find(c => c.of.includes('Dark Samus 1'))?.how).not.toMatch(/charge:|draws? in/);
    });
});

describe('ECHOES-09: in any order', () => {
    const REST = ['find-sky-temple-keys', 'way-out'];

    it.each(STORY.map((p, i) => [p.id, i] as const))('skipping %s, Next goes on and never back to a place that is done', (id, skipped) => {
        const play = new Play().visit('temple-grounds', 17);
        const done = new Set<string>();
        for (const [i, p] of STORY.entries()) {
            if (i === skipped) continue;
            for (const e of p.errands ?? []) play.fetch(e);
            play.reach(p);
            done.add(p.id);
            const at = next(play);
            if (at !== undefined && !REST.includes(at)) expect(done.has(at.replace('-prize', '')), `${at} after ${p.id}`).toBe(false);
            /* by the place after the next, the story has gone on */
            if (i > skipped + 1 && placeOf(id).together === undefined && p.together === undefined) expect(at, `after ${p.id}`).not.toBe(id);
        }
    });

    it('the three keys of a temple in any order, then the temple', () => {
        for (const together of new Set(STORY.flatMap(p => p.together ?? []))) {
            const batch = STORY.filter(p => p.together === together);
            const [first] = batch;
            const keys = batch.slice(0, 3);
            if (!first) throw new Error('no batch');
            const play = new Play().upTo(first.id);
            for (const [i, p] of [...keys].reverse().entries()) {
                expect(next(play)).toBe(first.id);
                play.reach(p);
                if (i === 2) expect(next(play)).toBe(batch[3]?.id);
            }
        }
    });

    it('a key found before its hint is no step', () => {
        const key = placeOf('battleground');
        const play = new Play().upTo('ing-cache-1');
        if (key.upgrade) play.take(key.world, key.upgrade.object);
        play.reach(placeOf('ing-cache-1'));
        expect(play.hints[12]).toBe(HINT_STATE.done);
        expect(next(play)).toBe('doomed-entry');
        play.reach(placeOf('doomed-entry'));
        expect(next(play)).toBe('trial-tunnel');
    });

    it('keeps the bombs first when the temple is walked round, and never once past the talk', () => {
        const play = new Play().upTo('agon-energy-controller');
        expect(next(play)).toBe('agon-temple');
        expect(next(play.fetch(errandOf('agon-temple')))).toBe('agon-energy-controller');
        const round = new Play().upTo('agon-energy-controller').reach(placeOf('agon-energy-controller'));
        expect(next(round)).toBe('portal-terminal');
        expect(missed(round)).toEqual(['missed-agon-temple']);
    });
});

describe('ECHOES-10: Side Quests', () => {
    it('lists nothing left behind while she takes things as they come', () => {
        const play = new Play().visit('temple-grounds', 17);
        for (const p of STORY) {
            for (const e of p.errands ?? []) play.fetch(e);
            play.reach(p);
            expect(missed(play), `after ${p.id}`).toEqual([]);
        }
    });

    it.each(STORY.filter(p => p.upgrade && p.id !== 'great-temple-fourth').map(p => p.id))('keeps what she went on without at %s until she holds it', id => {
        const place = placeOf(id);
        const play = new Play();
        for (const p of STORY) if (p !== place) play.reach(p);
        expect(missionIn(play.state(), `missed-${id}`)).toBe('active');
        play.reach(place);
        expect(missionIn(play.state(), `missed-${id}`)).toBe('locked');
    });

    it('counts the Sky Temple Keys from the last talk on, or from the first one found, and not down as they are given back', () => {
        const keys = PRIME2_WORLDS.flatMap(w => pickupsIn(w.id).filter(p => namePickup(p).kind === 'sky-temple-keys').map(p => [w.id, p] as const));
        expect(keys).toHaveLength(9);
        const play = new Play().upTo('great-temple-fourth');
        expect(missionIn(play.state(), 'sky-temple-keys')).toBe('locked');
        const [first, ...rest] = keys;
        if (!first) throw new Error('no key');
        play.take(first[0], first[1].object);
        expect(missionIn(play.state(), 'sky-temple-keys')).toBe('active');
        for (const [world, p] of rest) play.take(world, p.object);
        for (const [, p] of keys) play.held.delete(p.item);
        expect(play.state().counters?.['skyTempleKeys']).toBe(9);
        expect(missionIn(play.state(), 'sky-temple-keys-found')).toBe('done');
    });
});

describe('ECHOES-11: words that wait', () => {
    it('no step, chapter or side quest names an item before it is held, bar one it needs', () => {
        const play = new Play().visit('temple-grounds', 17);
        const check = (id: string, words: readonly string[]) => {
            const held = new Set(play.state().inventory);
            const unheld = ITEMS.filter(i => !held.has(i.id)).map(i => i.name);
            for (const w of words) expect(namesMatcher(unheld)(w), `${id}: ${w}`).toBe(false);
        };
        for (const p of STORY) {
            for (const e of p.errands ?? []) {
                check(e.id, [e.title, e.text]);
                play.fetch(e);
            }
            check(p.id, [p.title, p.text, ...(p.prize ? [p.prize.title] : []), ...(p.before ? [p.before.title, p.before.text] : [])]);
            play.reach(p);
        }
    });
});
