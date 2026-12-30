import { actorFilterEntryProblems, actorLabelToSlug, evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_ACTORS } from '../actors.js';
import { buildDisc, inputFile } from '../../gamecube/fixtures/fake-disc.js';
import { twwPack } from '../pack.js';
import { TWW_ENEMIES_PICTURES } from '../ref-pictures.js';
import { twwExtractor } from '../tools/assets.js';
import { FOE_NOTES, foeFacts } from '../tools/foe-notes.js';
import { TWW_TOKENS_NOT_DRAWN } from '../tools/token-models.js';
import { TWW_FOES } from './foes.js';

/* TWW-78 to TWW-80: every enemy's card, and the list of them. */

const cat = twwPack.catalogue;
const labels = new Set([...TWW_ACTORS.values()].filter(a => a.kind === 'enemy').map(a => a.label));

/**
 * What each tip rests on: the actor whose hit code says it (zeldaret/tww, d/actor/d_a_<name>.cpp: facts, none of its
 * words), and how many guides say it. An actor the decomp hasn't matched yet has two.
 */
const FOE_EVIDENCE: Readonly<Record<string, { code?: string; guides: number }>> = {
    Bokoblin: { code: 'bk damage_check', guides: 2 },
    Moblin: { code: 'mo2 damage_check', guides: 2 },
    Miniblin: { guides: 2 },
    Rat: { guides: 2 },
    Keese: { code: 'ki damage_check', guides: 2 },
    Kargaroc: { code: 'bb damage_check', guides: 2 },
    ChuChu: { code: 'cc body_atari_check: colour 3 answers to AT_TYPE_LIGHT', guides: 2 },
    Magtail: { guides: 2 },
    'Boko Baba': { guides: 2 },
    Octorok: { guides: 2 },
    Peahat: { guides: 2 },
    Gyorg: { guides: 2 },
    'Big Octo': { code: 'daiocta, daiocta_eye', guides: 2 },
    Mothula: { guides: 2 },
    Morth: { code: 'ks damage_check', guides: 2 },
    Dexivine: { code: 'sss: any hit opens the hand', guides: 0 },
    Armos: { code: 'am2 medama_atari_check, week_atari_check', guides: 2 },
    'Armos Knight': { code: 'am bomb_move_set, body_atari_check', guides: 2 },
    Beamos: { guides: 2 },
    Bubble: { guides: 2 },
    Wizzrobe: { guides: 2 },
    Darknut: { code: 'tn damage_check, mant', guides: 2 },
    Floormaster: { code: 'fm: boomerang stuns, arrows hurt', guides: 2 },
    Poe: { code: 'pw: only light until it is solid', guides: 2 },
    ReDead: { code: 'rd: AT_TYPE_LIGHT paralyses', guides: 2 },
    Stalfos: { code: 'st damage_check: the skull apart', guides: 2 },
    Gohma: { code: 'btd', guides: 2 },
    'Kalle Demos': { guides: 2 },
    Gohdan: { code: 'bst', guides: 2 },
    'Phantom Ganon': { code: 'fganon', guides: 2 },
    'Helmaroc King': { code: 'bdk', guides: 2 },
    Jalhalla: { code: 'bpw: light, then lifted', guides: 2 },
    Molgera: { code: 'bwd: the tongue answers to AT_TYPE_HOOKSHOT', guides: 2 },
    'Puppet Ganon': { code: 'bgn: AT_TYPE_LIGHT_ARROW alone', guides: 2 },
    Ganondorf: { guides: 2 },
    'Molgera Larva': { code: 'bwds: AT_TYPE_HOOKSHOT', guides: 2 },
    'Rat Hole': { guides: 2 },
    'Blade Trap': { code: 'obj_trap: AT_TYPE_SPIKE, and nothing hits it', guides: 1 },
    'Moblin Statue': { code: 'mozo: AT_TYPE_FIRE', guides: 1 },
    Warship: { code: 'oship: AT_TYPE_BOMB alone; modeAttackInit aims short until mAimCounter is 6', guides: 1 },
};

describe('TWW-78: every enemy says how to beat it', () => {
    it('TWW-78: has a tip for every enemy the Map names, and for no other', () => {
        expect(labels.size).toBeGreaterThan(35);
        expect(Object.keys(TWW_FOES).sort()).toEqual([...labels].sort());
    });

    it('TWW-78: a tip is one to three short sentences', () => {
        const faults = Object.entries(TWW_FOES).filter(([, { tip }]) => tip.length > 170 || !tip.endsWith('.') || tip.split(/(?<=[.!?])\s+/).length > 3);
        expect(faults.map(([name, { tip }]) => `${name}: ${tip.length}`)).toEqual([]);
    });

    /* the card on the Map shows it whatever the spoiler level */
    it('TWW-78: an ordinary enemy’s names no place, no person and no late item', () => {
        const tells = /\b(Temple|Tower|Fortress|Cavern|Woods|Haven|Castle|Hyrule|Zelda|Ganon\w*|Tetra|sage|Master Sword|Mirror Shield|Hookshot|Skull Hammer|Light Arrows?|Fire Arrows?|Ice Arrows?)\b/i;
        expect(Object.entries(TWW_FOES).filter(([, f]) => !f.boss && tells.test(f.tip)).map(([name]) => name)).toEqual([]);
    });

    it('TWW-78: each rests on the game’s own code, or on two guides', () => {
        expect(Object.keys(FOE_EVIDENCE).sort()).toEqual(Object.keys(TWW_FOES).sort());
        for (const [name, e] of Object.entries(FOE_EVIDENCE)) expect(e.code !== undefined || e.guides >= 2, name).toBe(true);
    });
});

describe('TWW-79: the notes the build writes', () => {
    const facts = foeFacts();

    it('TWW-79: are the file the catalogue reads, one part of any disc’s build', () => {
        expect(cat.actorNotes?.file).toBe(`notes/${FOE_NOTES}.json`);
        /* listed with a disc alone: files that build nothing aren't this game's */
        const built = twwExtractor().buildAsset(FOE_NOTES, [inputFile('ww.iso', buildDisc('GZLE01.00', new Map()))]);
        expect(built.map(o => (o.kind === 'notes' ? [o.id, JSON.parse(o.json)] : o.kind))).toEqual([[FOE_NOTES, { actors: facts }]]);
        expect(twwExtractor().listAssets([inputFile('notes.txt', new Uint8Array(4))], 'folder').assets).toEqual([]);
    });

    it('TWW-79: hold each under the key the app makes from its name, each filter one the list offers', () => {
        expect(Object.keys(facts).sort()).toEqual([...labels].map(actorLabelToSlug).sort());
        for (const [name, foe] of Object.entries(TWW_FOES)) expect(facts[actorLabelToSlug(name)]?.tip, name).toBe(foe.tip);
        expect(actorFilterEntryProblems(cat.actorNotes?.reference?.filters, { actors: facts })).toEqual([]);
    });

    it('TWW-79: come in the story’s order, a place’s boss after the rest there', () => {
        const names = Object.values(facts).flatMap(f => f.name ?? []);
        expect(names[0]).toBe('Bokoblin');
        expect(names.indexOf('Gohma')).toBeGreaterThan(names.indexOf('Magtail'));
        expect(names.indexOf('Kalle Demos')).toBeGreaterThan(names.indexOf('Dexivine'));
        expect(names.indexOf('Gohdan')).toBeGreaterThan(names.indexOf('Wizzrobe'));
        expect(names.indexOf('Molgera')).toBeGreaterThan(names.indexOf('Jalhalla'));
        expect(names.at(-1)).toBe('Ganondorf');
    });

    it('TWW-79: list all but the traps, the rat hole, the warship and a boss’s young, each left out for a reason', () =>
        expect(Object.entries(TWW_FOES).filter(([n]) => !facts[actorLabelToSlug(n)]?.name).map(([n, f]) => [n, typeof f.leftOut])).toEqual(
            ['Molgera Larva', 'Rat Hole', 'Blade Trap', 'Moblin Statue', 'Warship'].map(n => [n, 'string'])));

    it('TWW-79: name a picture the build makes, for every one listed but the Beamos', () => {
        const none = Object.values(facts).filter(f => f.name && !f.picture).map(f => f.name);
        expect(none).toEqual(['Beamos']);
        const made = new Set([...Object.keys(TWW_ENEMIES_PICTURES).map(n => `ref-enemy-${n.toLowerCase().replaceAll(' ', '-')}`), ...[...labels].filter(l => !TWW_TOKENS_NOT_DRAWN.has(l)).map(actorLabelToSlug)]);
        for (const f of Object.values(facts)) if (f.picture) expect(made.has(f.picture), f.picture).toBe(true);
    });

    /* the app draws an enemy as met where its condition can't be read */
    it('TWW-80: at the title none is met, and none reads as unknown', () => {
        const title: GameState = { phase: 'title', provenance: { source: 'ram', asOf: 1 }, locationId: 'menus', position: null, objectives: {}, flags: {} };
        for (const f of Object.values(facts)) if (f.seenWhen) expect(evaluate(f.seenWhen, title), f.name).toBe('unmet');
    });

    it('TWW-80: Where names the place it is first met in, and no later one', () => {
        expect(facts.bokoblin?.where).toEqual(['Outset Island, and other places']);
        expect(facts.moblin?.where).toEqual(['Forsaken Fortress, and other places']);
        expect(facts.magtail?.where).toEqual(['Dragon Roost Cavern']);
        expect(facts.puppet_ganon?.where).toEqual(['Ganon’s Tower']);
    });
});
