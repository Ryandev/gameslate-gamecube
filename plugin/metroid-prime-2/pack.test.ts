import { checkCatalogue, evaluate, layoutCounterIds, spoilerProblems, spoilerView, type LocationMeta } from '@mabelguide/sdk';
import { playAsNext } from '@mabelguide/sdk/testing';
import { describe, expect, it } from 'vitest';
import { fakePrime2Mem1, fakePrime2Memory, type FakePrime2 } from './fixtures/fake-prime2.js';
import { everywhere, Play } from './fixtures/play.js';
import { drawnText } from './fixtures/drawn.js';
import { FOES, sweep, toldEarly } from './fixtures/told-early.js';
import { catalogue, prime2Pack } from './pack.js';
import { DARK_TEMPLES } from './inventory.js';
import { namePickup, pickupsIn } from './pickups.js';
import { prime2State, readPrime2Raw } from './source.js';
import { buildWorldMap, type PlacedObject, type PlacedRoom } from './tools/area-map.js';
import { PRIME2_WORLDS } from './worlds.js';

/* the dark rooms the story goes to; the disc's own halves are swept in tools/disc.test.ts */
const DARK_ROOMS: Readonly<Record<string, readonly number[]>> = {
    'temple-grounds': [42],
    'great-temple': [11],
    'agon-wastes': [25, 27, 36, 38, 47, 50, 67],
    'torvus-bog': [16, 28, 32, 43, 53, 59, 60],
    'sanctuary-fortress': [15, 35, 50, 53, 64],
};
const isDark = (world: string, room: number) => DARK_ROOMS[world]?.includes(room) ?? false;
const DOORS = ['any', 'missile', 'super-missile', 'seeker', 'power-bomb', 'dark', 'light', 'annihilator', 'violet', 'amber', 'emerald', 'cobalt'] as const;

/** Every room of every world, by hand: each with a door of each kind, its elevator, a portal and its pickups. */
const maps: Record<string, LocationMeta> = Object.fromEntries(
    PRIME2_WORLDS.map(w => {
        const rooms = Array.from({ length: w.rooms }, (_, index): PlacedRoom => {
            const [x, z] = [(index % 9) * 50, Math.floor(index / 9) * 50];
            const objects: PlacedObject[] = [{ kind: 'portal', at: [x, 0, z] }, ...DOORS.map((opens): PlacedObject => ({ kind: 'door', opens, at: [x + 5, 0, z + 5] }))];
            return {
                index,
                name: `Room ${index}`,
                dark: isDark(w.id, index),
                shownByStation: false,
                surfaces: [{ normal: [0, 1, 0], triangles: [[[x, 0, z], [x + 40, 0, z], [x, 0, z + 40]]], outlines: [] }],
                objects: w.lifts[index] ? [...objects, { kind: 'lift', at: [x, 0, z] }] : objects,
                pickups: new Map(pickupsIn(w.id).filter(p => p.room === index).map(p => [p.object, [x, 0, z] as const])),
            };
        });
        return [w.id, buildWorldMap(w, rooms).location];
    }),
);

function decode(f: FakePrime2) {
    const raw = readPrime2Raw(fakePrime2Memory(fakePrime2Mem1(f)));
    if (!raw) throw new Error('no read');
    return prime2State(raw, 1);
}

describe('ECHOES-16: the catalogue', () => {
    it('is one the core takes, and names nothing it holds back', () => {
        expect(checkCatalogue(catalogue)).toEqual([]);
        expect(spoilerProblems(catalogue)).toEqual([]);
    });

    it('lists only the missiles and rooms still to find', () => {
        expect(catalogue.collectibles.filter(set => set.rows === 'left').map(set => set.id)).toEqual(['missiles', 'rooms']);
    });

    it('draws every item once, each with a short name', () => {
        const slots = catalogue.inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' ? l.slots : []));
        expect([...slots].sort()).toEqual(catalogue.items.map(i => i.id).sort());
        for (const i of catalogue.items) expect((i.short ?? '').length, i.id).toBeGreaterThan(0);
        for (const i of catalogue.items) expect((i.short ?? '').length, i.id).toBeLessThanOrEqual(7);
    });

    it('is played through by Next without naming what is held back', () => {
        const { seen, told } = playAsNext(catalogue);
        expect(told).toEqual([]);
        /* its walk raises some hints ahead of their turn, so it passes places by; the sweep below doesn't */
        expect([seen.length > 30, seen.at(-1)]).toEqual([true, 'way-out']);
    });
});

describe('ECHOES-11: everything drawn', () => {
    it('tells nothing early, in story order and with every room visited and nothing held', () => {
        expect(sweep(maps, isDark)).toEqual([]);
    });

    it('would tell: at Everything-like looks the same words are there', () => {
        /* the sweep reads what it means to: late in the game each kind of text is among what's drawn */
        const all = drawnText(new Play().upTo().state(), 'left', maps);
        for (const kind of ['item', 'counter', 'layout', 'list', 'quest', 'chapter', 'step', 'world', 'floor']) expect(all.some(d => d.where.startsWith(`${kind} `)), kind).toBe(true);
        expect(all.some(d => d.where.includes(' pin ')) && all.some(d => d.where.includes(' tip '))).toBe(true);
        /* and a name out of its turn is caught */
        const early = { ...maps, 'agon-wastes': { ...maps['agon-wastes'], name: 'Home of the Amorbis' } } as Record<string, LocationMeta>;
        expect(toldEarly(everywhere(), early, [], isDark).some(t => t.includes('Amorbis'))).toBe(true);
    });

    it('never names who waits there, at any level', () => {
        const words = JSON.stringify(catalogue);
        for (const foe of FOES) expect(words, foe).not.toContain(foe);
    });
});

describe('ECHOES-22: the keys of the three dark temples', () => {
    /* what Items draws of the keys' one count at the middle level: none, not even a "?" for the row */
    const cards = (play: Play): Array<number | string | undefined> => {
        const state = play.state();
        return catalogue.inventoryLayouts.flatMap((l): Array<number | string | undefined> => {
            if (l.kind !== 'counters' || !l.counters.includes('templeKeys')) return [];
            const found = l.counters.some(id => (state.counters?.[id] ?? 0) > 0) ? 'met' : 'none';
            const row = spoilerView('left', { found, safe: l.revealWhen && evaluate(l.revealWhen, state), kind: 'title' });
            return row === 'shown' ? layoutCounterIds(l, state).filter(id => id === 'templeKeys').map(id => state.counters?.[id]) : ['?'];
        });
    };
    const keysOf = (temple: string) => PRIME2_WORLDS.flatMap(w => pickupsIn(w.id).filter(p => namePickup(p).name.startsWith(`${temple} Key`)).map(p => [w.id, p.object] as const));

    it('are counted together only once all three temples are told of, a key held or not', () => {
        const play = new Play();
        expect(cards(play)).toEqual([]);
        /* what raises the first temple's hint */
        play.take('agon-wastes', 0x430061);
        expect(evaluate(DARK_TEMPLES[0].told, play.state())).toBe('met');
        expect(cards(play)).toEqual([]);
        for (const [world, key] of keysOf('Dark Agon')) play.take(world, key);
        expect(cards(play)).toEqual([]);
        for (const [world, key] of keysOf('Dark Torvus')) play.take(world, key);
        expect(cards(play)).toEqual([]);
        const [first] = keysOf('Ing Hive');
        if (!first) throw new Error('no key');
        play.take(...first);
        expect(cards(play)).toEqual([7]);
    });
});

describe('ECHOES-04: outside the story', () => {
    it.each([
        ['the title', { game: false }],
        ['a world that is no part of it', { mlvl: 0x13d79165 }],
    ] satisfies Array<[string, FakePrime2]>)('%s names no world, room or item', (_, f) => {
        const state = decode(f);
        expect(prime2Pack.describeState?.(state)).toEqual(['In the menus']);
        expect([state.inventory, state.counters, state.flagSets]).toEqual([undefined, undefined, undefined]);
    });

    it('tells the AI where she is and what she has', () => {
        const lines = prime2Pack.describeState?.(decode({ health: 88 })) ?? [];
        expect(lines.slice(0, 2)).toEqual(['In Agon Wastes', expect.stringMatching(/^88 of \d+ energy$/)]);
    });
});
