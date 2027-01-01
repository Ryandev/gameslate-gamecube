import type { ActorFacts, InputFile } from '@mabelguide/sdk';
import type { GcDisc } from '../gamecube/disc.js';
import { share, type Built, type Counts } from '../gamecube/fixtures/counted.js';
import { isUseful } from './counted.fixtures.js';
import { BOSSES } from './guide/foes.js';
import { CAST, PEOPLE } from './guide/people.js';
import { TROUBLES } from './guide/troubles.js';
import { KEY_ITEMS } from './items.js';
import { catalogue } from './pack.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { folderOf, getRoom, ROOMS } from './rooms.js';
import { scriptOf } from './tools/assets.js';
import { fightsOf } from './tools/foe-battle.js';
import { readFoes, type Foe } from './tools/foe-notes.js';
import { plainText, readItems, readMessages, readText } from './tools/names.js';
import { readRel, textAt, type Rel } from './tools/rel.js';
import { PUTS } from './tools/pins.js';
import { callsFrom } from './tools/scripts.js';

/*
 * The totals the disc itself gives, for support.json: whom it has a name for, which fights have a boss's
 * music, what its scripts ask Mario for and every thing in its table. What Mabel lacks of them shows by
 * itself. Tests only, and nothing of the disc is kept: it is read from the player's own (TTYD_DISC).
 */

interface Message {
    readonly tag: string;
    readonly text: string;
}
const messagesOf = (disc: GcDisc): Message[] =>
    [...disc.files.keys()].filter(f => f.startsWith('msg/US/')).flatMap(f => [...readMessages(disc.read(f))].map(([tag, text]) => ({ tag, text: plainText(text).replace(/\s+/g, ' ') })));

/* Goombella's word on somebody goes by who it is, in Japanese, and begins "That's Garf." */
const OF_SOMEBODY = /[\x80-\xff]/;
const WORD = String.raw`(?:(?:Mr|Ms|Sr|Jr|[A-Z])\.|[A-Z][\w-]*)`;
const NAMED = new RegExp(String.raw`^(?:\S+ )?(?:That's|This is|It's|He's|She's) (${WORD}(?: ${WORD})*)(?! the)(?=[.,!? ]|$)`);
const TITLES = /^(Admiral|Professor|Princess|General|Mayor|Sir|Lord|Chef|Mr\.|Ms\.) /;
const plainName = (name: string): string => name.replace(TITLES, '');
const isSame = (one: string, other: string): boolean => [one, other].some((a, i) => plainName(a) === plainName(i === 0 ? other : one)) || plainName(one).startsWith(`${plainName(other)} `);

/** Whoever the disc's words on the people call by name, and those Mabel knows from elsewhere. */
function named(messages: readonly Message[]): string[] {
    const told = messages.flatMap(({ tag, text }) => (OF_SOMEBODY.test(tag) ? (NAMED.exec(text)?.[1] ?? []) : []));
    const ours = PEOPLE.map(p => p.name);
    return [...ours, ...new Set(told.filter(name => !ours.some(our => isSame(our, name))))];
}

/* somebody spoken of in this many of the game's messages is one of its main cast */
const OFTEN = 10;
function spokenOf(messages: readonly Message[], name: string): number {
    const word = new RegExp(String.raw`\b${plainName(name).replaceAll('.', String.raw`\.`)}(?!\w)`);
    return new Set(messages.filter(m => word.test(m.text)).map(m => m.text)).size;
}

const areas = [...new Set(ROOMS.map(r => r.id.slice(0, r.id.indexOf('_'))))];
const programsOf = (disc: GcDisc): { area: string; rel: Rel }[] => areas.flatMap(area => [`rel/${area}.rel`, `rel/${area}2.rel`].filter(f => disc.files.has(f)).map(f => ({ area, rel: readRel(disc.read(f)) })));

const FIGHT_WORDS = 17;
/* the tunes of the big fights and of those midway; the small ones' (KOBOSS) plays for any Cleft in a story scene */
const BOSS_TUNE = /^BGM_(BOSS|CHUBOSS)_/;
function tuneOf(rel: Rel, at: number): string {
    const words = Array.from({ length: FIGHT_WORDS }, (_, i) => rel.pointers.get(at + i * 4));
    return words.flatMap(w => (w?.own ? textAt(rel, w.at) : [])).find(w => w.startsWith('BGM_')) ?? '';
}

/** The bosses: who is marked as one, and the fights with a boss's music that none of them is in. */
export function bossesOf(disc: GcDisc, foes: readonly Foe[]): { name: string; units: readonly number[] }[] {
    const nameOf = (unit: number): string | undefined => foes.find(f => f.unit === unit)?.title;
    const known = new Set(BOSSES.flatMap(b => [b.unit, b.fightOf ?? b.unit]));
    const others = programsOf(disc).flatMap(({ area, rel }) =>
        fightsOf(rel)
            .filter(f => BOSS_TUNE.test(tuneOf(rel, f.at)))
            .map(f => ({ area, units: [...new Set(f.groups.flatMap(g => g.foes.flatMap(one => one.unit ?? [])))] }))
            .filter(f => !f.units.some(u => known.has(u)) && f.units.some(u => nameOf(u) !== undefined))
            .map(f => ({ name: `${getRoom(ROOMS.find(r => r.id.startsWith(f.area))?.id ?? '').name.split(':')[0]}: ${f.units.flatMap(u => nameOf(u) ?? []).join(' and ')}`, units: f.units })),
    );
    return [...BOSSES.map(b => ({ name: nameOf(b.unit) ?? '', units: [b.unit] })), ...new Map(others.map(o => [o.name, o])).values()];
}

const CHECKS_ITEM = 0x800f0bb4;
const TAKES_ITEM = 0x800f0da8;
interface Ask {
    readonly room: string;
    readonly item: (typeof KEY_ITEMS)[number];
}
/** What the scripts of each room look for among his things, or take from him. */
function asksOf(disc: GcDisc): Ask[] {
    return ROOMS.flatMap(({ id }) => {
        const { rel, script } = scriptOf(disc, id, folderOf(id).slice(2));
        const asked = new Set(callsFrom(rel, script).flatMap(({ fn, args: [no] }) => (!fn.own && (fn.at === CHECKS_ITEM || fn.at === TAKES_ITEM) ? [no] : [])));
        return KEY_ITEMS.filter(item => asked.has(item.no)).map(item => ({ room: id, item }));
    });
}
function putIn(disc: GcDisc, room: string): ReadonlySet<unknown> {
    const { rel, script } = scriptOf(disc, room, folderOf(room).slice(2));
    return new Set(callsFrom(rel, script).flatMap(({ fn, args }) => (!fn.own && fn.at === PUTS.item ? [args[1]] : [])));
}
/** The rooms whose scripts put each of these things there, by its number. */
export const roomsPutting = (disc: GcDisc, things: readonly number[]): Map<number, string[]> =>
    new Map(things.map(no => [no, ROOMS.flatMap(({ id }) => (putIn(disc, id).has(no) ? [id] : []))]));
const areaOf = (room: string): string => room.slice(0, room.indexOf('_'));
/* the shop looks which of the books to sell next; nobody asks for one */
const NOT_NEEDED = /^Super Luigi/;
/** One for each thing an area wants, however many of its rooms look for it. */
const wanted = (asks: readonly Ask[]): Ask[] => [...new Map(asks.filter(a => !NOT_NEEDED.test(a.item.name)).map(a => [`${areaOf(a.room)} ${a.item.name}`, a])).values()];
const placed = ({ room, item }: Ask): string => `${getRoom(room).name}: ${item.name}`;

/* what opens a way with no padlock on it, beside the keys; a Black Key opens a chest */
const WAY_OPENERS = ['Moon Stone', 'Sun Stone', 'Skull Gem', 'Gate Handle'];
const opensWay = ({ item: { name } }: Ask): boolean => WAY_OPENERS.includes(name) || (name.endsWith(' Key') && name !== 'Black Key');

/* numbers of the table that are no thing he carries: what lies about and is counted at once, and the game's blanks */
const COUNTED_AT_ONCE = ['Coin', 'Pianta', 'Star Piece', 'Shine Sprite'];
const typed = (name: string): string => name.replace(/'/g, '’').replace(/"(\w)"/, '“$1”');
const isThing = (name: string): boolean => /^[A-Z][\x20-\x7e’‘“”\x91-\x94]+$/.test(name) && name !== 'Invalid Item' && !COUNTED_AT_ONCE.includes(name);

export function ofTheDisc(disc: GcDisc, image: InputFile, { places }: Pick<Built, 'places'>, cards: readonly ActorFacts[]): Counts {
    const text = readText(disc, image);
    const messages = messagesOf(disc);
    const people = named(messages);
    const cast = CAST.map(p => p.name);
    const bosses = bossesOf(disc, readFoes(text));
    const marked = new Set(BOSSES.map(b => b.unit));
    const nameOf = new Map(readFoes(text).map(f => [f.unit, f.title]));
    const helps = (unit: number): boolean => cards.some(c => c.name === nameOf.get(unit) && isUseful(c));
    const ofBosses = share(bosses, { has: b => b.units.some(u => marked.has(u)), name: b => b.name, from: 'The fights with a boss’s music on the disc' });
    const asks = asksOf(disc);
    const needs = (catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps).flatMap(s => (s.needs ?? []).flat().map(item => ({ area: areaOf(s.locationId ?? ''), item })));
    const ofJobs = TROUBLES.map(t => JSON.stringify(t).toLowerCase());
    const isTold = ({ room, item }: Ask): boolean => needs.some(n => n.area === areaOf(room) && n.item === item.id) || ofJobs.some(t => t.includes(` ${item.name.toLowerCase()}`));
    const locks = new Set(places.filter(p => p.map?.layers.some(l => l.landmarks.some(pin => pin.category === PIN_CATEGORIES.locks))).map(p => p.id));
    const labels = catalogue.items.map(i => i.label);
    const things = [...labels, ...new Set(readItems(text).map(i => typed(i.name)).filter(name => isThing(name) && !labels.includes(name)))];
    return {
        'map.people': share(people, { has: name => PEOPLE.some(p => p.name === name && p.rows.length > 0), name: name => name, from: 'Whom the disc’s own words on the people call by name' }),
        'ref.people': share([...cast, ...people.filter(name => !cast.some(one => isSame(one, name)) && spokenOf(messages, name) >= OFTEN)], { has: name => cast.includes(name), name: name => name, from: 'Who is spoken of in ten or more of the game’s messages' }),
        ...Object.fromEntries(['map.bosses', 'map.bossPictures', 'ref.bosses', 'ref.bossPictures'].map(id => [id, ofBosses])),
        'map.bossTips': share(bosses, { has: b => b.units.some(helps), name: b => b.name, from: 'The fights with a boss’s music on the disc' }),
        'missions.requirements': share(wanted(asks), { has: isTold, name: placed, from: 'What the rooms’ scripts look for among his things' }),
        'map.lockedDoors': share(asks.filter(opensWay), { has: ({ room }) => locks.has(room), name: placed, from: 'The ways the rooms’ scripts open for a key or the like' }),
        'items.carried': share(things, { has: name => labels.includes(name), name: name => name, from: 'The disc’s own table of things, and the ranks of a partner' }),
    };
}
