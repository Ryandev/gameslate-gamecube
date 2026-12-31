import { actorLabelToSlug, isValidAssetOutput, type AssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { buildDisc, buildRarc, inputFile } from '../../gamecube/fixtures/fake-disc.js';
import { openGcDisc } from '../../gamecube/disc.js';
import { creatureFacts, CREATURE_LABELS, FOES } from '../guide/creature-notes.js';
import { KIND_NAMES } from '../kind-names.js';
import { KIT } from '../kit.js';
import { catalogue } from '../pack.js';
import { PIKMIN2_US_BUILD } from '../stages.js';
import { buildPictures, CREATURE_PX, enlarge, KIT_PX } from './pictures.js';

/* a picture of one colour, told apart by its red: an I8 grey, whose every channel is the byte */
const I8 = 1;
const HEADER = 0x20;
function bti(size: number, grey: number): Uint8Array {
    const data = new Uint8Array(HEADER + size * size).fill(grey, HEADER);
    const head = new DataView(data.buffer);
    head.setUint8(0, I8);
    head.setUint16(2, size);
    head.setUint16(4, size);
    head.setUint32(0x1c, HEADER);
    return data;
}
const FLOWER = 3;
const FIXED = ['Fkabuto', 'FminiHoudai'];
const NAMES = Array.from({ length: 13 }, (_, i) => `thing_${i}`);
/* each creature's grey is its number, each piece's a hundred and its place in the list */
const madeUp = (without?: string): AssetOutput[] => {
    const creatures = KIND_NAMES.flatMap((name, i): [string, Uint8Array][] => (FIXED.includes(name) || name === without ? [] : [[`${name.toLowerCase()}/texture.bti`, bti(40, i)]]));
    const list = `13\n${NAMES.map(n => `{\n name ${n}\n min 1\n end\n}`).join('\n')}`;
    const files = new Map([
        ['user/Yamashita/enemytex/arc.szs', buildRarc('arc', new Map(creatures))],
        ['user/Matoba/resulttex/us/arc.szs', buildRarc('arc', new Map(NAMES.map((n, i): [string, Uint8Array] => [`${n}/texture.bti`, bti(32, 100 + i)])))],
        ['user/Abe/Pellet/us/item_config.txt', new TextEncoder().encode(list)],
    ]);
    return buildPictures(openGcDisc(inputFile('mine.iso', buildDisc(PIKMIN2_US_BUILD, files))));
};
const greys = (outputs: readonly AssetOutput[], purpose: string): Record<string, number | undefined> => Object.fromEntries(outputs.flatMap(o => (o.kind === 'image' && o.purpose === purpose ? [[o.id, o.pixels[0]]] : [])));

describe('the game’s small pictures', () => {
    it('PIKTWO-67: each creature has the picture that goes by its own name on the disc, the two that stay in one spot their walking one’s', () => {
        const drawn = greys(madeUp(), 'actor');
        const walking = new Map([[96, 75], [97, 78]]);
        for (const [kind, label] of CREATURE_LABELS) expect([label, drawn[actorLabelToSlug(label)]]).toEqual([label, walking.get(kind) ?? kind]);
        expect(() => madeUp('Frog')).toThrow('frog');
    });

    it('PIKTWO-67: each piece of the kit has the picture of the treasure it is made of', () => {
        expect(greys(madeUp(), 'icon')).toEqual(Object.fromEntries(KIT.map(p => [p.id, 100 + p.index])));
        expect(catalogue.items.map(i => i.icon)).toEqual(KIT.map(p => p.id));
    });

    it('PIKTWO-67: every picture a card or a page asks for is made, and a kind’s own card is no page of Ref’s', () => {
        const made = new Set(Object.keys(greys(madeUp(), 'actor')));
        const cards = Object.values(creatureFacts());
        /* the flowers are no creature, and have none */
        expect(cards.filter(c => !made.has(c.picture ?? '')).map(c => [c.name, c.picture])).toEqual([[FOES.find(f => f.kinds.includes(FLOWER))?.title, undefined]]);
        for (const label of CREATURE_LABELS.values()) expect(creatureFacts()[actorLabelToSlug(label)]?.picture).toBe(actorLabelToSlug(label));
        expect(creatureFacts().orange_bulborb).toEqual({ tip: creatureFacts().full_grown_bulborbs?.tip, picture: 'orange_bulborb' });
        expect(made.has(actorLabelToSlug('?'))).toBe(false);
    });

    it('PIKTWO-67: drawn at a whole multiple of its size, every pixel as the disc has it', () => {
        expect(enlarge({ width: 2, height: 1, pixels: Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]) }, 4)).toEqual({ width: 4, height: 2, pixels: Uint8Array.from([1, 2, 3, 4, 1, 2, 3, 4, 5, 6, 7, 8, 5, 6, 7, 8, 1, 2, 3, 4, 1, 2, 3, 4, 5, 6, 7, 8, 5, 6, 7, 8]) });
        expect(() => enlarge({ width: 3, height: 3, pixels: new Uint8Array(36) }, 4)).toThrow('whole');
        const made = madeUp();
        expect(made.every(isValidAssetOutput)).toBe(true);
        expect(new Set(made.map(o => (o.kind === 'image' ? `${o.purpose} ${o.width} ${o.height}` : o.kind)))).toEqual(new Set([`actor ${CREATURE_PX} ${CREATURE_PX}`, `icon ${KIT_PX} ${KIT_PX}`]));
    });
});
