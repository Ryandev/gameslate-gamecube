import { actorLabelToSlug, isValidAssetOutput, type AssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { openGcDisc } from '../../gamecube/disc.js';
import { buildDisc, inputFile } from '../../gamecube/fixtures/fake-disc.js';
import { CREATURES } from '../creatures.js';
import { buildMod, type FakeMod } from '../fixtures/fake-files.js';
import { CREATURE_PAGES, creatureFacts, PICTURED } from '../guide/creature-notes.js';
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
        expect(new Set(ids(made))).toEqual(new Set(Object.values(facts).flatMap(f => f.picture ?? [])));
        expect(Object.keys(LOOKS).sort()).toEqual([...PICTURED].sort());
        expect(Object.values(facts).filter(f => f.name !== undefined && f.picture === undefined).map(f => f.name)).toEqual(['Goolix']);
        expect(() => buildPictures(disc('Mamuta'))).toThrow();
    });

    it('PIKMIN-53: the card of each kind shows that kind, and the Map keeps its plain marks', () => {
        const facts = creatureFacts();
        for (const name of PICTURED) expect([name, facts[actorLabelToSlug(name)]?.picture]).toEqual([name, `card_${actorLabelToSlug(name)}`]);
        for (const p of CREATURE_PAGES) expect(facts[actorLabelToSlug(p.title)]?.tip?.length).toBeGreaterThan(0);
        expect(CREATURES.size).toBeGreaterThan(0);
        /* the Map would draw a picture that has the creature's own id */
        expect(ids(buildPictures(disc())).filter(id => id in facts)).toEqual([]);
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
