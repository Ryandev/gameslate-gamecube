import fs from 'node:fs';
import path from 'node:path';
import { evaluate, findPinPicture, type GameState, type ReferenceEntry } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { readBuilt } from '../../gamecube/fixtures/counted.js';
import { state } from '../fixtures/fake-state.js';
import { BADGES, BOOTS, HAMMERS, ITEMS, KEY_ITEMS, wornId } from '../items.js';
import { catalogue } from '../pack.js';
import { TTYD_GAME_ID } from '../source.js';
import { ITEM_GUIDE, pinsOf, whereText } from './item-guide.js';
import { PIN_RULES } from './map-pictures.js';
import { COUNTERS, LYING, sourcesOf, toldOf } from './thing-places.js';

const MAPS = findLocalEnv('GAMECUBE_MAPS');
const LAST_STEP = 405;

/* the app draws the first of an item's entries whose `when` holds */
const shown = (item: string, s: GameState): ReferenceEntry | undefined => ITEM_GUIDE.find(e => e.item === item && (e.when === undefined || evaluate(e.when, s) === 'met'));
const opens = (entry: ReferenceEntry | undefined, s: GameState): string | undefined => {
    const pin = entry?.pins?.find(p => p.when === undefined || evaluate(p.when, s) === 'met');
    return pin && `${pin.locationId} ${pin.pinId}`;
};

describe('what a thing does and where there are more', () => {
    it('TTYD-42: every thing to use and every badge says what it does, at every step of the story, and only once', () => {
        const things = [...ITEMS.map(i => i.id), ...BADGES.flatMap(b => [b.id, wornId(b)])];
        for (const story of [0, 26, 56, 122, 213, 300, LAST_STEP]) {
            const s = state(story);
            for (const id of things) {
                const met = ITEM_GUIDE.filter(e => e.item === id && (e.when === undefined || evaluate(e.when, s) === 'met'));
                expect([id, story, met.length, (met[0]?.summary ?? '').length > 5]).toEqual([id, story, 1, true]);
            }
        }
    });

    it('TTYD-43: a place is told once the story has come to it, and no sooner', () => {
        const where = (id: string, story: number) => shown(id, state(story))?.where;
        expect(where('mushroom', 6)).toBeUndefined();
        expect(where('mushroom', 7)).toBe('Sold in Rogueport’s main square.');
        expect(where('mushroom', 97)).not.toContain('Great Tree');
        expect(where('mushroom', 98)).toContain('in the Great Tree.');
        for (const { no, id } of [...ITEMS, ...BADGES])
            for (const { at, sold, lies, told } of sourcesOf(no)) if (at > 0) expect([id, where(id, at - 1)?.includes(sold ?? lies ?? told ?? '?') ?? false]).toEqual([id, false]);
    });

    it('TTYD-43: many rooms are cut to the newest, each once', () => {
        const rooms = ['a', 'a', 'b', 'c', 'd', 'e'].map((lies, at) => ({ at, lies }));
        expect(whereText(rooms)).toBe('Lies in b; c; d; e; and elsewhere.');
        expect(whereText([{ at: 0, sold: 'in one' }, { at: 1, sold: 'in two' }, { at: 2, told: 'By hand.' }])).toBe('Sold in one and in two. By hand.');
    });

    it('TTYD-44: opens the newest counter that sells it', () => {
        const at = (story: number) => opens(shown('mushroom', state(story)), state(story));
        expect([at(0), at(7), at(26), at(98), at(LAST_STEP)]).toEqual([undefined, 'gor_01 shop_0', 'nok_00 shop_0', 'mri_07 shop_0', 'mri_07 shop_0']);
    });

    it('TTYD-44: opens a place where it still lies, not one it was taken from', () => {
        const [first, second] = sourcesOf(278).filter(s => s.lies !== undefined);
        if (!first?.pin?.flag || !second?.pin) throw new Error('HP Plus lies in two places');
        const pins = pinsOf([first, second]);
        const open = (s: GameState) => opens({ id: 'x', title: 'x', pins }, s);
        expect(open(state(LAST_STEP))).toBe(`${first.pin.locationId} ${first.pin.pinId}`);
        expect(open(state(LAST_STEP, first.pin.flag))).toBe(`${second.pin.locationId} ${second.pin.pinId}`);
    });

    it('TTYD-42: what he keeps for good is told only once he has it, and the sack once the pit is open', () => {
        const bare: GameState = { ...state(LAST_STEP), inventory: [] };
        for (const e of ITEM_GUIDE.filter(e => e.id.startsWith('kept-') && e.item !== 'strange-sack')) expect([e.id, e.when && evaluate(e.when, bare)]).toEqual([e.id, 'unmet']);
        expect(shown('strange-sack', state(177))).toBeUndefined();
        expect(shown('strange-sack', state(178))?.where).toContain('Pit of 100 Trials');
        /* the Poisoned Cake is never his */
        const told = new Set(ITEM_GUIDE.map(e => e.item));
        expect(catalogue.items.filter(i => !told.has(i.id)).map(i => i.id)).toEqual(['poisoned-cake']);
    });
});

const COLLECTED = new Set(['stars', 'shines', 'badges', 'items', 'saves']);

describe('the pictures of the Map’s marks', () => {
    const pictureOf = (label: string) => PIN_RULES.find(r => r.match.label === label)?.icon;

    it('TTYD-47: a thing in the open has its own, and the rest that of what it is in', () => {
        const open = LYING.filter(([, , pin]) => pin.startsWith('item_')).map(([no]) => [...ITEMS, ...BADGES, ...KEY_ITEMS].find(i => i.no === no));
        expect(open.length).toBeGreaterThan(20);
        for (const thing of open) if (thing) expect(pictureOf(thing.name.replaceAll('’', "'"))).toBe(thing.id);
        expect(['Chest', 'Block', 'Brick', 'Save block', 'Star Piece', 'Shine Sprite'].map(pictureOf)).toEqual(['map-chest', 'map-block', 'map-brick', 'map-save-block', 'map-star-piece', 'map-shine-sprite']);
    });

    it.skipIf(!MAPS)('TTYD-47: each mark of something to pick up has a picture that was built', () => {
        const built = readBuilt(MAPS ?? '', TTYD_GAME_ID);
        const icons = new Set(fs.readdirSync(path.join(built.folder, 'icons')).map(f => path.basename(f, '.webp')));
        const marks = built.places.flatMap(place => (place.map?.layers ?? []).flatMap(l => l.landmarks.filter(p => COLLECTED.has(p.category ?? '')).map(p => ({ room: place.id, p }))));
        expect(marks.length).toBeGreaterThan(250);
        for (const { room, p } of marks) expect([room, p.label, findPinPicture(p, { icons }, { pinRules: PIN_RULES, locationId: room }) === undefined]).toEqual([room, p.label, false]);
    });
});

describe('the places on the maps your own Mabel built', () => {
    it.skipIf(!MAPS)('TTYD-44: each is there, and is of the thing it is given for', () => {
        const built = readBuilt(MAPS ?? '', TTYD_GAME_ID);
        const pins = new Map(built.places.flatMap(place => (place.map?.layers ?? []).flatMap(l => l.landmarks.map(p => [`${place.id} ${p.id}`, p] as const))));
        const names = new Map([...ITEMS, ...BADGES, ...BOOTS, ...HAMMERS, ...KEY_ITEMS].map(i => [i.no, i.name.replaceAll('’', "'")]));
        for (const [no, room, pin] of LYING) {
            const at = pins.get(`${room} ${pin}`);
            expect([room, pin, at?.holds ?? at?.label]).toEqual([room, pin, names.get(no)]);
        }
        for (const { room, pinId } of COUNTERS) if (pinId) expect([room, pins.get(`${room} ${pinId}`)?.label]).toEqual([room, 'Shop']);
        expect(LYING.every(([, room]) => toldOf(room) <= LAST_STEP)).toBe(true);
    });
});
