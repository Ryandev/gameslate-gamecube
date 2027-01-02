import { actorLabelToSlug, isValidAssetOutput, type AssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { buildDisc, buildRarc, inputFile } from '../../gamecube/fixtures/fake-disc.js';
import { openGcDisc } from '../../gamecube/disc.js';
import { creatureFacts, CREATURE_LABELS, FOES } from '../guide/creature-notes.js';
import { KIND_NAMES } from '../kind-names.js';
import { BERRY_ICON, LOGO, SCREEN } from '../icons.js';
import { KIT, treasureIcon } from '../kit.js';
import { catalogue } from '../pack.js';
import { PIKMIN2_US_BUILD } from '../stages.js';
import { GROUND_TREASURES, TREASURE_LISTS } from '../treasures.js';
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
const OTHERS = Array.from({ length: TREASURE_LISTS.treasure }, (_, i) => `other_${i}`);
/* each of these is 200 and its place in its row */
const SMALL_FILES: Readonly<Record<string, readonly string[]>> = {
    'new_screen/eng/res_ground.szs': ['orima_pk2', 'loozy_pk2', 'president', 'rp_l64', 'yp_l64', 'bp_l64', 'blp_l64', 'wp_l64'].map(n => `timg/${n}.bti`),
    'new_screen/eng/res_s_menu_map.szs': ['s3_rocket_kitagawa', 's3_r_onion', 's3_i_onion', 's3_b_onion'].map(n => `timg/${n}.bti`),
    'user/Koono/mail_icon.szs': ['syatyou_normal/syatyou_normal000.bti'],
};
/* each creature's grey is its number, each piece's a hundred and its place in the list */
const madeUp = (without?: string): AssetOutput[] => {
    const creatures = KIND_NAMES.flatMap((name, i): [string, Uint8Array][] => (FIXED.includes(name) || name === without ? [] : [[`${name.toLowerCase()}/texture.bti`, bti(40, i)]]));
    const listOf = (names: readonly string[]): string => `${names.length}\n${names.map(n => `{\n name ${n}\n min 1\n end\n}`).join('\n')}`;
    const files = new Map([
        ['user/Yamashita/enemytex/arc.szs', buildRarc('arc', new Map(creatures))],
        ['user/Matoba/resulttex/us/arc.szs', buildRarc('arc', new Map([...NAMES.map((n, i): [string, Uint8Array] => [`${n}/texture.bti`, bti(32, 100 + i)]), ...OTHERS.map((n, i): [string, Uint8Array] => [`${n}/texture.bti`, bti(32, i)])]))],
        ['user/Abe/Pellet/us/item_config.txt', new TextEncoder().encode(listOf(NAMES))],
        ['user/Abe/Pellet/us/otakara_config.txt', new TextEncoder().encode(listOf(OTHERS))],
        ...Object.entries(SMALL_FILES).map(([archive, files]): [string, Uint8Array] => [archive, buildRarc('arc', new Map(files.map((f, i) => [f, bti(40, 200 + i)])))]),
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
        expect(greys(madeUp(), 'icon')).toMatchObject(Object.fromEntries(KIT.map(p => [p.id, 100 + p.index])));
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

    it('PIKTWO-80: each treasure above ground has its own, and no mark of one he hasn’t got shows it', () => {
        const made = greys(madeUp(), 'icon');
        for (const t of GROUND_TREASURES) expect(made[treasureIcon(t)], t.name).toBe(t.list === 'kit' ? 100 + t.index : t.index);
        const ids = catalogue.pinRules.flatMap(r => (r.icon?.startsWith('treasure-') ? r.match.ids : []));
        expect(ids).toHaveLength(GROUND_TREASURES.length - 1);
        expect(ids.filter(id => id?.endsWith('-unknown'))).toEqual([]);
    });

    it('PIKTWO-81, PIKTWO-86: the captains, the president, the ship, the Onions and the Pikmin have the game’s own, and every picture the pages ask for is made', () => {
        const made = madeUp();
        expect(greys(made, 'icon')).toMatchObject({ 'face-olimar': 200, 'face-louie': 201, 'face-president': 202, 'pikmin-red': 203, 'pikmin-purple': 206, ship: 200, 'onion-red': 201, 'onion-yellow': 202, 'onion-blue': 203, 'president-writes': 200 });
        expect(greys(made, 'actor')).toMatchObject({ olimar: 200, louie: 201, the_president: 202 });
        const all = new Set([...Object.keys(greys(made, 'icon')), BERRY_ICON, LOGO, SCREEN]);
        const steps = (catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps).flatMap(s => s.shows ?? []).flatMap(s => ('icon' in s ? [s.icon] : []));
        const asked = [...steps, ...catalogue.reference.flatMap(r => r.entries).flatMap(e => e.icon ?? []), ...catalogue.pinRules.flatMap(r => r.icon ?? [])];
        expect(asked.length).toBeGreaterThan(60);
        expect(asked.filter(icon => !all.has(icon))).toEqual([]);
    });

    it('PIKTWO-67: drawn at a whole multiple of its size, every pixel as the disc has it', () => {
        expect(enlarge({ width: 2, height: 1, pixels: Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]) }, 4)).toEqual({ width: 4, height: 2, pixels: Uint8Array.from([1, 2, 3, 4, 1, 2, 3, 4, 5, 6, 7, 8, 5, 6, 7, 8, 1, 2, 3, 4, 1, 2, 3, 4, 5, 6, 7, 8, 5, 6, 7, 8]) });
        expect(() => enlarge({ width: 3, height: 3, pixels: new Uint8Array(36) }, 4)).toThrow('whole');
        const made = madeUp();
        expect(made.every(isValidAssetOutput)).toBe(true);
        expect(new Set(made.map(o => (o.kind === 'image' ? `${o.purpose} ${o.width} ${o.height}` : o.kind)))).toEqual(new Set([`actor ${CREATURE_PX} ${CREATURE_PX}`, `icon ${KIT_PX} ${KIT_PX}`, 'icon 160 160', 'actor 160 160']));
    });
});
