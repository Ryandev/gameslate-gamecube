import { LocationMetaSchema, navGraphProblems, navLinkCellProblems, navReturnProblems, type GameState, type NavGraph } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { withMetroidModule } from '../../testing/wasm.js';
import { itemsIn, strayShare } from '../../metroid/fixtures/links.js';
import { wrongLocks, wrongWaysOff } from '../../metroid/fixtures/ways-off.js';
import { SIGNS } from '../../metroid/pictures.js';
import { BUILD_TIMEOUT_MS, DISC, discInput, openDisc } from '../fixtures/disc.js';
import { readWays } from '../fixtures/ways.js';
import type { Rooms } from '../fixtures/walk.js';
import { ERRANDS, STORY } from '../guide/story.js';
import { catalogue } from '../pack.js';
import { pickupId, pickupsIn } from '../pickups.js';
import { PICTURED } from '../pictures.js';
import { visitedSet } from '../source.js';
import { PRIME2_WORLDS } from '../worlds.js';
import { prime2Extractor } from './assets.js';
import { readRooms } from './area-map.js';
import { findMapStation } from './script.js';
import { openPrime2Pak, parseMlvl } from './world-files.js';

withMetroidModule();

const roomOf = (key: string): string => key.replace(/:tunnel$/, '');

/* what Build makes of the ways, the Map Stations and the pictures, on the player's own disc */
describe.runIf(DISC)("the player's disc", () => {
    const open = (world: (typeof PRIME2_WORLDS)[number]) => openPrime2Pak(openDisc().open(world.pak));
    let doors: Rooms | undefined;
    const oracle = () => (doors ??= readWays(open));

    /* a world whose floors no door joins has none to compare */
    let doorsCompared = 0;
    it.each(PRIME2_WORLDS)(
        'ECHOES-24: $name: the Map goes by the same doors as the walk the story is checked with, and back',
        world => {
            const out = prime2Extractor().buildAsset(`map.${world.id}`, [discInput()]);
            const graphs: Record<string, NavGraph> = Object.fromEntries(out.flatMap(o => (o.kind === 'nav' ? [[o.id, o.graph]] : [])));
            expect([navGraphProblems(graphs), navReturnProblems(graphs)]).toEqual([[], []]);
            /* and sets out from its own room's ground */
            expect(strayShare(Object.values(graphs))).toBeLessThan(10);
            /* each way waits for its room as a pin does, by a cell its floor knows */
            const layers = out.flatMap(o => (o.kind === 'location' ? (LocationMetaSchema.parse(o.location).map?.layers ?? []) : []));
            expect(layers.length).toBeGreaterThan(0);
            expect(navLinkCellProblems('metroid-prime-2', graphs, layers)).toEqual([]);
            /* a mark that opens a floor is that way's only sign */
            expect(wrongWaysOff(graphs, layers).wrong).toEqual([]);
            /* and asks for what that way asks for, from this side */
            const allSeen: GameState = { phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: world.id, position: null, objectives: {}, flags: {}, inventory: [], flagSets: { [visitedSet(world.id)]: Array.from({ length: 32 }, () => 0xff) } };
            const locks = wrongLocks(graphs, layers, allSeen);
            expect(locks.wrong).toEqual([]);
            doorsCompared += locks.compared;
            /* each area's room, by the cell its links wait for */
            const roomAt = new Map(Object.entries(graphs).flatMap(([id, g]) => g.links.map(l => [`${id}:${l.from}`, l.cell?.split('_').at(-1) ?? ''] as const)));
            const ways = Object.entries(graphs).flatMap(([id, g]) =>
                g.links.map(l => `${roomAt.get(`${id}:${l.from}`) ?? '?'} > ${roomAt.get(`${l.toLayer ?? id}:${l.to}`) ?? '?'} ${itemsIn(l.requires).join()}`),
            );
            const expected = [...oracle()].flatMap(([key, room]) => {
                const [from, index] = roomOf(key).split(':');
                return from === world.id ? room.ways.filter(w => w.to.startsWith(`${world.id}:`)).map(w => `${index ?? ''} > ${roomOf(w.to).split(':')[1] ?? ''} ${[...w.needs].sort().join()}`) : [];
            });
            expect(ways.length).toBeGreaterThan(world.rooms);
            expect([...new Set(ways)].sort()).toEqual([...new Set(expected)].sort());
        },
        BUILD_TIMEOUT_MS,
    );

    it('ECHOES-24: the doors between floors were there to compare', () => {
        expect(doorsCompared).toBeGreaterThan(20);
    });

    it('ECHOES-09, ECHOES-24: each place lists what every door into it asks for', () => {
        const ways = [...oracle().values()].flatMap(r => r.ways);
        const missing = [...STORY, ...ERRANDS].flatMap(p => {
            const into = ways.filter(w => roomOf(w.to) === `${p.world}:${p.room}`);
            expect(into.length, p.id).toBeGreaterThan(0);
            return (into[0]?.needs ?? []).filter(i => into.every(w => w.needs.includes(i)) && !p.needs?.includes(i)).map(i => `${p.id}: ${i}`);
        });
        expect(missing).toEqual([]);
    }, BUILD_TIMEOUT_MS);

    it('ECHOES-26: each item’s page names the room its pickup is in, or one next to it', () => {
        const wrong = PRIME2_WORLDS.flatMap(world =>
            pickupsIn(world.id).flatMap(p => {
                const page = (catalogue.itemGuide ?? []).find(e => e.locationId === world.id && e.pinId === pickupId(p));
                if (!page) return [];
                const here = oracle().get(`${world.id}:${p.room}`);
                /* what a keeper gives is said to be theirs, in the world they keep */
                const near = [...(page.where?.includes('gives it') ? [world.name] : []), here?.name, ...(here?.ways.map(w => oracle().get(w.to)?.name) ?? [])];
                return near.some(name => name !== undefined && page.where?.includes(name)) ? [] : [`${page.id}: ${page.where ?? ''} (${near.join(', ')})`];
            }),
        );
        expect(wrong).toEqual([]);
    }, BUILD_TIMEOUT_MS);

    it('ECHOES-25: the rooms said to have a Map Station are those whose script gives the map', () => {
        for (const world of PRIME2_WORLDS) {
            const pak = open(world);
            const { rooms } = parseMlvl(pak.read('MLVL', world.mlvl));
            const drawn = readRooms(pak, world).map(r => r.index);
            expect(drawn.filter(i => findMapStation(pak.open('MREA', rooms[i]?.areaId ?? 0))), world.id).toEqual([...world.mapStations]);
        }
    }, BUILD_TIMEOUT_MS);

    it('ECHOES-23: every picture the pack asks for is made, and none is empty', () => {
        const made = prime2Extractor().buildAsset('pictures', [discInput()]).flatMap(o => (o.kind === 'image' ? [o] : []));
        expect(made.map(o => o.id).sort()).toEqual([...PICTURED, ...Object.keys(SIGNS)].sort());
        for (const { id, pixels } of made) expect(pixels.filter((n, i) => i % 4 === 3 && n > 0).length, id).toBeGreaterThan(500);
        /* some things share a model, as the keys do: most don't */
        expect(new Set(made.map(o => o.pixels.join())).size).toBeGreaterThan(made.length * 0.6);
    }, BUILD_TIMEOUT_MS);
});
