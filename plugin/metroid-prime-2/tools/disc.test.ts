import { levelProblems, LocationMetaSchema } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { BUILD_TIMEOUT_MS, DISC, openDisc } from '../fixtures/disc.js';
import { HINT_TURNS } from '../fixtures/hint-turns.js';
import { Play } from '../fixtures/play.js';
import { doorsIn, roomsIn, walkBy } from '../fixtures/walk.js';
import { readWays } from '../fixtures/ways.js';
import { ERRANDS, STORY, type StoryPlace } from '../guide/story.js';
import { roomCell } from '../../metroid/cells.js';
import { boxOf, pointsOf, VIEW_H, VIEW_W } from '../../metroid/draw.js';
import { withMetroidModule } from '../../testing/wasm.js';
import { pickupsIn, PRIME2_PICKUPS, PRIME2_SPARE_KEYS } from '../pickups.js';
import { PRIME2_US_BUILD } from '../source.js';
import { findPrime2World, PRIME2_WORLDS, type Prime2World } from '../worlds.js';
import { buildWorldMap, readRooms } from './area-map.js';
import { withoutLayer } from '../../metroid/area-bits.js';
import { Cursor } from '../../metroid/cursor.js';
import { PRIME2_UPGRADES } from '../items.js';
import { readGates, readObjects, readPickups, readTeleporters } from './script.js';
import { firstString, openPrime2Pak, parseMlvl, parseSavedRelays } from './world-files.js';

withMetroidModule();

/*
 * The map code on the player's own disc image. It asserts shapes and the game's own names for its
 * worlds, never the disc's numbers.
 */
/* how far past its room's drawing a door or a station may stand, in the game's units */
const EDGE = 5;
/* the Aerie's elevator stands at the foot of its shaft, under the room's drawing */
const LIFT_EDGE = 20;
const LAYER_SHIFT = 26;

/** A name up to its closing 0. */
function readName(c: Cursor): string {
    const end = c.bytes.indexOf(0, c.at);
    const name = c.bytes.toString('latin1', c.at, end);
    c.at = end + 1;
    return name;
}

/** The game's list of hints (HINT) in its order: each one's name, and the place it sends Samus: a world and a room's file. */
function readHintTargets(c: Cursor) {
    c.skip(4);
    const version = c.u32();
    return c.list(c.u32(), () => {
        const name = readName(c);
        /* its two times and its text, and in later versions one more number */
        c.skip(version > 0 ? 16 : 12);
        const [to] = c.list(c.u32(), () => {
            const place = { world: c.u32(), area: c.u32() };
            c.skip(8);
            return place;
        });
        return { name, to };
    });
}

/** Which objects of a room raise or drop a hint, by the hints' names. */
function readHintTurns(room: Parameters<typeof readObjects>[0], names: readonly string[]) {
    const kinds = ['TRGR', 'TRGO', 'SPFN', 'SRLY', 'MRLY', 'TIMR', 'SQTR', 'PCKP', 'DTRG', 'POIN', 'CNTR', 'CRLY', 'DGHD'];
    const all = readObjects(room, kinds);
    return all
        .filter(o => o.kind === 'SPFN')
        .flatMap(fn => {
            const hint = [...fn.properties.values()].map(v => names.indexOf(v.toString('latin1').split('\0')[0] ?? '')).find(i => i >= 0);
            if (hint === undefined) return [];
            const told = new Set(all.flatMap(o => o.links.filter(l => withoutLayer(l.target) === withoutLayer(fn.id)).map(l => l.message)));
            return [...(told.has('INCR') ? [{ hint, turn: 'raise', by: fn.id }] : []), ...(told.has('DECR') ? [{ hint, turn: 'drop', by: fn.id }] : [])];
        });
}

describe.runIf(DISC)("the player's disc", () => {
    const open = (world: Prime2World) => openPrime2Pak(openDisc().open(world.pak));

    it('is the build the pack reads', () => expect(openDisc().buildId).toBe(PRIME2_US_BUILD));

    it.each(PRIME2_WORLDS)('$name: named as the game does, in both halves', world => {
        const pak = open(world);
        expect(pak.ids('MLVL')).toEqual([world.mlvl]);
        const { nameId, darkNameId } = parseMlvl(pak.read('MLVL', world.mlvl));
        expect([nameId, darkNameId].map(id => firstString(pak.read('STRG', id)))).toEqual([world.name, world.darkName]);
    });

    it.each(PRIME2_WORLDS)(
        'ECHOES-01: $name: its rooms make maps the core takes',
        world => {
            const rooms = readRooms(open(world), world);
            const { location, levels } = buildWorldMap(world, rooms);
            LocationMetaSchema.parse(location);
            expect(levelProblems({ [world.id]: location })).toEqual([]);
            const drawn: string[] = [];
            const pins: string[] = [];
            for (const { layer } of levels) {
                drawn.push(...layer.rooms.map(i => roomCell(world.id, i)));
                const [a, , c, , e, f] = layer.affine;
                for (const pin of layer.landmarks) {
                    const [px, py] = [a * pin.world[0] + c, e * pin.world[2] + f];
                    expect(px > 0 && px < VIEW_W && py > 0 && py < VIEW_H, `${pin.id} at ${px}, ${py}`).toBe(true);
                }
                pins.push(...layer.landmarks.map(p => p.id));
            }
            expect(drawn.sort()).toEqual(rooms.map(r => roomCell(world.id, r.index)).sort());
            expect(pins.filter(id => id.startsWith('pickup-'))).toHaveLength(pickupsIn(world.id).length);
            /* each door and station stands in its own room's box, or at its edge */
            for (const room of rooms) {
                const { min, max } = boxOf(pointsOf([room]));
                for (const { kind, at } of room.objects) {
                    const edge = kind === 'lift' ? LIFT_EDGE : EDGE;
                    for (const axis of [0, 1, 2] as const) expect(at[axis] > min[axis] - edge && at[axis] < max[axis] + edge, `${room.name}: ${kind}`).toBe(true);
                }
            }
        },
        BUILD_TIMEOUT_MS,
    );

    it('ECHOES-01: lays Dark Aether over the same ground: most portals lead to one at their own spot', () => {
        const portals = PRIME2_WORLDS.flatMap(world => readRooms(open(world), world).flatMap(r => r.objects.flatMap(o => (o.kind === 'portal' ? [{ world, dark: r.dark, at: o.at }] : []))));
        const paired = portals.filter(p => portals.some(o => o.world === p.world && o.dark !== p.dark && Math.hypot(o.at[0] - p.at[0], o.at[2] - p.at[2]) < EDGE));
        /* the rest come out some way off, or go one way */
        expect(paired.length / portals.length).toBeGreaterThan(0.6);
    }, BUILD_TIMEOUT_MS);

    it('ECHOES-05: has every pickup the table names and no other, each taken out by a relay the save keeps', () => {
        for (const world of PRIME2_WORLDS) {
            const pak = open(world);
            const file = parseMlvl(pak.read('MLVL', world.mlvl));
            const saved = new Set(parseSavedRelays(pak.read('SAVW', file.saveId)));
            const spare = (room: number, id: number) => PRIME2_SPARE_KEYS.some(s => s.world === world.id && s.room === room && s.layer === id >>> LAYER_SHIFT);
            const onDisc = file.rooms.flatMap(({ areaId }, room) =>
                readPickups(pak.open('MREA', areaId))
                    .filter(p => p.capacity > 0 && !spare(room, p.id))
                    .map(p => ({ room, object: p.id, item: p.item, relays: p.relays })),
            );
            expect(onDisc, world.id).toEqual(PRIME2_PICKUPS[world.id].map(({ relay, ...p }) => ({ ...p, relays: [relay] })));
            expect(onDisc.flatMap(p => p.relays).filter(r => !saved.has(r)), world.id).toEqual([]);
        }
    }, BUILD_TIMEOUT_MS);

    it('sends each elevator to the world the table says', () => {
        for (const world of PRIME2_WORLDS) {
            const pak = open(world);
            const { rooms } = parseMlvl(pak.read('MLVL', world.mlvl));
            const withLift = readRooms(pak, world).filter(r => r.objects.some(o => o.kind === 'lift'));
            const onDisc = withLift.map(({ index }) => [`${index}`, [...new Set(readTeleporters(pak.open('MREA', rooms[index]?.areaId ?? 0)).map(t => findPrime2World(t.world)?.id))]]);
            expect(Object.fromEntries(onDisc), world.id).toEqual(Object.fromEntries(Object.entries(world.lifts).map(([i, to]) => [i, [to]])));
        }
    }, BUILD_TIMEOUT_MS);

    it('ECHOES-15: sends her for each hint to the room the story names, and raises and drops each where the table says', () => {
        /* the list is no world's own: it is in the archive of what every world needs */
        const pak = openPrime2Pak(openDisc().open('NoARAM.pak'));
        const [listId] = pak.ids('HINT');
        const hints = readHintTargets(new Cursor(pak.read('HINT', listId ?? 0)));
        const names = hints.map(h => h.name);
        const turns: string[] = [];
        for (const world of PRIME2_WORLDS) {
            const worldPak = open(world);
            const { rooms } = parseMlvl(worldPak.read('MLVL', world.mlvl));
            hints.forEach(({ to }, no) => {
                const place = STORY.find(p => p.hint === no);
                if (place && to?.world === world.mlvl) expect([place.world, rooms[place.room]?.areaId], `hint ${no}`).toEqual([world.id, to.area]);
            });
            rooms.forEach(({ areaId }, room) => turns.push(...readHintTurns(worldPak.open('MREA', areaId), names).map(t => `${t.hint} ${t.turn} ${world.id} ${room} ${t.by}`)));
        }
        expect(turns.sort()).toEqual(HINT_TURNS.map(t => `${t.hint} ${t.turn} ${t.world} ${t.room} ${t.by}`).sort());
    }, BUILD_TIMEOUT_MS);

    it('ECHOES-13: has a translator for every gate, all four somewhere', () => {
        const items = PRIME2_WORLDS.flatMap(world => {
            const pak = open(world);
            const { rooms } = parseMlvl(pak.read('MLVL', world.mlvl));
            const gated = readRooms(pak, world).map(r => ({ room: r.index, gates: r.objects.filter(o => o.kind === 'door' && ['violet', 'amber', 'emerald', 'cobalt'].includes(o.opens)).length }));
            return gated.filter(g => g.gates > 0).flatMap(({ room, gates }) => {
                const found = readGates(pak.open('MREA', rooms[room]?.areaId ?? 0));
                expect(found, `${world.id} ${room}`).toHaveLength(gates);
                return found.map(g => PRIME2_UPGRADES.find(i => i.no === g.item)?.name);
            });
        });
        expect([...new Set(items)].sort()).toEqual(['Amber Translator', 'Cobalt Translator', 'Emerald Translator', 'Violet Translator']);
    }, BUILD_TIMEOUT_MS);

    it.each(PRIME2_WORLDS)('$name: has each cutscene room the table leaves out, and names every place of the story as the disc does', world => {
        const rooms = readRooms(open(world), world);
        const drawn = new Set(rooms.map(r => r.index));
        expect(Array.from({ length: world.rooms }, (_, i) => i).filter(i => !drawn.has(i))).toEqual(world.scenes);
        for (const p of [...STORY, ...ERRANDS].filter(p => p.world === world.id)) expect(rooms.find(r => r.index === p.room)?.name, p.id).toBe(p.name);
    }, BUILD_TIMEOUT_MS);

    it('ECHOES-17: every place can be walked to from the one before, by the rooms and doors its text names, with what she holds then', () => {
        const rooms = readWays(open);
        const play = new Play();
        const wrong: string[] = [];
        let from = 'temple-grounds:0';
        const go = (p: Pick<StoryPlace, 'id' | 'world' | 'room' | 'name' | 'text'>) => {
            const to = `${p.world}:${p.room}`;
            const held = new Set([...play.held].flatMap(no => PRIME2_UPGRADES.find(i => i.no === no)?.id ?? []));
            /* the room she is in and the one she is sent to are on any way there */
            const by = roomsIn(p.text, rooms).filter(name => name !== p.name && name !== rooms.get(from)?.name);
            const walk = walkBy(rooms, { from, to, by, held });
            const unmet = doorsIn(p.text).filter(item => !walk?.needs.has(item));
            if (!walk) wrong.push(`${p.id}: no way by ${by.join(', ') || 'any room'}`);
            else if (unmet.length > 0) wrong.push(`${p.id}: no door for ${unmet.join(', ')}`);
            from = to;
        };
        for (const p of STORY) {
            for (const e of p.errands ?? []) {
                go(e);
                play.fetch(e);
            }
            go(p);
            play.reach(p);
        }
        expect(wrong).toEqual([]);
    }, BUILD_TIMEOUT_MS);

    it('ECHOES-17: a place called the dark side of a room lies over that room', () => {
        for (const p of STORY) {
            const light = / the dark side of the (.+?)\./.exec(p.text)?.[1];
            const world = PRIME2_WORLDS.find(w => w.id === p.world);
            if (light === undefined || !world) continue;
            const rooms = readRooms(open(world), world);
            const [here, there] = [rooms.find(r => r.index === p.room), rooms.find(r => r.name === light && !r.dark)].map(r => r && boxOf(pointsOf([r])));
            for (const axis of [0, 2] as const) expect(here && there && Math.min(here.max[axis], there.max[axis]) > Math.max(here.min[axis], there.min[axis]), `${p.id}: ${light}`).toBe(true);
        }
    }, BUILD_TIMEOUT_MS);

    it('ECHOES-17: the last save before the last fight is where the elevator sets her down', () => {
        const [, temple] = PRIME2_WORLDS;
        if (!temple) throw new Error('no Great Temple');
        expect(STORY.at(-1)?.text).toContain('Save where the elevator sets you down, two rooms before it');
        const saves = readRooms(open(temple), temple).filter(r => r.dark && r.objects.some(o => o.kind === 'save'));
        const landing = readWays(open).get('temple-grounds:42')?.ways.filter(w => w.to.startsWith(temple.id));
        expect(landing?.map(w => w.to)).toEqual(saves.map(r => `${temple.id}:${r.index}`));
        const [here] = landing ?? [];
        const walk = here && walkBy(readWays(open), { from: here.to, to: `${temple.id}:${STORY.at(-1)?.room}`, by: [], held: new Set() });
        expect(walk?.rooms).toHaveLength(2);
    }, BUILD_TIMEOUT_MS);
});
