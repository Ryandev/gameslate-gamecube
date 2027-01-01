import fs from 'node:fs';
import { actorLabelToSlug, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { PAGE } from '../addresses.js';
import { CREATURE_PAGES, creatureFacts } from '../guide/creature-notes.js';
import { PART_NOTES, type PartNotes } from '../guide/part-notes.js';
import { SURPRISES } from '../met.js';
import { PARTS } from '../parts.js';
import { AREAS, COLOURS, type Area, type Colour } from '../stages.js';
import { placedIn } from './assets.js';
import type { Generator, Placed } from './gen.js';
import { readMod, SURFACE, type CollisionTriangle } from './mod.js';
import { readLoads } from './tables.js';

/*
 * What the guide says of each part's colours and of where creatures live, against the player's own
 * disc (PIKMIN_DISC): the paths Pikmin carry along, with the walls, water and fire on them, as the
 * game's own path finder takes them. Skipped unless it's set.
 */
const discPath = findLocalEnv('PIKMIN_DISC');
const TIMEOUT_MS = 120_000;
/* as near as Pikmin on a path come to a jet of fire */
const AT_FIRE = 110;
/* a bridge covers the water this far ahead of where it begins, and this far to its sides */
const BRIDGE_LONG = 320;
const BRIDGE_WIDE = 60;
const BESIDE_SHIP = 20;
/* the jet of fire, among the game's creatures (TEKI_) */
const FIRE = 23;
/* the flower that turns Pikmin its own colour, among the big ones (GENBOSS_) */
const CANDYPOP = 5;

type Spot = readonly [x: number, z: number];
const away = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const spotOf = (g: Generator): Spot => [g.at[0], g.at[2]];

function image(path: string): InputFile {
    const fd = fs.openSync(path, 'r');
    return { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => { const out = new Uint8Array(length); return out.subarray(0, fs.readSync(fd, out, 0, length, offset)); } };
}

/** What the highest ground at a spot is made of. */
function surfaceAt(ground: readonly CollisionTriangle[], [x, z]: Spot): number | undefined {
    let top = -Infinity;
    let surface: number | undefined;
    for (const t of ground) {
        const [a, b, c] = [t.a, t.b, t.c];
        const whole = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
        if (whole === 0) continue;
        const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / whole;
        const v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / whole;
        const y = u * a.y + v * b.y + (1 - u - v) * c.y;
        if (u >= 0 && v >= 0 && u + v <= 1 && y > top) [top, surface] = [y, t.surface];
    }
    return surface;
}

const isBridge = (t: Placed): boolean => t.kind === 'work' && t.to === undefined;

function waysIn(disc: GcDisc, area: Area) {
    const { trailer, collision } = readMod(disc.read(`dataDir/courses/${area.model}`));
    const ground = collision.filter(t => t.up > 0.2);
    const route = Buffer.from(trailer).toString('latin1').split(/\broute\s*\{/)[1] ?? '';
    const points = [...route.matchAll(/\bindex\s+(\d+)[\s\S]*?\bpos\s+(\S+)\s+\S+\s+(\S+)/g)].map(([, , x, z]): Spot => [Number(x), Number(z)]);
    const links = [...route.matchAll(/\blink\s*\{\s*(\d+)\s+(\d+)/g)].map(([, a, b]) => [Number(a), Number(b)] as const);
    const things = placedIn(disc, area).flatMap(p => p.things);
    const bridged = (at: Spot): boolean => things.filter(g => isBridge(g.thing)).some(g => {
        const turn = ((g.facingDeg ?? 0) * Math.PI) / 180;
        const [dx, dz] = [at[0] - g.at[0], at[1] - g.at[2]];
        const ahead = dx * Math.sin(turn) + dz * Math.cos(turn);
        return ahead > 0 && ahead < BRIDGE_LONG && Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) < BRIDGE_WIDE;
    });
    const wet = points.map(p => surfaceAt(ground, p) === SURFACE.WATER && !bridged(p));
    const nearest = (at: Spot, dry: boolean): number => points.map((p, i) => ({ i, far: dry && wet[i] ? Infinity : away(p, at) })).sort((a, b) => a.far - b.far)[0]?.i ?? -1;
    const beside = (match: (t: Placed) => boolean, within: number): Set<number> => new Set(things.filter(g => match(g.thing)).flatMap(g => points.flatMap((p, i) => (away(p, spotOf(g)) < within ? [i] : []))));
    const shutBy = (match: (t: Placed) => boolean): Set<number> => new Set(things.filter(g => match(g.thing)).map(g => nearest(spotOf(g), false)));
    const ship = things.find(g => g.thing.kind === 'item' && g.thing.item === 'ufo');
    if (!ship) throw new Error(`${area.id} has no ship`);
    /* two spots of a path can lie beside the ship, and some are only ever left: either will do */
    const best = Math.min(...points.filter((_, i) => !wet[i]).map(p => away(p, spotOf(ship))));
    const goals = points.flatMap((p, i) => (!wet[i] && away(p, spotOf(ship)) < best + BESIDE_SHIP ? [i] : []));
    return {
        /** whether it can be carried to the ship, keeping out of these spots of the paths */
        canCarry(from: Spot, dry: boolean, shut: ReadonlySet<number> = new Set()): boolean {
            const start = nearest(from, dry);
            const seen = new Set([start]);
            for (const at of seen) for (const [a, b] of links) if (a === at && !shut.has(b) && !(dry && wet[b])) seen.add(b);
            return goals.some(g => seen.has(g));
        },
        stone: shutBy(t => t.kind === 'item' && t.item.startsWith('sluice bomb')),
        fire: beside(t => t.kind === 'creature' && t.type === FIRE, AT_FIRE),
        isWet: (at: Spot): boolean => surfaceAt(ground, at) === SURFACE.WATER,
        things,
    };
}

const wants = ({ carriers, helpers = {} }: PartNotes, c: Colour): boolean => carriers === c || (helpers[c] ?? 0) > 0;

describe.skipIf(!discPath)('the guide, against the disc itself', () => {
    const disc = (): GcDisc => openGcDisc(image(discPath ?? ''));
    const holds = (t: Placed, loads: readonly { readonly id: string }[]): string | undefined => (t.kind === 'pellet' ? t.pellet : t.kind === 'creature' ? t.pellet : t.kind === 'boss' && t.carries !== undefined ? loads[t.carries]?.id : undefined);

    it('PIKMIN-35: each part asks for the colours its way home takes: yellow for stone walls, blue for water, red for fire', { timeout: TIMEOUT_MS }, () => {
        const d = disc();
        const loads = readLoads(d.read('dataDir/parms/pelMgr.bin'));
        let checked = 0;
        for (const area of AREAS) {
            const ways = waysIn(d, area);
            for (const g of ways.things) {
                const note = PART_NOTES.find(p => p.id === holds(g.thing, loads));
                if (!note) continue;
                const at = spotOf(g);
                const dry = !ways.isWet(at) && ways.canCarry(at, true);
                const told = { id: note.id, onlyBlueLift: note.carriers === 'blue', yellow: wants(note, 'yellow'), red: wants(note, 'red') };
                /* in water, or with no way home but through it */
                expect({ ...told, onlyBlueLift: !dry }).toEqual(told);
                if (!ways.canCarry(at, dry, ways.stone)) expect({ ...told, yellow: true }).toEqual(told);
                if (!ways.canCarry(at, dry, ways.fire)) expect({ ...told, red: true }).toEqual(told);
                checked++;
            }
        }
        expect(checked).toBe(PART_NOTES.length);
    });

    it('PIKMIN-35: a bridge that begins across the water asks for blue ones', { timeout: TIMEOUT_MS }, () => {
        const d = disc();
        /* the bridge, by its part: it faces from where it begins to the ship's side */
        for (const [part, stage] of [['un10', 3], ['ust2', 3], ['uf07', 1]] as const) {
            const area = AREAS.find(a => a.stage === stage);
            const note = PART_NOTES.find(p => p.id === part);
            if (!area || !note) throw new Error(part);
            const { things } = waysIn(d, area);
            const ship = things.find(g => g.thing.kind === 'item' && g.thing.item === 'ufo');
            const towards = things.filter(g => isBridge(g.thing) && ship).filter(g => {
                const turn = ((g.facingDeg ?? 0) * Math.PI) / 180;
                return (ship ? ship.at[0] - g.at[0] : 0) * Math.sin(turn) + (ship ? ship.at[2] - g.at[2] : 0) * Math.cos(turn) > 0;
            });
            expect(towards.length, part).toBeGreaterThan(0);
            expect(wants(note, 'blue'), part).toBe(true);
        }
    });

    it('PIKMIN-35: by the Chronos Reactor stand the two flowers its line tells of, the blue one on the dry bank below', { timeout: TIMEOUT_MS }, () => {
        const area = AREAS.find(a => a.id === 'distant-spring');
        if (!area) throw new Error('no such area');
        const { things, isWet } = waysIn(disc(), area);
        const part = things.find(g => g.thing.kind === 'pellet' && g.thing.pellet === 'uf04');
        if (!part) throw new Error('no such part');
        const flowers = things.filter(g => g.thing.kind === 'boss' && g.thing.boss === CANDYPOP && away(spotOf(g), spotOf(part)) < 700).sort((a, b) => away(spotOf(a), spotOf(part)) - away(spotOf(b), spotOf(part)));
        expect(flowers.map(g => (g.thing.kind === 'boss' ? COLOURS[g.thing.colour] : undefined))).toEqual(['blue', 'yellow']);
        const [bank] = flowers;
        if (!bank) throw new Error('no flower');
        /* dry all the way from below the rock to the flower, so that yellow ones can walk it */
        const [to, from] = [spotOf(bank), spotOf(part)];
        expect(Array.from({ length: 21 }, (_, i) => isWet([from[0] + ((to[0] - from[0]) * i) / 20, from[1] + ((to[1] - from[1]) * i) / 20]))).not.toContain(true);
        expect(bank.at[1]).toBeLessThan(part.at[1]);
        const told = PART_NOTES.find(p => p.id === 'uf04');
        expect(told?.how).toContain('golden flower');
        expect(told?.home).toContain('a blue flower there turns them blue again');
    });

    it('PIKMIN-32: the parts said to be held by a creature are the disc’s own', { timeout: TIMEOUT_MS }, () => {
        const d = disc();
        const loads = readLoads(d.read('dataDir/parms/pelMgr.bin'));
        const held = AREAS.flatMap(a => placedIn(d, a).flatMap(p => p.things)).filter(g => g.thing.kind !== 'pellet').flatMap(g => PARTS.filter(p => p.id === holds(g.thing, loads)).map(p => p.id));
        expect([...new Set(held)].sort()).toEqual(PARTS.filter(p => p.held).map(p => p.id).sort());
        expect(SURPRISES.flatMap(s => s.holds ?? []).filter(id => !held.includes(id))).toEqual([]);
    });

    it('PIKMIN-37: every creature in Ref is told of the areas the disc places it in, and of no other', { timeout: TIMEOUT_MS }, () => {
        const d = disc();
        const creature = (...types: number[]) => (t: Placed): boolean => t.kind === 'creature' && types.includes(t.type);
        const big = (boss: number) => (t: Placed): boolean => t.kind === 'boss' && t.boss === boss;
        const kinds: Readonly<Record<string, (t: Placed) => boolean>> = {
            clamclamp: creature(10), 'flint-beetle': big(4), goolix: big(2), mamuta: creature(24), 'dwarf-bulborb': creature(3), 'spotty-bulborb': creature(4), sheargrub: creature(18, 19), 'cannon-beetle': creature(17), snagret: big(1),
            wogpole: creature(25), honeywisp: creature(5, 6), 'fiery-blowhog': creature(15), wollywog: creature(0, 33), breadbug: creature(8), shearwig: creature(20), puffstool: creature(9), 'long-legs': big(0),
            'spotty-bulbear': creature(32), 'dwarf-bulbear': creature(31), 'water-dumple': creature(30), snitchbug: creature(11), 'puffy-blowhog': creature(16), 'smoky-progg': creature(21, 22), candypop: big(5), emperor: big(3),
        };
        expect(CREATURE_PAGES.map(e => e.id).sort()).toEqual(Object.keys(kinds).sort());
        const things = AREAS.map(a => ({ name: a.name, things: placedIn(d, a).flatMap(p => p.things) }));
        for (const { id, title } of CREATURE_PAGES) {
            const page = creatureFacts()[actorLabelToSlug(title)];
            const told = AREAS.filter(a => page?.filters?.area?.includes(a.id)).map(a => a.name);
            /* its place names an area when that is its only one, and no other */
            expect([id, AREAS.map(a => a.name).filter(name => page?.where?.join(' ').includes(name))]).toEqual([id, told.length === 1 ? told : []]);
            expect([id, told]).toEqual([id, things.filter(a => a.things.some(g => kinds[id]?.(g.thing))).map(a => a.name)]);
        }
    });

    it('PIKMIN-38: his log has the page of each creature where this disc’s program keeps it', { timeout: TIMEOUT_MS }, () => {
        const file = image(discPath ?? '');
        const word = (data: Uint8Array, at: number): number => new DataView(data.buffer, data.byteOffset).getInt32(at);
        const program = new Uint8Array(file.read(word(new Uint8Array(file.read(0x420, 4)), 0), 0x320000));
        /* the list begins with the page of the first day, and each of its rows is four words */
        const from = Array.from({ length: program.length / 4 - 4 }, (_, i) => i * 4).find(at => word(program, at) === 1 && word(program, at + 4) === 0 && word(program, at + 8) === 1 && word(program, at + 12) === 0 && word(program, at + 16) === 3) ?? -1;
        /* the page's own number (ResultFlags' RESFLAG_) */
        const numbers: Record<keyof typeof PAGE, number> = { progg: 40, puffstool: 42, longLegs: 46, snagret: 48, emperor: 49, goolix: 50, mamuta: 51, breadbug: 55 };
        for (const [who, page] of Object.entries(PAGE)) expect([who, word(program, from + page * 16)]).toEqual([who, Object.entries(numbers).find(([n]) => n === who)?.[1]]);
    });
});
