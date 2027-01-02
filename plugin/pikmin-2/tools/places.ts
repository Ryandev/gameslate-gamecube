/*! Derived from projectPiki/pikmin2 (CC0-1.0): how a list of things to place is kept (GeneratorMgr::read, Generator::read, GenItem, GenPellet, GenObjectEnemy and each item's generatorRead), and what a creature carries (OtakaraItemCode) */
import { guard, guardNotNull } from '@mabelguide/sdk';
import type { Body } from '../guide/creature-notes.js';
import { KEEPS, keptSpot } from '../kept.js';
import type { TreasureList } from '../treasures.js';

/*
 * What an area places: lists of text, each thing in braces of its own with braces in it. A file
 * may hold more things than the count it opens with: the game reads that many and no more, and so
 * do we, for the rest are leftovers.
 */

export type Vec = readonly [number, number, number];

export type Thing =
    | { readonly kind: 'treasure'; readonly list: TreasureList; readonly index: number }
    /** by the game's number of its kind, and the treasure it has */
    | { readonly kind: 'creature'; readonly foe: number; readonly holds?: { readonly list: TreasureList; readonly index: number } }
    /** 0 to 2 a colour's Onion, 4 the ship; `landed`: where it stands once it follows him */
    | { readonly kind: 'onion'; readonly which: number; readonly landed: boolean }
    | { readonly kind: 'cave'; readonly code: string }
    | { readonly kind: 'gate'; readonly electric: boolean; readonly black: boolean }
    | { readonly kind: 'bridge'; readonly shape: number }
    /** a thing the weight of Pikmin moves: a paper bag, or one end of a seesaw */
    | { readonly kind: 'weight'; readonly pikmin: number; readonly seesaw: boolean }
    | { readonly kind: 'clog' }
    | { readonly kind: 'plant'; readonly berries: 'spicy' | 'bitter' | 'either' }
    /** what makes the plants near it wither */
    | { readonly kind: 'mould' }
    /** a patch to clear away, which may hide nectar */
    | { readonly kind: 'patch'; readonly of: 'grass' | 'pebbles' };

export interface Placed {
    readonly thing: Thing;
    readonly at: Vec;
    /** where the game says it stands once it keeps how far it has come; undefined where it keeps nothing of it */
    readonly kept?: readonly [number, number];
}

type Node = string | readonly Node[];

const COMMENT = /#.*$/gm;

function nodesOf(text: string): Node[] {
    const root: Node[] = [];
    const open: Node[][] = [root];
    for (const word of text.replace(COMMENT, '').split(/\s+/)) {
        const last = open.at(-1);
        guardNotNull(last, 'a list closes more braces than it opens');
        if (word === '{') {
            const inner: Node[] = [];
            last.push(inner);
            open.push(inner);
        } else if (word === '}') open.pop();
        else if (word !== '') last.push(word);
    }
    guard(open.length === 1, 'a list leaves a brace open');
    return root;
}

function word(node: Node | undefined): string {
    guard(typeof node === 'string', 'a word is missing from a list of things');
    return node;
}

function num(node: Node | undefined): number {
    const n = Number(word(node));
    guard(Number.isFinite(n), () => `${word(node)} is no number`);
    return n;
}

function groupOf(node: Node | undefined): readonly Node[] {
    guard(node !== undefined && typeof node !== 'string', 'a thing has no part of its own');
    return node;
}

/* a version, what the game keeps of it, the days it takes to come back, then 32 letters of a name */
const NAME_AT = 3;
const NAME_LETTERS = 32;
const KEEPS_AT = 1;
const SPOT_AT = NAME_AT + NAME_LETTERS;
const KIND_AT = SPOT_AT + 6;
const BODY_AT = KIND_AT + 2;
/* an item's own part: its four letters, three turns, a version */
const ITEM_AT = 5;
/* a creature that carries a treasure has it told after these, by the version of its words */
const CARRIES_AT: Readonly<Record<string, number>> = { '{0003}': 6, '{0004}': 6, '{0005}': 7 };
const FOE_AT = 2;
const PELLET_LISTS: Readonly<Record<number, TreasureList>> = { 3: 'treasure', 4: 'kit' };
const DOWN_SEESAW = 1;
const BERRIES = ['spicy', 'bitter', 'either'] as const;
const PATCHES = ['pebbles', 'grass'] as const;
function oneOf<T>(all: readonly T[], at: Node | undefined): T {
    const one = all[num(at)];
    guard(one !== undefined, () => `${word(at)} is none of ${all.length} kinds`);
    return one;
}

function itemOf(item: readonly Node[]): Thing | undefined {
    const own = (i: number): Node | undefined => item[ITEM_AT + i];
    switch (word(item[0])) {
        case '{onyn}':
            return { kind: 'onion', which: num(own(0)), landed: num(own(1)) === 1 };
        case '{cave}':
            return { kind: 'cave', code: word(own(2)).slice(1, -1) };
        case '{gate}':
            return { kind: 'gate', electric: false, black: num(own(1)) === 1 };
        case '{dgat}':
            return { kind: 'gate', electric: true, black: false };
        case '{brdg}':
            return { kind: 'bridge', shape: num(own(0)) };
        case '{dwfl}':
            return { kind: 'weight', pikmin: num(own(0)), seesaw: num(own(2)) === DOWN_SEESAW };
        case '{barl}':
            return { kind: 'clog' };
        case '{plnt}':
            return { kind: 'plant', berries: oneOf(BERRIES, own(0)) };
        case '{rock}':
            return { kind: 'mould' };
        case '{weed}':
            return { kind: 'patch', of: oneOf(PATCHES, own(1)) };
        default:
            /* mitites: nothing to go for */
            return undefined;
    }
}

function thingOf(body: readonly Node[]): Thing | undefined {
    const kind = word(body[0]);
    if (kind === '{item}') return itemOf(groupOf(body[2]));
    if (kind === '{pelt}') {
        const pellet = groupOf(body[2]);
        const list = PELLET_LISTS[num(pellet[0])];
        return list && { kind: 'treasure', list, index: num(pellet[ITEM_AT]) };
    }
    if (kind !== '{teki}') return undefined;
    const at = CARRIES_AT[word(body[1])];
    guardNotNull(at, () => `a creature is told in words of ${word(body[1])}, which are unknown`);
    const code = num(body[BODY_AT - KIND_AT + at]);
    const list = PELLET_LISTS[code >> 8];
    return { kind: 'creature', foe: num(body[FOE_AT]), ...(list ? { holds: { list, index: code & 0xff } } : {}) };
}

/** What a list places that a player goes to, and its creatures, each where it stands. */
export function readPlaces(text: string): Placed[] {
    const nodes = nodesOf(text);
    const count = num(nodes[5]);
    const groups = nodes.slice(6, 6 + count).map(groupOf);
    guard(groups.length === count, () => `a list of ${count} things holds ${groups.length}`);
    return groups.flatMap(g => {
        const spot = (i: number): number => num(g[SPOT_AT + i]) + num(g[SPOT_AT + 3 + i]);
        const thing = thingOf(g.slice(KIND_AT));
        const kept = (i: number): number => keptSpot(num(g[SPOT_AT + i]), num(g[SPOT_AT + 3 + i]));
        const keeps = (num(g[KEEPS_AT]) & KEEPS.thing) !== 0;
        return thing ? [{ thing, at: [spot(0), spot(1), spot(2)], ...(keeps ? { kept: [kept(0), kept(2)] } : {}) }] : [];
    });
}

/** The spots of an area's own net of ways, which the Pikmin carry along. */
export function readWays(text: string): Vec[] {
    const [, ...points] = nodesOf(text);
    /* its number, how many it leads to, each of those, then where it is and how wide */
    return points.map(p => {
        const own = groupOf(p);
        const links = num(own[1]);
        return [num(own[2 + links]), num(own[3 + links]), num(own[4 + links])];
    });
}

/** How many Pikmin carry each thing of one of the game's lists, in its order. */
export interface Load {
    readonly least: number;
    readonly most: number;
    /** what it is worth to the ship */
    readonly pokos: number;
    /** `whole`: nothing of it shows, so only white Pikmin find it */
    readonly buried: 'no' | 'partly' | 'whole';
}

/* Pellet::onInit: the disc's 128 stands for a thousand, more than its lists were made for */
const WRITTEN_FOR_MOST = 128;
const MOST_OF_ALL = 1000;
const strength = (written: number): number => (written === WRITTEN_FOR_MOST ? MOST_OF_ALL : written);

/* a list of treasures: its count, then a pair of words for each fact of each, closed by the word `end` */
const entriesOf = (text: string): (readonly Node[])[] => nodesOf(text).filter(n => typeof n !== 'string');

/** What the disc's own files go by for each thing of one of the game's lists, in its order. */
export const readNames = (text: string): string[] => entriesOf(text).map(entry => word(entry[entry.indexOf('name') + 1]));

/** What a beaten creature's body comes to, by the disc's name of its kind. */
export const readBodies = (text: string): ReadonlyMap<string, Body> =>
    new Map(entriesOf(text).map(entry => {
        const fact = (name: string): number => num(entry[entry.indexOf(name) + 1]);
        return [word(entry[entry.indexOf('name') + 1]), { least: fact('min'), seeds: fact('pikicountmax'), pokos: fact('money') }];
    }));

export function readLoads(text: string): Load[] {
    return entriesOf(text).map(entry => {
        const fact = (name: string): number => num(entry[entry.indexOf(name) + 1]);
        const deep = fact('depth');
        return { least: strength(fact('min')), most: fact('max'), pokos: fact('money'), buried: deep <= 0 ? 'no' : deep < fact('depth_max') ? 'partly' : 'whole' };
    });
}
