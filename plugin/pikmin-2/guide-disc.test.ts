import fs from 'node:fs';
import { guardNotNull, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc, type GcDisc } from '../gamecube/disc.js';
import { getArchiveFile, readArchive } from '../gamecube/rarc.js';
import { CAVE_TREASURES } from './cave-treasures.js';
import { LEVELS } from './challenge.js';
import { BIG_ONES, SURPRISES } from './creatures.js';
import { KIND_NAMES } from './kind-names.js';
import { SOME_DAYS } from './guide/big-ones.js';
import { BIG_WAITS } from './guide/big-waits.js';
import { CAVE_NOTES, type Danger } from './guide/cave-notes.js';
import { ON_SCREEN } from './guide/screen.js';
import { BIG_HAVE, CAVE_WORTH, treasureWorth } from './guide/worth.js';
import { readable } from './flags.js';
import { drawScreen, SCREEN_ARCHIVE } from './tools/screen.js';
import { FLOWER_CAVES } from './guide/next-needs.js';
import { FOES } from './guide/creature-notes.js';
import { TREASURE_NOTES } from './guide/treasure-notes.js';
import { walkthrough } from './guide/walkthrough.js';
import { AREAS, type Area } from './stages.js';
import { isUnder, wayUp } from './fixtures/rise.js';
import { filesOf, pinsOf, placedIn } from './tools/assets.js';
import { readWater } from './tools/collision.js';
import { ITEM_LIST, TREASURE_LIST } from './tools/lists.js';
import { readLoads, readNames } from './tools/places.js';
import { GROUND_TREASURES, TREASURE_LISTS, treasureId, type TreasureList } from './treasures.js';

/* What Missions and Ref say in numbers and places, beside the player's own disc (PIKMIN2_DISC). */
const discPath = findLocalEnv('PIKMIN2_DISC');
const TIMEOUT_MS = 120_000;

function discFile(path: string): InputFile {
    const fd = fs.openSync(path, 'r');
    return { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => { const out = new Uint8Array(length); return out.subarray(0, fs.readSync(fd, out, 0, length, offset)); } };
}

/** What is a danger, and what is something big, by the game's names. */
const DANGER_KINDS: Readonly<Record<Exclude<Danger, 'pool'>, readonly string[]>> = {
    fire: ['Hiba', 'FireOtakara', 'Tank', 'FireChappy'],
    water: ['WaterOtakara', 'Wtank'],
    electric: ['ElecHiba', 'ElecBug', 'ElecOtakara'],
    gas: ['GasHiba', 'GasOtakara'],
    bombs: ['Bomb', 'BombOtakara', 'BombSarai'],
};
const BIG_KINDS = ['Houdai', 'Queen', 'KingChappy', 'SnakeCrow', 'SnakeWhole', 'Damagumo', 'BigFoot', 'DangoMushi', 'BigTreasure', 'UmiMushi', 'OoPanModoki', 'BlackMan'];
const LONGEST_FIRST = [...KIND_NAMES].sort((a, b) => b.length - a.length);

const text = (disc: GcDisc, path: string): string => Buffer.from(disc.read(path)).toString('latin1').replace(/#.*$/gm, '');

/* a creature is written with how it comes ("$1") before its name, and what it holds after it ("_...") */
function kindIn(word: string): string | undefined {
    const bare = word.replace(/^\$\d?/, '').toLowerCase();
    return LONGEST_FIRST.find(k => bare === k.toLowerCase() || bare.startsWith(`${k.toLowerCase()}_`));
}

interface Floor {
    readonly kinds: ReadonlySet<string>;
    readonly geyser: boolean;
    readonly pool: boolean;
}

function floorsOf(disc: GcDisc, area: Area, index: number): Floor[] {
    const units = 'user/Mukki/mapunits';
    const wet = (unit: string): boolean => {
        const files = readArchive(disc.read(`${units}/arc/${unit}/texts.szs`));
        try {
            return readWater(Buffer.from(getArchiveFile(files, 'waterbox.txt')).toString('latin1')).length > 0;
        } catch (error) {
            /* a unit with no water has no such file; anything else is a fault */
            if (error instanceof Error && error.message.includes('waterbox')) return false;
            throw error;
        }
    };
    return text(disc, `${units}/caveinfo/${area.folder}_${index + 1}.txt`).split('{f000}').slice(1).map(floor => {
        const list = /\{f008\}\s+-1\s+(\S+)/.exec(floor)?.[1];
        guardNotNull(list, 'a floor names its units');
        const rooms = new Set([...text(disc, `${units}/units/${list}`).matchAll(/\b((?:room|way|item|cap)\w*)\b/g)].flatMap(m => m[1] ?? []));
        return {
            kinds: new Set(floor.split(/\s+/).flatMap(w => (w.startsWith('{') || w.includes('.') ? [] : (kindIn(w) ?? [])))),
            geyser: /\{f007\}\s+4\s+1/.test(floor),
            pool: [...rooms].some(wet),
        };
    });
}

const levels = (floors: readonly Floor[], has: (f: Floor) => boolean): number[] => floors.flatMap((f, i) => (has(f) ? [i + 1] : []));

/** Everything an area places: at the first visit, always, and on some days. */
const listsOf = (disc: GcDisc, area: Area): string[] => [...disc.files.keys()].filter(f => f.startsWith(`user/Abe/map/${area.folder}/`) && f.endsWith('.txt') && !f.endsWith('route.txt'));

/** The kinds that live in an area, above ground. */
function above(disc: GcDisc, area: Area): Set<string> {
    return new Set(listsOf(disc, area).map(f => text(disc, f)).flatMap(t => [...t.matchAll(/\{teki\}\s+\{000\d\}\s+(\d+)/g)].flatMap(m => KIND_NAMES[Number(m[1])] ?? [])));
}

/** Every message of the game, without its marks, with the apostrophe the pack writes. */
function namesIn(bytes: Buffer): string[] {
    const said: string[] = [];
    let now = '';
    for (let at = 0; at < bytes.length; at++) {
        const byte = bytes.readUInt8(at);
        if (byte === 0x1a && at + 1 < bytes.length) at += Math.max(2, bytes.readUInt8(at + 1)) - 1;
        else if (byte !== 0) now += String.fromCharCode(byte);
        else {
            said.push(now.replaceAll('\'', '’'));
            now = '';
        }
    }
    return said;
}

describe.skipIf(!discPath)('the guide, beside the disc', () => {
    /* opened by the tests: this body runs even where they are skipped */
    const open = (): GcDisc => openGcDisc(discFile(discPath ?? ''));

    it('PIKTWO-42: a treasure’s row says how many it takes, and whether it lies wholly in the ground', { timeout: TIMEOUT_MS }, () => {
        const disc = open();
        const seen = AREAS.flatMap(a => pinsOf(disc, a).filter(p => /^(treasure|kit)-\d+$/.test(p.id)).map(p => {
            const least = Number(/takes (?:the strength of )?([\d,]+)/.exec(p.context ?? '')?.[1]?.replace(',', ''));
            return [p.id, a.id, least, (p.context ?? '').includes('walk right over'), least > 100];
        }));
        const told = TREASURE_NOTES.map(t => [t.id, t.area, t.least, t.only === 'white', t.only === 'purple']);
        expect([...told].sort()).toEqual([...seen].sort());
    });

    it('PIKTWO-44: a treasure higher than anyone walks says so, by the ground and the throw of the disc', { timeout: TIMEOUT_MS }, () => {
        const disc = open();
        const own = text(disc, 'user/Abe/piki/naviParms.txt');
        const parm = (name: string): number => Number(new RegExp(`\\{${name}\\}\\s+\\d+\\s+([\\d.]+)`).exec(own)?.[1]);
        const thrown = { far: parm('p010'), any: parm('p024'), yellow: parm('p054') };
        /* those that fly lower have a height of their own */
        const low = { purple: parm('q000'), white: parm('q001') };
        expect([...Object.values(thrown), ...Object.values(low)].every(n => n > 0)).toBe(true);
        expect(thrown.yellow).toBeGreaterThan(thrown.any);
        /* what a captain can do beside his Pikmin is never less than what the ground says he must */
        const allowed = { walk: [undefined], any: ['throw', 'seesaw'], yellow: ['yellow', 'seesaw'], none: ['seesaw'] };
        const wrong = AREAS.flatMap(area => {
            const { collision, pins } = filesOf(disc, area);
            const treasures = pins.filter(p => /^(treasure|kit)-\d+$/.test(p.id));
            const seesaws = pins.filter(p => p.label === 'Seesaw block');
            const walked = pins.filter(p => !/^(treasure|kit)-/.test(p.id) && !seesaws.includes(p)).map(p => p.world);
            const up = (any: number) => wayUp({ collision, walked, thrown: { ...thrown, any } });
            const [each, purple, white] = [up(thrown.any), up(low.purple), up(low.white)];
            return treasures.flatMap(({ id, world: [x, y, z] }) => {
                const { up: says, only } = TREASURE_NOTES.find(t => t.id === id) ?? {};
                const is = (only === 'purple' ? purple : only === 'white' ? white : each)([x, y, z]);
                const near = says !== 'seesaw' || seesaws.some(s => Math.hypot(s.world[0] - x, s.world[2] - z) < 500);
                return allowed[is].some(a => a === says) && near ? [] : [{ id, is, says }];
            });
        });
        expect(wrong).toEqual([]);
    });

    it('PIKTWO-45: a cave only blue Pikmin get into is one whose mouth no clog runs dry', { timeout: TIMEOUT_MS }, () => {
        const disc = open();
        const wet = AREAS.flatMap(area => {
            const { pins, waters } = filesOf(disc, area);
            const clogs = placedIn(disc, area).filter(p => p.thing.kind === 'clog').map(p => p.at);
            const stays = waters.filter(w => !clogs.some(([x, , z]) => x > w.min.x && x < w.max.x && z > w.min.z && z < w.max.z));
            return area.caves.filter(c => pins.some(p => p.id === c.id && isUnder(p.world, stays))).map(c => c.id);
        });
        expect(wet.length).toBeGreaterThan(0);
        expect(CAVE_NOTES.filter(c => c.blueOnly).map(c => c.id)).toEqual(wet);
    });

    it('PIKTWO-42: a cave’s row says what waits on which sublevel', { timeout: TIMEOUT_MS }, () => {
        const disc = open();
        for (const area of AREAS) {
            area.caves.forEach((cave, i) => {
                const floors = floorsOf(disc, area, i);
                const notes = CAVE_NOTES.find(c => c.id === cave.id);
                const dangers = Object.fromEntries([
                    ...Object.entries(DANGER_KINDS).map(([danger, kinds]) => [danger, levels(floors, f => kinds.some(k => f.kinds.has(k)))] as const),
                    ['pool', levels(floors, f => f.pool)] as const,
                ].filter(([, at]) => at.length > 0));
                expect({ sublevels: notes?.sublevels, dangers: notes?.dangers, geysers: notes?.geysers, big: notes?.big }, cave.name).toEqual({
                    sublevels: floors.length,
                    dangers,
                    geysers: levels(floors, f => f.geyser),
                    big: levels(floors, f => BIG_KINDS.some(k => f.kinds.has(k))),
                });
            });
        }
    });

    it('PIKTWO-65: the flowers Next sends him to grow on the sublevels it says', { timeout: TIMEOUT_MS }, () => {
        const disc = open();
        for (const [colour, kind] of [['purple', 'BlackPom'], ['white', 'WhitePom']] as const) {
            const { area: id, cave, sublevels } = FLOWER_CAVES[colour];
            const area = AREAS.find(a => a.id === id) ?? expect.fail(id);
            expect(levels(floorsOf(disc, area, area.caves.findIndex(c => c.id === cave)), f => f.kinds.has(kind)), cave).toEqual(sublevels);
        }
        /* and the words say the same */
        const steps = walkthrough.chapters.flatMap(c => c.steps).filter(s => s.id.startsWith('next-flower-'));
        expect(steps.map(s => /sublevels? (\d)(?: and (\d))?/.exec(s.text)?.slice(1).flatMap(n => (n ? [Number(n)] : [])))).toEqual([[2, 4], [2, 4], [3], [3]]);
    });

    it('PIKTWO-49: each of the big ones waits where the rows say, and nowhere else', { timeout: TIMEOUT_MS }, () => {
        const disc = open();
        for (const { id, kind } of BIG_ONES) {
            const name = KIND_NAMES[kind] ?? '';
            const found = AREAS.flatMap(a => [
                ...(above(disc, a).has(name) ? [[a.folder, []] as const] : []),
                ...a.caves.flatMap((c, i) => {
                    const at = levels(floorsOf(disc, a, i), f => f.kinds.has(name));
                    return at.length > 0 ? [[c.code, at] as const] : [];
                }),
            ]);
            expect(BIG_WAITS[id], id).toEqual(Object.fromEntries(found));
            /* a list for some days says from which to which in its name, from 0; the game's days are told from 1 */
            const days = AREAS.flatMap(a => {
                const own = listsOf(disc, a).filter(f => text(disc, f).split(/\{teki\}\s+\{000\d\}\s+/).slice(1).some(t => Number(/^\d+/.exec(t)?.[0]) === kind));
                const from = own.map(f => /(\d+)-\d+\.txt$/.exec(f)?.[1]);
                return own.length === 0 || from.includes(undefined) ? [] : [[a.folder, Math.min(...from.map(Number)) + 1] as const];
            });
            expect(SOME_DAYS[id] ?? {}, id).toEqual(Object.fromEntries(days));
        }
    });

    it('PIKTWO-42: a creature is told of where it lives, and every one that lives somewhere is told of', { timeout: TIMEOUT_MS }, () => {
        const disc = open();
        const places = AREAS.flatMap(a => [{ code: a.folder, kinds: above(disc, a) }, ...a.caves.map((c, i) => ({ code: c.code, kinds: new Set(floorsOf(disc, a, i).flatMap(f => [...f.kinds])) }))]);
        const nameOf = (n: number): string => KIND_NAMES[n] ?? '';
        for (const f of FOES) {
            const lives = places.filter(p => f.kinds.some(n => p.kinds.has(nameOf(n)))).map(p => p.code);
            expect(f.lives.split(' ').sort(), f.title).toEqual(lives.sort());
        }
        const told = new Set([...FOES.flatMap(f => f.kinds), ...SURPRISES.map(s => s.kind)].map(nameOf));
        const left = [...new Set(places.flatMap(p => [...p.kinds]))].filter(k => !told.has(k)).sort();
        /* plants and the pellets on them, flies that do nothing, things that stand about, and the traps the caves' rows name */
        expect(left).toEqual(['Bomb', 'Chiyogami', 'Clover', 'DaiodoGreen', 'DaiodoRed', 'Egg', 'ElecHiba', 'GasHiba', 'Hiba', 'HikariKinoko', 'KareOoinu_l', 'KareOoinu_s', 'Magaret', 'Nekojarashi', 'Ooinu_l', 'Ooinu_s', 'Pelplant', 'Rock', 'ShijimiChou', 'Tanpopo', 'Tukushi', 'Wakame_l', 'Wakame_s', 'Watage', 'Zenmai']);
    });

    it('PIKTWO-74: every treasure down a cave is on the sublevels the disc puts it on, with a creature or without', { timeout: TIMEOUT_MS }, () => {
        const disc = open();
        const idOf = new Map<string, string>([...readNames(text(disc, TREASURE_LIST)).map((n, i) => [n, treasureId('treasure', i)] as const), ...readNames(text(disc, ITEM_LIST)).map((n, i) => [n, treasureId('kit', i)] as const)]);
        expect(idOf.size).toBe(TREASURE_LISTS.treasure + TREASURE_LISTS.kit);
        const found = new Map<string, { cave: string; sublevels: number[]; held: boolean }>();
        const put = (id: string, cave: string, level: number, held: boolean): void => {
            const had = found.get(id);
            expect(had?.cave ?? cave, id).toBe(cave);
            found.set(id, { cave, sublevels: [...(had?.sublevels ?? []), level], held });
        };
        for (const area of AREAS) {
            area.caves.forEach((cave, i) => text(disc, `user/Mukki/mapunits/caveinfo/${area.folder}_${i + 1}.txt`).split('{f000}').slice(1).forEach((floor, k) => {
                for (const w of floor.split(/\s+/)) {
                    const kind = kindIn(w);
                    const lies = idOf.get(w);
                    /* what a creature has stands behind its name */
                    const has = kind === undefined ? undefined : idOf.get(w.replace(/^\$\d?/, '').slice(kind.length + 1));
                    if (lies) put(lies, cave.id, k + 1, false);
                    else if (has) put(has, cave.id, k + 1, true);
                    /* the last creature's five are in its program, and no list has them */
                    if (kind === 'BigTreasure') for (const n of ['elec', 'fire', 'gas', 'water', 'loozy']) put(idOf.get(n) ?? expect.fail(n), cave.id, k + 1, true);
                }
            }));
        }
        expect(Object.fromEntries(CAVE_TREASURES.map(({ id, cave, sublevels, held }) => [id, { cave, sublevels, held }]))).toEqual(Object.fromEntries(found));
        expect(found.size).toBe(AREAS.flatMap(a => a.caves).reduce((sum, c) => sum + c.treasures, 0));
    });

    it('PIKTWO-82: what a treasure, a cave and a big one are worth, and which treasures a big one has, are the disc’s own', { timeout: TIMEOUT_MS }, () => {
        const disc = open();
        const loads = { treasure: readLoads(text(disc, TREASURE_LIST)), kit: readLoads(text(disc, ITEM_LIST)) };
        const worthOf = ({ list, index }: { readonly list: TreasureList; readonly index: number }): number => loads[list][index]?.pokos ?? expect.fail(`${list} ${index}`);
        const all = new Map([...GROUND_TREASURES, ...CAVE_TREASURES].map(t => [t.id, worthOf(t)]));
        for (const t of GROUND_TREASURES) expect(treasureWorth(t.id), t.name).toBe(`${readable(worthOf(t))} Pokos for the ship.`);
        for (const c of AREAS.flatMap(a => a.caves)) expect(CAVE_WORTH[c.id], c.name).toBe(CAVE_TREASURES.filter(t => t.cave === c.id).reduce((sum, t) => sum + worthOf(t), 0));
        const idOf = new Map<string, string>([...readNames(text(disc, TREASURE_LIST)).map((n, i) => [n, treasureId('treasure', i)] as const), ...readNames(text(disc, ITEM_LIST)).map((n, i) => [n, treasureId('kit', i)] as const)]);
        const words = AREAS.flatMap(a => a.caves.flatMap((_, i) => text(disc, `user/Mukki/mapunits/caveinfo/${a.folder}_${i + 1}.txt`).split(/\s+/)));
        for (const { id, kind } of BIG_ONES) {
            const name = KIND_NAMES[kind] ?? '';
            const down = words.flatMap(w => (kindIn(w) === name ? (idOf.get(w.replace(/^\$\d?/, '').slice(name.length + 1)) ?? []) : []));
            const above = AREAS.flatMap(a => placedIn(disc, a)).flatMap(({ thing }) => (thing.kind === 'creature' && thing.foe === kind && thing.holds ? [treasureId(thing.holds.list, thing.holds.index)] : []));
            /* the last one's five are in its program */
            const has = id === 'titan-dweevil' ? ['elec', 'fire', 'gas', 'water', 'loozy'].map(n => idOf.get(n) ?? expect.fail(n)) : [...new Set([...down, ...above])];
            expect(BIG_HAVE[id], id).toEqual(Object.fromEntries(has.map(t => [t, all.get(t)])));
        }
    });

    it('PIKTWO-85: the picture of the screen has each part beside its number', { timeout: TIMEOUT_MS }, () => {
        const { width, pixels } = drawScreen(readArchive(open().read(SCREEN_ARCHIVE)));
        const bare = [...pixels.subarray((240 * width + 320) * 4, (240 * width + 320) * 4 + 3)].join();
        /* the number stands beside its part, so as not to hide it on a phone */
        const BESIDE = 60;
        const isDrawn = ([x, y]: readonly [number, number]): boolean => Array.from({ length: (2 * BESIDE) ** 2 }, (_, i) => ({ dx: (i % (2 * BESIDE)) - BESIDE, dy: Math.floor(i / (2 * BESIDE)) - BESIDE }))
            .map(({ dx, dy }) => ({ px: Math.round(x * width) + dx, py: Math.round(y * 480) + dy }))
            .some(({ px, py }) => px >= 0 && px < width && py >= 0 && py < 480 && [...pixels.subarray((py * width + px) * 4, (py * width + px) * 4 + 3)].join() !== bare);
        const { callouts } = ON_SCREEN.kind === 'onScreen' ? ON_SCREEN : expect.fail();
        expect(callouts.filter(c => !c.at || !isDrawn(c.at)).map(c => c.label)).toEqual([]);
    });

    it('PIKTWO-74: every treasure goes by the game’s own name', { timeout: TIMEOUT_MS }, () => {
        const messages = namesIn(Buffer.from(getArchiveFile(readArchive(open().read('message/mesRes_eng.szs')), 'pikmin2.bmg'))).map(m => m.replace(/\s+/g, ' ').trim());
        /* one after another as in the game's lists, the kit after the rest, and each twice */
        const first = messages.indexOf(CAVE_TREASURES.find(t => t.list === 'treasure' && t.index === 0)?.name ?? expect.fail());
        const nameOf = (list: TreasureList, index: number) => messages[first + 2 * (index + (list === 'kit' ? TREASURE_LISTS.treasure : 0))];
        for (const t of [...GROUND_TREASURES, ...CAVE_TREASURES]) expect(nameOf(t.list, t.index), t.id).toBe(t.name);
    });

    it('PIKTWO-72: the levels of Challenge Mode go by the game’s own names, in the order the card keeps them', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(discPath ?? ''));
        /* a name starts with marks for how it is drawn: 0x1a, how long the mark is, and the rest of it */
        const messages = namesIn(Buffer.from(getArchiveFile(readArchive(disc.read('message/mesRes_eng.szs')), 'pikmin2.bmg')));
        /* the list of levels says which name each has, by its place among the thirty */
        const places = [...Buffer.from(disc.read('user/Matoba/challenge/stages.txt')).toString('latin1').matchAll(/^\s*(\d+)\s*# 2d index/gm)].map(m => Number(m[1]));
        const first = messages.indexOf(LEVELS[0]);
        expect(first).toBeGreaterThan(0);
        expect(places.map(at => messages[first + at])).toEqual([...LEVELS]);
    });
});
