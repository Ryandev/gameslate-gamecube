import { LocationMetaSchema, navGraphProblems, navLinkCellProblems, navReturnProblems, type GameState, type NavGraph } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { withMetroidModule } from '../../testing/wasm.js';
import { itemsIn, strayShare } from '../../metroid/fixtures/links.js';
import { wrongLocks, wrongWaysOff } from '../../metroid/fixtures/ways-off.js';
import { SIGNS } from '../../metroid/pictures.js';
import { navsOf } from '../../metroid/ways.js';
import { BUILD_TIMEOUT_MS, DISC, discInput, openDisc } from '../fixtures/disc.js';
import { ERRANDS, STORY } from '../guide/story.js';
import { catalogue } from '../pack.js';
import { pickupId, PRIME_PICKUPS } from '../pickups.js';
import { PICTURED } from '../pictures.js';
import { visitedSet } from '../source.js';
import { PRIME_WORLDS } from '../worlds.js';
import { primeExtractor } from './assets.js';
import { DOOR_KEYS, levelsNamed, readRooms } from './area-map.js';
import { openPrimePak, parseMlvl } from './pak.js';
import { findMapStation } from './script.js';
import { readWays } from './ways.js';

withMetroidModule();

/* what Build makes of the ways, the Map Stations and the pictures, on the player's own disc */
describe.runIf(DISC)("the player's disc", () => {
    /* a world whose floors no door joins has none to compare */
    let doorsCompared = 0;
    it.each(PRIME_WORLDS)(
        'PRIME-24: $name: every way leads somewhere and back, and every floor has a way off it',
        world => {
            const out = primeExtractor().buildAsset(`map.${world.id}`, [discInput()]);
            const graphs: Record<string, NavGraph> = Object.fromEntries(out.flatMap(o => (o.kind === 'nav' ? [[o.id, o.graph]] : [])));
            expect(Object.keys(graphs)).toEqual(levelsNamed(world).map(l => l.id));
            expect([navGraphProblems(graphs), navReturnProblems(graphs)]).toEqual([[], []]);
            /* and sets out from its own room's ground */
            expect(strayShare(Object.values(graphs))).toBeLessThan(10);
            /* each way waits for its room as a pin does, by a cell its floor knows */
            const layers = out.flatMap(o => (o.kind === 'location' ? (LocationMetaSchema.parse(o.location).map?.layers ?? []) : []));
            expect(layers.length).toBeGreaterThan(0);
            expect(navLinkCellProblems('metroid-prime', graphs, layers)).toEqual([]);
            /* a mark that opens a floor is that way's only sign */
            expect(wrongWaysOff(graphs, layers).wrong).toEqual([]);
            /* and asks for what that way asks for, from this side */
            const allSeen: GameState = { phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: world.id, position: null, objectives: {}, flags: {}, inventory: [], flagSets: { [visitedSet(world.id)]: Array.from({ length: 32 }, () => 0xff) } };
            const locks = wrongLocks(graphs, layers, allSeen);
            expect(locks.wrong).toEqual([]);
            doorsCompared += locks.compared;
            const ids = Object.keys(graphs);
            if (ids.length > 1) for (const id of ids) expect(graphs[id]?.links.some(l => l.toLayer !== undefined), id).toBe(true);
        },
        BUILD_TIMEOUT_MS,
    );

    it('PRIME-24: the doors between floors were there to compare', () => {
        expect(doorsCompared).toBeGreaterThan(20);
    });

    it('PRIME-12, PRIME-24: each place lists what every door into it asks for, and every locked door on the disc bars a way', () => {
        const missing: string[] = [];
        let locked = 0;
        for (const world of PRIME_WORLDS) {
            const pak = openPrimePak(openDisc().open(world.pak));
            const rooms = readRooms(pak, world);
            const ways = readWays(pak, world, rooms);
            const floor = { id: world.id, rooms: rooms.map(r => r.index) };
            const areas = new Map(floor.rooms.map(i => [i, { floor: 0, loops: [] }]));
            const links = navsOf(world.id, [floor], ways, areas).flatMap(o => (o.kind === 'nav' ? o.graph.links : []));
            const barred = (items: readonly string[], at: number) => links.some(l => floor.rooms[l.from] === at && items.every(i => itemsIn(l.requires).includes(i)));
            for (const r of rooms) {
                for (const o of r.objects) {
                    const item = o.kind === 'door' ? DOOR_KEYS[o.opens]?.item : undefined;
                    if (item === undefined) continue;
                    locked += 1;
                    if (!barred([item], r.index)) missing.push(`${world.id} ${r.index}: a door for ${item} bars nothing`);
                }
            }
            for (const p of [...STORY, ...ERRANDS].filter(p => p.world === world.id)) {
                const into = links.filter(l => floor.rooms[l.to] === p.room).map(l => itemsIn(l.requires));
                const always = (into[0] ?? []).filter(i => into.every(way => way.includes(i)));
                for (const i of always) if (!p.needs?.includes(i)) missing.push(`${p.id}: ${i}`);
            }
        }
        expect(locked).toBeGreaterThan(100);
        expect(missing).toEqual([]);
    }, BUILD_TIMEOUT_MS);

    it('PRIME-26: each item’s page names the room its pickup is in, or one next to it', () => {
        const wrong: string[] = [];
        for (const world of PRIME_WORLDS) {
            const pak = openPrimePak(openDisc().open(world.pak));
            const rooms = readRooms(pak, world);
            const ways = readWays(pak, world, rooms);
            const nameOf = (i: number) => rooms.find(r => r.index === i)?.name;
            for (const { object, room } of PRIME_PICKUPS[world.id]) {
                const page = (catalogue.itemGuide ?? []).find(e => e.locationId === world.id && e.pinId === pickupId({ object }));
                if (!page) continue;
                const near = [room, ...(ways.get(room)?.docks.flatMap(d => d.to.map(t => t.room)) ?? [])].flatMap(i => nameOf(i) ?? []);
                if (!near.some(name => page.where?.includes(name))) wrong.push(`${page.id}: ${page.where ?? ''} (${near.join(', ')})`);
            }
        }
        expect(wrong).toEqual([]);
    }, BUILD_TIMEOUT_MS);

    it('PRIME-25: the rooms said to have a Map Station are those whose script gives the map', () => {
        for (const world of PRIME_WORLDS) {
            const pak = openPrimePak(openDisc().open(world.pak));
            const { rooms } = parseMlvl(pak.read('MLVL', world.mlvl));
            expect(rooms.flatMap((r, i) => (findMapStation(pak.open('MREA', r.areaId)) ? [i] : [])), world.id).toEqual([...world.mapStations]);
        }
    }, BUILD_TIMEOUT_MS);

    it('PRIME-23: every picture the pack asks for is made, and none is empty', () => {
        const made = primeExtractor().buildAsset('pictures', [discInput()]).flatMap(o => (o.kind === 'image' ? [o] : []));
        expect(made.map(o => o.id).sort()).toEqual([...PICTURED, ...Object.keys(SIGNS)].sort());
        for (const { id, pixels } of made) expect(pixels.filter((n, i) => i % 4 === 3 && n > 0).length, id).toBeGreaterThan(500);
        /* some things share a model, as a suit does with the next: most don't */
        expect(new Set(made.map(o => o.pixels.join())).size).toBeGreaterThan(made.length * 0.8);
    }, BUILD_TIMEOUT_MS);
});
