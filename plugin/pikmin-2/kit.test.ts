import fs from 'node:fs';
import { createEvaluationContext, evaluate, findEntryPin, layoutSlotViews, referenceFound, spoilerView, type Condition, type GameState, type InputFile, type SpoilerLevel } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { fakePikmin2Mem1, fakePikmin2Memory, type FakePikmin2 } from './fixtures/fake-pikmin-2.js';
import { KIT, kitGuide, kitItems, kitLayout } from './kit.js';
import { catalogue } from './pack.js';
import { readPikmin2Raw } from './read.js';
import { pikmin2State } from './source.js';
import { AREAS } from './stages.js';

const stateOf = (f: FakePikmin2): GameState => {
    const raw = readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1(f)));
    if (!raw) throw new Error('no read');
    return pikmin2State(raw, 1);
};
const holds = (c: Condition | undefined, s: GameState): boolean => c !== undefined && evaluate(c, s) === 'met';

describe('the explorer’s kit', () => {
    it('PIKTWO-63: all twelve are listed, in the order of the game’s own Items screen', () => {
        expect(kitLayout).toMatchObject({ kind: 'slotGrid', columns: 3 });
        expect(kitItems.map(i => i.label)).toEqual(['Mega Tweeter', 'Pluckaphone', 'Solar System', 'Metal Suit Z', 'Scorch Guard', 'Anti-Electrifier', 'Rush Boots', 'Rocket Fist', 'Treasure Gauge', 'Sphere Chart', 'Survey Chart', 'Napsack']);
        expect(catalogue.inventoryLayouts).toContain(kitLayout);
        /* each of the ship's own twelve once; the thirteenth, a key, is no piece of it */
        expect(KIT.map(p => p.index).sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i));
    });

    it('PIKTWO-63: he has a piece once the ship has its treasure, and no other treasure gives one', () => {
        expect(stateOf({ treasures: [['kit', 0], ['kit', 10], ['kit', 12], ['treasure', 3]] }).inventory).toEqual(['sphere-chart', 'rocket-fist'].sort((a, b) => KIT.findIndex(p => p.id === a) - KIT.findIndex(p => p.id === b)));
        expect(stateOf({ treasures: [] }).inventory).toEqual([]);
        /* at the titles nobody's kit is told of */
        expect(stateOf({ titles: true }).inventory).toBeUndefined();
    });

    it('PIKTWO-64: each says what it does and where it lies, and opens that place on the Map', () => {
        const places = new Set(AREAS.flatMap(a => a.caves.map(c => `${a.id} ${c.id}`)));
        expect([...new Set(kitGuide.map(e => e.item))]).toEqual(kitItems.map(i => i.id));
        /* the one above ground has another pin once the ship has it: the one the Map still draws */
        for (const [treasures, chart] of [[[], 'kit-11-unknown'], [KIT.map((p): ['kit', number] => ['kit', p.index]), 'kit-11']] as const) {
            const s = stateOf({ areas: everywhere, treasures });
            const opens = kitGuide.filter(e => holds(e.when, s)).map(e => ({ item: e.item, pin: findEntryPin(e, s, {}) }));
            expect(opens.map(o => o.item)).toEqual(kitItems.map(i => i.id));
            expect(opens.filter(({ pin }) => !pin || !places.has(`${pin.locationId} ${pin.pinId}`)).map(o => [o.item, o.pin?.locationId, o.pin?.pinId])).toEqual([['survey-chart', 'awakening-wood', chart]]);
        }
    });

    it('PIKTWO-64: what a chart opens has no name until he has been there', () => {
        const says = (many: number): string[] => {
            const s = stateOf({ areas: AREAS.map((_, i) => ({ open: true, visited: i < many })) });
            return kitGuide.filter(e => e.item?.endsWith('-chart') && holds(e.when, s)).flatMap(e => [e.summary ?? '', ...(e.uses ?? [])]);
        };
        const [unnamed, wood, pool] = ['Opens another area to land in.', 'Opens the Awakening Wood.', 'Opens the Perplexing Pool.'];
        expect(says(1)).toEqual([unnamed, unnamed, unnamed, unnamed]);
        expect(says(2)).toEqual([wood, wood, unnamed, unnamed]);
        expect(says(3)).toEqual([wood, wood, pool, pool]);
    });

    /* each slot as the core draws it at a spoiler level: its name, a "?", or left out */
    const drawn = (level: SpoilerLevel, f: FakePikmin2): string[] => {
        const s = stateOf(f);
        if (kitLayout.kind !== 'slotGrid') throw new Error('the kit is a grid');
        return layoutSlotViews(kitLayout, s, createEvaluationContext(catalogue, s)).map(({ id, held }) => {
            const item = kitItems.find(i => i.id === id);
            const view = spoilerView(level, { found: held, kind: 'find', ...(item?.revealWhen ? { safe: evaluate(item.revealWhen, s) } : {}) });
            return view === 'shown' ? (item?.label ?? id) : view === 'masked' ? '?' : '';
        });
    };
    const everywhere = AREAS.map(a => ({ open: true, visited: true, caves: a.caves.map((c): [number, number] => [2, c.treasures]) }));

    it('PIKTWO-64: with three held the other nine are "?" alike, though he has been everywhere', () => {
        const three = { areas: everywhere, treasures: [['kit', 8], ['kit', 10], ['kit', 11]] } satisfies FakePikmin2;
        expect(drawn('left', three)).toEqual(['?', '?', '?', '?', '?', '?', '?', '?', 'Treasure Gauge', 'Sphere Chart', 'Survey Chart', '?']);
        expect(drawn('found', three).filter(d => d !== '')).toEqual(['Treasure Gauge', 'Sphere Chart', 'Survey Chart']);
        expect(drawn('all', three)).toEqual(KIT.map(p => p.name));
    });

    /* the one entry a tap opens, as the core finds it: the first whose moment it is, once no reveal of its own holds it back */
    const page = (id: string, s: GameState): (typeof kitGuide)[number] | undefined => {
        const now = kitGuide.filter(e => e.item === id && holds(e.when, s));
        expect(now.length, id).toBe(1);
        return now[0]?.revealWhen && !holds(now[0].revealWhen, s) ? undefined : now[0];
    };
    const placeNames = AREAS.flatMap(a => [a.name, ...a.caves.map(c => c.name)]);

    it('PIKTWO-64: one he reveals without having it says what it does and where it lies, but names no place he hasn’t been to', () => {
        const nowhere = stateOf({ areas: [{}, {}, {}, {}] });
        const inTheAreas = stateOf({ areas: AREAS.map(a => ({ open: true, visited: true, caves: a.caves.map((): [number, number] => [0, 0]) })) });
        for (const { id, does, levels } of KIT) {
            const [far, near] = [page(id, nowhere), page(id, inTheAreas)];
            expect([far?.uses, far?.where, findEntryPin(far ?? {}, nowhere, {})], id).toEqual([[does], expect.stringMatching(/an area you have not been to yet\.$/), null]);
            /* on the Map a cave he hasn't been down is "A cave" */
            expect(placeNames.filter(n => near?.where?.includes(n)), id).toEqual([AREAS.find(a => a.id === findEntryPin(near ?? {}, inTheAreas, {})?.locationId)?.name]);
            expect(findEntryPin(near ?? {}, inTheAreas, {})?.pinId, id).toMatch(/-unknown$/);
            expect(near?.where, id).toContain(levels.length > 0 ? `sublevel${levels.length > 1 ? 's' : ''} ${levels[0]}` : 'Above ground');
        }
        expect(page('napsack', stateOf({ areas: everywhere }))?.where).toBe('White Flower Garden, sublevel 5. A creature has it: beat it first.');
    });

    it('PIKTWO-64: the chat is offered no piece he hasn’t got nor revealed, below Everything', () => {
        /* as the core offers an entry of the guide: its item's reveal, else what is found */
        const offered = (s: GameState): string[] => {
            const ctx = createEvaluationContext(catalogue, s);
            return kitGuide.filter(e => holds(e.when, s) && spoilerView('left', { found: referenceFound(e, s, ctx), kind: 'find', ...(e.revealWhen ? { safe: evaluate(e.revealWhen, s, ctx) } : {}) }) === 'shown').map(e => e.item ?? e.id);
        };
        expect(offered(stateOf({ areas: everywhere, treasures: [['kit', 8]] }))).toEqual(['treasure-gauge']);
    });
});

const DISC = findLocalEnv('PIKMIN2_DISC');
const TIMEOUT_MS = 120_000;

function discFile(path: string): InputFile {
    const fd = fs.openSync(path, 'r');
    return { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => {
        const out = new Uint8Array(length);
        return out.subarray(0, fs.readSync(fd, out, 0, length, offset));
    } };
}

describe.skipIf(!DISC)('the kit, beside the disc', () => {
    it('PIKTWO-64: each piece lies on the sublevels it says, with a creature where it says so', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(DISC ?? ''));
        const text = (path: string): string => Buffer.from(disc.read(path)).toString('latin1').replace(/#.*$/gm, '');
        /* the disc's own names of the ship's kit, in the order the save counts them */
        const names = [...text('user/Abe/Pellet/us/item_config.txt').matchAll(/^\s*name\s+(\S+)/gm)].map(m => m[1] ?? '');
        const lies = AREAS.flatMap(area => area.caves.flatMap((cave, i) =>
            text(`user/Mukki/mapunits/caveinfo/${area.folder}_${i + 1}.txt`).split('{f000}').slice(1).flatMap((floor, level) =>
                floor.split(/\s+/).flatMap(word => names.flatMap((name, index) => (word === name || word.endsWith(`_${name}`) ? [{ index, place: cave.id, level: level + 1, held: word !== name }] : []))),
            ),
        ));
        expect(names).toHaveLength(13);
        for (const { id, index, place, levels, held } of KIT.filter(p => p.levels.length > 0)) {
            const found = lies.filter(l => l.index === index);
            expect({ places: [...new Set(found.map(l => l.place))], levels: found.map(l => l.level), held: [...new Set(found.map(l => l.held))] }, id).toEqual({ places: [place], levels: [...levels], held: [held] });
        }
        /* the one above ground is in no cave */
        expect(lies.filter(l => l.index === 11)).toEqual([]);
    });
});
