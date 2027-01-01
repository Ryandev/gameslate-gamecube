import { actorLabelToSlug, guardNotNull, isValidAssetOutput, type AssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { openGcDisc } from '../../gamecube/disc.js';
import { buildDisc, inputFile } from '../../gamecube/fixtures/fake-disc.js';
import { markOf } from '../../gamecube/fixtures/map-mark.js';
import { BIG_ONES, CREATURES } from '../creatures.js';
import { buildMod, type FakeMod } from '../fixtures/fake-files.js';
import { fakePikminMem1, fakePikminMemory } from '../fixtures/fake-pikmin.js';
import { CREATURE_PAGES, creatureFacts, DARK, PICTURED } from '../guide/creature-notes.js';
import { SURPRISES } from '../met.js';
import { pikminState, readPikminRaw } from '../source.js';
import { PIKMIN_US_BUILD } from '../stages.js';
import { readMod } from './mod.js';
import { buildPictures, creatureModel, LOOKS } from './pictures.js';

const disc = (without?: string, mod: FakeMod = {}) =>
    openGcDisc(inputFile('mine.iso', buildDisc(PIKMIN_US_BUILD, new Map(Object.entries(LOOKS).filter(([name]) => name !== without).map(([, { model }]) => [`dataDir/${model}.mod`, buildMod(mod)])))));
const ids = (made: readonly AssetOutput[]) => made.flatMap(o => (o.kind === 'image' ? [o.id] : []));

describe('the creatures’ pictures', () => {
    it('PIKMIN-53: every picture a card or Ref asks for is made from its model, and no other', () => {
        const made = buildPictures(disc());
        expect(made.every(isValidAssetOutput)).toBe(true);
        const facts = creatureFacts();
        /* a dark one has a second, its mark's */
        expect(ids(made).sort()).toEqual([...PICTURED, ...DARK.map(n => `card ${n}`)].map(actorLabelToSlug).sort());
        expect(Object.values(facts).filter(f => f.picture !== undefined && !ids(made).includes(f.picture))).toEqual([]);
        expect(Object.keys(LOOKS).sort()).toEqual([...PICTURED].sort());
        expect(Object.values(facts).filter(f => f.name !== undefined && f.picture === undefined).map(f => f.name)).toEqual(['Goolix']);
        expect(() => buildPictures(disc('Mamuta'))).toThrow();
    });

    it('PIKMIN-53, PIKMIN-57: the card of each kind shows that kind, a dark one without the rim of its mark', () => {
        const facts = creatureFacts();
        for (const name of PICTURED) expect([name, facts[actorLabelToSlug(name)]?.picture]).toEqual([name, `${DARK.includes(name) ? 'card_' : ''}${actorLabelToSlug(name)}`]);
        for (const p of CREATURE_PAGES) expect(facts[actorLabelToSlug(p.title)]?.tip?.length).toBeGreaterThan(0);
    });

    /* what the Map marks when every kind the game has stands in one area */
    const everyKind = (pages: Readonly<Record<number, 1 | 2>>) => {
        const raw = readPikminRaw(fakePikminMemory(fakePikminMem1({
            pages,
            creatures: [...CREATURES.keys()].map(kind => ({ kind, at: [0, 0, 0] })),
            big: [...BIG_ONES.keys()].map(list => ({ list, at: [0, 0, 0] })),
        })));
        guardNotNull(raw, 'no read');
        const pictures = ids(buildPictures(disc()));
        return (pikminState(raw, 1).enemies ?? []).map(e => ({ label: e.label, boss: e.boss === true, mark: markOf(e, creatureFacts(), pictures) }));
    };

    it('PIKMIN-53: the mark of every kind on the Map is its own picture, but for Goolix, which keeps the plain one', () => {
        const marks = everyKind(Object.fromEntries(SURPRISES.map(s => [s.page, 2])));
        expect(new Set(marks.map(m => m.label))).toEqual(new Set([...PICTURED.filter(n => n !== 'Candypop Bud'), 'Goolix']));
        for (const { label, mark } of marks) expect([label, mark]).toEqual([label, label === 'Goolix' ? undefined : actorLabelToSlug(label)]);
    });

    it('PIKMIN-56: one nobody expects has no picture on the Map until he has met it, at any spoiler level', () => {
        const marks = everyKind({});
        /* the level isn't asked for a live mark: what the state says is all the Map has */
        const hidden = marks.filter(m => m.boss);
        expect(hidden).toHaveLength([...CREATURES.values(), ...BIG_ONES.values()].filter(id => SURPRISES.some(s => s.id === id)).length);
        expect(hidden.filter(m => m.label !== '?' || m.mark !== undefined)).toEqual([]);
        expect(marks.filter(m => !m.boss && m.mark === undefined)).toEqual([]);
    });

    it('PIKMIN-53: a surface keeps its own colour, and its shine adds none', () => {
        const red = readMod(buildMod({ texel: 0xf800 }));
        /* one stage more, that adds the light of this channel to what the first has mixed */
        const LIGHT = [10, 15, 15, 0] as const;
        const lit = (channel: number) => creatureModel('made up', { ...red, materials: red.materials.map(m => ({ ...m, tev: m.tev && { ...m.tev, stages: m.tev.stages.flatMap(first => [first, { ...first, channel, colorIn: LIGHT }]) } })) });
        const colour = (channel: number) => {
            const model = lit(channel);
            return [...new Set(model.triangles.flatMap(({ texture }) => (texture === undefined ? [] : [model.texture(texture).image.pixels.slice(0, 3).join()])))];
        };
        const [PLAIN, SHINE] = [4, 5];
        expect(colour(SHINE)).toEqual(['255,0,0']);
        expect(colour(PLAIN)).not.toEqual(['255,0,0']);
    });
});
