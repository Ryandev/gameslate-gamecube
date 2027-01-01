import { ActorNotesFileSchema, evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { openGcDisc } from '../../gamecube/disc.js';
import { buildCharacter, type FakeFighter, type FakeRow } from '../fixtures/fake-foes.js';
import { buildArea, buildMap, buildTextures, call, floor, ttydDisc, wall } from '../fixtures/fake-files.js';
import { state } from '../fixtures/fake-state.js';
import { TATTLED } from '../flags.js';
import { bossOf } from '../guide/foes.js';
import { CAST, PEOPLE, personId, type Person } from '../guide/people.js';
import { toMap } from '../units.js';
import { ttydExtractor } from './assets.js';
import { BODY, readBattles, readFights, TOUCH } from './foe-battle.js';
import { readDrops } from './foe-drops.js';
import { foeCards, foeFacts, titled, type Foe, type Lore } from './foe-notes.js';
import { buildPeoplePictures, drawCharacter } from './foe-pictures.js';
import { readPaperModel } from './paper-model.js';
import { readRel } from './rel.js';

const [SETS_FIGHT, STANDS, SETS_UP] = [0x8004f090, 0x80053158, 0x8005323c];
const IF_EQUAL = 24;
const END_IF = 33;
const BEATEN = 5085;
const NO_DROPS = { drops: new Map(), itemNames: [] };
const soft = { defense: [0, 0, 0, 0, 0], takes: [0, 0, 0, 0, 0] };
/* 171 is the boss at the bottom of the pit, a room with no step and no job; 1 and 16 are nobody's boss */
const FIGHTERS: Record<string, FakeFighter> = {
    /* the first part is a shield no blow is aimed at: the second is the one that counts */
    guard: { unit: 171, parts: [{ defense: [9, 9, 9, 9, 9], takes: [0, 0, 0, 0, 0], body: 0 }, { defense: [1, 0, 0, 0, 255], takes: [0, 1, 3, 0, 2], body: BODY.main, touch: TOUCH.spikyTop }] },
    lump: { unit: 1, flags: 0x10002, parts: [{ ...soft, body: BODY.main | BODY.noHammer }] },
    feet: { unit: 16, parts: [{ ...soft, body: BODY.main | BODY.noHammer }, { ...soft, body: BODY.alsoAimedAt }] },
};
const FIGHTS = [[['lump', 'lump'], ['lump', 'feet']], [['guard']]];
const street = [{ name: 'street', strip: floor(-500, 500, 0, -100, 200) }, { name: 'back', strip: wall(-500, 500, 0, 300, -100) }];

const area = (script: Parameters<typeof buildArea>[0]['scripts'][string], talk: typeof script = []): Uint8Array =>
    buildArea({ rooms: { jon_06: 'enter' }, scripts: { enter: script, talk }, foes: { fighters: FIGHTERS, fights: FIGHTS, people: { crowd: [['passer', 'nothing'], ['guard_man', 'talk']] } } , tables: { nothing: [] } });

const SHEET = [[0, 0, 0], [40, 0, 0], [0, 40, 0]] as const;
const row = (name: string, order: number, told = 'Max HP is 20,\nAttack is 2,\nDefense is 0.\nIt guards.'): FakeRow => ({ name, order, place: 'Rogueport', told, model: 'c_one', pose: 'S_1' });
function extractorOn(program: Uint8Array) {
    const disc = ttydDisc(
        { 'm/jon_06/d': buildMap({ drawn: street, walked: street }), 'rel/jon.rel': program, 'a/c_one': buildCharacter('skin_one', SHEET), 'a/skin_one-': buildTextures([0xffff]) },
        { foes: { 1: row('Lump', 2), 171: row('Gate Man', 1) } },
    );
    return (part: string) => ttydExtractor().buildAsset(part, [disc]);
}
const pinsOf = (program: Uint8Array) =>
    extractorOn(program)('map.jon_06').flatMap(o => (o.kind === 'location' ? (o.location.map?.layers ?? []).flatMap(l => l.landmarks.filter(p => p.category === 'bosses')) : []));

describe('an area’s fighters and fights', () => {
    const rel = readRel(area([]));

    it('TTYD-31: each foe’s Defense, what hurts it and how it can be reached, from the part that is aimed at', () => {
        const battles = readBattles(rel);
        expect([...battles.keys()].sort((a, b) => a - b)).toEqual([1, 16, 171]);
        expect(battles.get(171)).toEqual({ defense: [1, 0, 0, 0, -1], takes: [0, 1, 3, 0, 2], ceiling: false, risesAgain: false, hammerReaches: true, touch: TOUCH.spikyTop, body: BODY.main });
        expect(battles.get(1)).toMatchObject({ ceiling: true, risesAgain: true, hammerReaches: false });
        /* the hammer finds its feet */
        expect(battles.get(16)?.hammerReaches).toBe(true);
    });

    it('TTYD-33: who may be in each fight, in the scripts’ own numbers', () => {
        expect(readFights(rel)).toEqual([[1, 16], [171]]);
        expect(readFights(readRel(buildArea({ rooms: { aaa_00: 'e' }, scripts: { e: [] } })))).toEqual([]);
    });
});

describe('what a foe leaves behind', () => {
    /* of ten fights four leave what is dropped, two what is held and four nothing */
    const drops = { lump: [[0, 30, 50], [149, 10, 0], [265, 0, 50]] } as const;
    const left = (more: object) => readDrops(readRel(buildArea({ rooms: { jon_06: 'enter' }, scripts: { enter: [] }, foes: { fighters: FIGHTERS, fights: FIGHTS, drops, odds: [2, 4, 4], ...more } })), () => 0);

    it('TTYD-45: has the chance of a fight with it alone, and a foe with no table leaves nothing', () => {
        expect([...left({})].map(([unit, all]) => [unit, all.map(d => [d.item, Number(d.chance.toFixed(3))])])).toEqual([[1, [[149, 0.05], [265, 0.2]]]]);
    });

    it('TTYD-45: is nothing where the fight says so, by its odds or by its mark', () => {
        expect([...left({ odds: [0, 0, 10] })]).toEqual([]);
        expect([...left({ bare: [0] })]).toEqual([]);
    });

    it('TTYD-45: is on the card, the likeliest first, with the pack’s own id of what it has', () => {
        const lore: Lore = { battles: new Map(), areas: new Map(), drops: new Map([[1, [{ item: 149, chance: 0.05 }, { item: 2, chance: 0.0004 }, { item: 265, chance: 0.2 }]]]), itemNames: Object.assign([], { 2: 'Coin', 149: 'Super Shroom', 265: 'All or Nothing P' }) };
        const [foe] = titled([{ unit: 1, order: 1, name: 'Lump', place: 'Here', told: '', model: 'c_one', pose: 'S_1' }]);
        expect(foe && foeFacts(foe, lore).drops).toEqual([{ item: 'All or Nothing P', itemId: 'all-or-nothing-p', chance: 0.2 }, { item: 'Super Shroom', itemId: 'super-shroom', chance: 0.05 }, { item: 'Coin', chance: 0.001 }]);
    });
});

describe('a boss’s mark on the Map', () => {
    const world = (x: number, y: number, z: number) => toMap('jon_06', [x, y, z]).map(n => Math.round(n * 10) / 10);

    it('TTYD-32: stands where the script of its fight stands it', () => {
        const [pin, ...more] = pinsOf(area([call(STANDS, 'other', 1, 0, 1), call(STANDS, 'guard_man', 120, 0, 30), call(SETS_FIGHT, 'other', 0), call(SETS_FIGHT, 'guard_man', 1)]));
        expect(more).toEqual([]);
        expect(pin).toMatchObject({ label: 'Gate Man', notes: 'gate_man', world: world(120, 0, 30) });
        expect(`${pin?.id}`).not.toMatch(/gate/i);
    });

    it('TTYD-32: is found through the boss’s own script too, and not where it steps aside once beaten', () => {
        const aside = [[IF_EQUAL, -130000000 + BEATEN, 1], call(STANDS, 'me', -300, 0, 0), [END_IF]] as const;
        const [pin] = pinsOf(area([call(SETS_UP, { own: 'crowd' })], [...aside, call(STANDS, 'me', 200, 0, 0), call(SETS_FIGHT, 'me', 1)]));
        expect(pin?.world).toEqual(world(200, 0, 0));
    });

    it('TTYD-32: is in the middle of the room when no script says where', () => {
        expect(pinsOf(area([call(SETS_FIGHT, 'guard_man', 1)]))[0]?.world).toEqual(world(0, 0, 50));
    });

    it('TTYD-32: isn’t there until the boss was met, and is ticked once it is beaten', () => {
        const [pin] = pinsOf(area([call(STANDS, 'passer', 0, 0, 0)]));
        const seen = (s: GameState) => [pin?.revealWhen && evaluate(pin.revealWhen, s), pin?.hiddenWhen && evaluate(pin.hiddenWhen, s), pin?.collectedBy && evaluate(pin.collectedBy, s)];
        expect(seen(state(405))).toEqual(['unmet', 'met', 'unmet']);
        expect(seen(state(0, TATTLED + 171))).toEqual(['met', 'unmet', 'unmet']);
        expect(seen(state(0, BEATEN))).toEqual(['met', 'unmet', 'met']);
    });
});

describe('a foe’s picture', () => {
    const disc = openGcDisc(ttydDisc({ 'a/c_one': buildCharacter('skin_one', SHEET), 'a/skin_one-': buildTextures([0xf800]) }));
    const places = (pose: string) => [...(readPaperModel(disc, 'c_one', pose).sheets[0]?.part.places ?? [])];

    it('TTYD-30: is the character in the pose the log names, or in its first', () => {
        expect(places('S_1')).toEqual([10, 0, 0, 50, 0, 0, 10, 40, 0]);
        expect(places('Z_1')).toEqual([6, 0, 0, 46, 0, 0, 6, 40, 0]);
        expect(places('no such pose')).toEqual(places('Z_1'));
        expect([...readPaperModel(disc, 'c_one', 'S_1').joints.keys()]).toEqual(['top', 'arm', 'hat']);
        expect([...readPaperModel(disc, 'c_one', 'Z_1').joints.keys()]).toEqual(['top', 'arm']);
    });

    it('TTYD-30: fills the picture, the right way up, with nothing round it', () => {
        const { width, height, pixels } = drawCharacter(readPaperModel(disc, 'c_one', 'S_1'));
        const at = (x: number, y: number) => [...pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];
        expect([width, height]).toEqual([160, 160]);
        expect(at(20, 140)).toEqual([255, 0, 0, 255]);
        expect(at(140, 20)[3]).toBe(0);
        expect([at(8, 30)[3], at(150, 157)[3]]).toEqual([255, 255]);
    });

    it('TTYD-30: has the name its card asks for', () => {
        const build = extractorOn(area([call(STANDS, 'passer', 0, 0, 0)]));
        const pictures = build('foe-pictures').map(o => (o.kind === 'image' ? [o.id, o.purpose] : []));
        const notes = build('foes').flatMap(o => (o.kind === 'notes' ? Object.entries(ActorNotesFileSchema.parse(JSON.parse(o.json)).actors) : []));
        expect(pictures).toEqual([['gate_man', 'actor'], ['lump', 'actor']]);
        expect(notes.map(([key, card]) => [key, card.picture])).toEqual([['gate_man', 'gate_man'], ['lump', 'lump']]);
        expect(notes[0]?.[1]).toMatchObject({ weakTo: ['fire'], absorbs: ['ice'], immuneTo: ['electricity'], hp: 20 });
    });
});

describe('a person’s picture', () => {
    const disc = openGcDisc(ttydDisc({ 'a/c_one': buildCharacter('skin_one', SHEET), 'a/skin_one-': buildTextures([0xf800]) }));
    /* a table whose every row is the one character, in the one pose: the words of a row are its name, its model and its pose */
    const asked: number[] = [];
    const say = (): string => '';
    const program = { u32: (at: number) => asked.push(at) && at, text: (at: number) => ((at - 0x803316d0) % 84 === 4 ? 'c_one' : 'S_1') };
    const built = (people: readonly Person[]) => buildPeoplePictures(disc, { program, say }, people).map(o => (o.kind === 'image' ? [o.id, o.purpose] : []));

    it('TTYD-35: is for the page and the Map, for the Map alone off the page, and for neither when nobody knows their row', () => {
        const [cast, passer] = [PEOPLE.find(p => p.name === 'Goombella'), PEOPLE.find(p => p.rows.length > 0 && !CAST.includes(p))];
        if (!cast || !passer) throw new Error('nobody to draw');
        expect(built([cast])).toEqual([['who-goombella', 'icon'], ['goombella', 'actor']]);
        expect(asked).toEqual([0x803316d0 + (cast.rows[0] ?? 0) * 84 + 4, 0x803316d0 + (cast.rows[0] ?? 0) * 84 + 8]);
        expect(built([passer])).toEqual([[personId(passer.name), 'actor']]);
        expect(built([{ ...passer, rows: [] }])).toEqual([]);
    });

    it('TTYD-35: leaves the Map’s to the foe of that name, who has one', () => {
        const both = CAST.find(p => p.name === 'Bowser');
        if (!both) throw new Error('nobody to draw');
        expect(built([both])).toEqual([['who-bowser', 'icon']]);
    });
});

describe('the foes’ cards', () => {
    const foe = (unit: number, name: string, told: string, place = 'The Moon'): Omit<Foe, 'title'> => ({ unit, order: unit, name, place, told, model: '', pose: '' });
    const nothing: Lore = { battles: new Map(), areas: new Map(), ...NO_DROPS };
    const cards = foeCards(titled([foe(1, 'Lump', 'Max HP: 12  Attack: 3\nDefense is 1\nIt sits\nthere.'), foe(2, 'Dame', 'Max HP: 9, Attack: 2\nDefense: Unknown\nRude.'), foe(3, '?????', 'Defense: 0\nWho?'), foe(9, 'Dame', 'Max HP: 30  Attack: 5\nDefense: 0.\nRuder.')]), nothing);

    it('TTYD-28: have a foe’s numbers apart from what is told of it, and name whoever comes back twice', () => {
        ActorNotesFileSchema.parse({ actors: cards });
        expect(Object.keys(cards)).toEqual(['lump', 'dame', 'the_moon', 'dame_2']);
        expect(cards['lump']).toMatchObject({ name: 'Lump', where: ['The Moon'], hp: 12, stats: [{ label: 'Attack', value: '3' }, { label: 'Defense', value: '1' }], tip: 'It sits there.' });
        expect(cards['dame']).toMatchObject({ hp: 9, tip: 'Rude.', stats: [{ label: 'Attack', value: '2' }, { label: 'Defense', value: 'Unknown' }] });
        expect(cards['the_moon']).not.toHaveProperty('hp');
    });

    it('TTYD-28: number a boss fought twice by its fights, whatever the log’s order', () => {
        const [late, early] = titled([foe(144, 'King', ''), { ...foe(63, 'King', ''), order: 200 }]);
        expect([early?.title, late?.title]).toEqual(['King', 'King 2']);
    });

    it('TTYD-28, TTYD-30: are told by the log’s own mark, or by a boss’s defeat', () => {
        const shown = (all: typeof cards, s: GameState) => Object.values(all).filter(c => c.seenWhen && evaluate(c.seenWhen, s) === 'met').map(c => c.name);
        expect(shown(cards, state(0, TATTLED + 9))).toEqual(['Dame 2']);
        expect(shown(cards, state(405, TATTLED))).toEqual([]);
        const boss = foeCards(titled([foe(171, 'Gate Man', '')]), nothing);
        expect(shown(boss, state(405))).toEqual([]);
        expect(shown(boss, state(0, BEATEN))).toEqual(['Gate Man']);
    });

    it('TTYD-31: put what to do before the log’s words, which go when both are too long or give the ending away', () => {
        const spiky = { defense: [0], takes: [0, 0, 0, 0, 0], ceiling: false, risesAgain: false, hammerReaches: true, touch: TOUCH.spikyTop, body: BODY.main };
        const tip = (unit: number, told: string) => foeCards(titled([foe(unit, 'One', told)]), { battles: new Map([[unit, spiky]]), areas: new Map(), ...NO_DROPS })['one']?.tip;
        expect(tip(1, 'It sits.')).toMatch(/^Don’t jump on it .* It sits\.$/);
        expect(tip(1, 'long '.repeat(80))).toMatch(/^Don’t jump on it [^]*safe\.$/);
        expect(tip(150, 'She is really gone.')).not.toMatch(/gone/);
    });

    it('TTYD-33: are listed as a boss or not, and by every place with such a fight', () => {
        const where = foeCards(titled([foe(7, 'Gate Man', '', 'Rogueport'), foe(1, 'Lump', '', 'Petal Meadows')]), { ...NO_DROPS, battles: new Map(), areas: new Map([[1, new Set(['gon'])]]) });
        expect(bossOf(1)).toBeUndefined();
        expect(where['gate_man']?.filters).toEqual({ kind: ['boss'], place: ['rogueport'] });
        expect(where['lump']?.filters).toEqual({ kind: ['ordinary'], place: ['petal-meadows', 'hooktail-castle'] });
    });
});
