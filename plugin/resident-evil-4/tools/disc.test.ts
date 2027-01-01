import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { actorLabelToSlug, isValidAssetOutput, meshProblem, type AssetOutput, type Condition, type InputFile, type MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { withRoomModule } from '../../testing/wasm.js';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { isDark } from '../../gamecube/rim.js';
import { DARK, pictureId } from '../guide/enemies.js';
import { STORY } from '../guide/story.js';
import { catalogue } from '../pack.js';
import { enteredFlag, RE4_US_BUILD, roomId, ROOMS, SEVERAL_MAPS, WITHOUT_MAP } from '../rooms.js';
import { BOSSES, bossPin, FIRST_OF_A_KIND } from '../bosses.js';
import { foeOf, FOES } from '../foes.js';
import { openRe4Discs, re4Extractor } from './assets.js';
import { buildEnemyPictures } from './enemy-pictures.js';
import { buildItemPictures } from './item-pictures.js';
import { readPeople } from './people.js';
import { layersOf } from './layers.js';
import { readRoom } from './room.js';

/*
 * The map code on the player's own two disc images (RE4_DISC1, RE4_DISC2): skipped unless both are
 * set. It asserts shapes, never the discs' numbers.
 */
const FILES = [findLocalEnv('RE4_DISC1'), findLocalEnv('RE4_DISC2')].filter(f => f !== undefined);
/* a room takes seconds; the room is for a loaded machine, and all of them come in one test */
const PICTURES_TIMEOUT_MS = 5 * 60_000;
/* how much of its picture an enemy takes: across and up, and in all. The thinnest is the growth, all arms */
const FILLS_ACROSS = 0.7;
const FILLS = 0.12;
const ALL_ROOMS_TIMEOUT_MS = 30 * 60_000;

/* the lists of the story; the two after them are the side games' */
const STORY_LISTS = 8;
/* from here on a number is a door, a crate or a trap */
const FIRST_THING = 0x40;
const MERCHANT_TYPE = 6;
const isPerson = (kind: number): boolean => kind >= 0x10 && kind <= 0x20;
/* who is about and no enemy to fight, by the game's number and, where only some are, their types */
const LEFT_OUT: readonly (readonly [kind: number, types?: readonly number[]])[] = [
    /* boats and lifts, a truck and carts, the helicopter */
    [0x0e], [0x0f], [0x3b], [0x3d],
    /* the merchant, the dog, crows, snakes, a cow, fish, hens, bats and traps */
    [0x18], [0x21], [0x23], [0x24], [0x26], [0x27], [0x28], [0x29], [0x2a],
    /* parts of one who is named by another: a tail, the legs left standing, tentacles, a body it rides */
    [0x2c, [1]], [0x31, [1]], [0x35, [2]], [0x38, [0, 1, 2, 4]],
    /* machines that hide until he is beside them */
    [0x3a, [2]],
];

const inputs: InputFile[] = FILES.map((file, i) => ({
    name: `disc${i + 1}.gcm`,
    size: fs.statSync(file).size,
    read: (offset, length) => {
        const out = new Uint8Array(length);
        const fd = fs.openSync(file, 'r');
        fs.readSync(fd, out, 0, length, offset);
        fs.closeSync(fd);
        return out;
    },
}));

function problemsOf(id: string, outputs: readonly AssetOutput[]): string[] {
    const meshes = outputs.filter(o => o.kind === 'mesh');
    const place = outputs.find(o => o.kind === 'location');
    const layers = place?.kind === 'location' ? (place.location.map?.layers ?? []) : [];
    const pins = layers[0]?.landmarks ?? [];
    return [
        ...outputs.filter(o => !isValidAssetOutput(o)).map(o => `${id}: the ${o.kind} isn't one the core takes`),
        ...(layers.length > 0 && layers.every(l => meshes.some(m => m.id === l.id && meshProblem(m.data) === null)) ? [] : [`${id}: a map without a mesh the core draws`]),
        ...(new Set(layers.map(l => l.name)).size === layers.length ? [] : [`${id}: two maps share a name`]),
        ...(pins.some(p => p.kind !== 'calibration') ? [] : [`${id}: no pins`]),
        ...(new Set(pins.map(p => p.id)).size === pins.length ? [] : [`${id}: two pins share an id`]),
    ];
}

withRoomModule();

describe.skipIf(inputs.length < 2)('the player’s own discs', () => {
    it('REFOUR-01: are both the US version, and hold every room between them', () => {
        expect(openRe4Discs(inputs)).toHaveLength(2);
        const { assets, notes } = re4Extractor().listAssets(inputs, 'folder');
        expect(assets).toHaveLength(ROOMS.length - WITHOUT_MAP.size + 2);
        expect(notes).toEqual([]);
        expect(RE4_US_BUILD).toBe('G4BE08.00');
    });

    it(
        'REFOUR-04: make a map of every room, each with its mesh and pins',
        () => {
            const extractor = re4Extractor();
            const rooms = ROOMS.filter(r => !WITHOUT_MAP.has(r.no)).map(r => roomId(r.no));
            const drawings = { all: 0, withHeights: 0 };
            const names: string[] = [];
            const problems = rooms.flatMap(id => {
                const outputs = extractor.buildAsset(`map.${id}`, inputs);
                const plans = outputs.filter(o => o.kind === 'floorplan');
                drawings.all += plans.length;
                drawings.withHeights += plans.filter(p => p.drawing.heights !== undefined).length;
                const layers = outputs.flatMap(o => (o.kind === 'location' ? (o.location.map?.layers ?? []) : []));
                if (layers.length > 1) names.push(...layers.map(l => l.name));
                return problemsOf(id, outputs);
            });
            expect(problems).toEqual([]);
            /* every outline is shaded by height, and a floor says where it is, seldom by a number */
            expect(drawings.withHeights).toBe(drawings.all);
            expect(names.filter(n => /\d/.test(n)).length / names.length).toBeLessThan(0.1);
        },
        ALL_ROOMS_TIMEOUT_MS,
    );

    it('REFOUR-27, REFOUR-37: hold a picture of every enemy, the same on either disc, and the dark ones’ marks another', () => {
        const [first, second] = openRe4Discs(inputs).map(buildEnemyPictures);
        expect(first?.map(o => (o.kind === 'image' ? [o.id, o.purpose] : []))).toEqual(FOES.flatMap(f => [[actorLabelToSlug(f.name), 'actor'], ...(DARK.includes(f.name) ? [[pictureId(f.name), 'actor']] : [])]));
        /* as the game draws them, those with a rim on the Map are the dark ones */
        const marks = DARK.map(actorLabelToSlug);
        const drawn = first?.flatMap(o => (o.kind === 'image' && !marks.includes(o.id) ? [o] : [])) ?? [];
        expect(drawn.filter(isDark).map(o => o.id).sort()).toEqual(DARK.map(pictureId).sort());
        expect(first?.every(isValidAssetOutput)).toBe(true);
        const pixels = (outputs?: readonly AssetOutput[]) => outputs?.map(o => (o.kind === 'image' ? createHash('sha1').update(o.pixels).digest('hex') : o.kind));
        expect(new Set(pixels(first)).size).toBe(FOES.length + DARK.length);
        expect(pixels(second)).toEqual(pixels(first));
        /* none a speck or a thin line: it takes most of the frame both ways, and enough of what is in it */
        const small = (first ?? []).flatMap(o => {
            if (o.kind !== 'image') return [];
            const solid = Array.from({ length: o.width * o.height }, (_, i) => i).filter(i => (o.pixels[i * 4 + 3] ?? 0) > 0);
            const [xs, ys] = [new Set(solid.map(i => i % o.width)), new Set(solid.map(i => Math.floor(i / o.width)))];
            return xs.size < o.width * FILLS_ACROSS || ys.size < o.height * FILLS_ACROSS || solid.length < o.width * o.height * FILLS ? [o.id] : [];
        });
        expect(small).toEqual([]);
    }, PICTURES_TIMEOUT_MS);

    it('REFOUR-26, REFOUR-28: name everybody in the story’s lists of who is about, or leave them out on purpose', () => {
        const lists = openRe4Discs(inputs).map(d => Array.from({ length: STORY_LISTS }, (_, i) => readPeople(d.read(`etc/emleon0${i}.esl`))));
        expect(lists[1]).toEqual(lists[0]);
        const named = new Set(ROOMS.map(r => r.no));
        const everybody = (lists[0] ?? []).flat().filter(p => named.has(p.room));
        const unnamed = everybody.filter(p => p.kind < FIRST_THING && foeOf(p) === undefined && !LEFT_OUT.some(([kind, types]) => kind === p.kind && (types === undefined || types.includes(p.type))));
        const withoutFoe = unnamed.filter(p => !(isPerson(p.kind) && p.type === MERCHANT_TYPE));
        expect([...new Set(withoutFoe.map(p => `${p.kind.toString(16)} type ${p.type}`))]).toEqual([]);
        expect(everybody.length).toBeGreaterThan(500);
        /* every one of the big fights is that enemy, in that room */
        const wrong = [...BOSSES, ...FIRST_OF_A_KIND].flatMap(b => b.entries.filter(no => {
            const who = lists[0]?.[b.list]?.find(p => p.entry === no);
            return who?.room !== b.room || foeOf(who) !== b.foe;
        }).map(no => `${b.id} ${no}`));
        expect(wrong).toEqual([]);
    });

    it('REFOUR-23: hold a picture of everything the pack has a slot for, the same on either disc', () => {
        const [first, second] = openRe4Discs(inputs).map(buildItemPictures);
        const named = [...catalogue.items, ...catalogue.counters].flatMap(x => x.icon ?? []);
        expect(first?.flatMap(o => (o.kind === 'image' ? [o.id] : [])).sort()).toEqual([...new Set(named)].sort());
        expect(first?.every(isValidAssetOutput)).toBe(true);
        const pixels = (outputs?: readonly AssetOutput[]) => outputs?.map(o => (o.kind === 'image' ? [o.id, createHash('sha1').update(o.pixels).digest('hex')] : o.kind));
        expect(pixels(second)).toEqual(pixels(first));
    }, PICTURES_TIMEOUT_MS);

    it(
        'REFOUR-21, REFOUR-22, REFOUR-28: have every pin the guide names, in the room it names, and call it what the guide does',
        () => {
            const extractor = re4Extractor();
            const pins = new Map<string, readonly MapLandmark[]>();
            const pinOf = (room: string, id: string): MapLandmark | undefined => {
                const known = pins.get(room) ?? extractor.buildAsset(`map.${room}`, inputs).flatMap(o => (o.kind === 'location' ? (o.location.map?.layers ?? []).flatMap(l => l.landmarks) : []));
                pins.set(room, known);
                return known.find(p => p.id === id);
            };
            const steps = STORY.flatMap(c => c.steps.flatMap(s => (s.pin ? [{ room: roomId(s.room), id: s.pin }] : [])));
            const quests = catalogue.missions.flatMap(m => (m.pins ?? []).map(p => ({ room: p.locationId ?? '', id: p.pinId })));
            const entries = catalogue.collectibles.flatMap(set => set.entries ?? []);
            const found = entries.map(e => ({ room: e.locationId ?? '', id: e.pinId ?? '' }));
            const fights = BOSSES.map(b => ({ room: roomId(b.room), id: bossPin(b.id) }));
            expect([...steps, ...quests, ...found, ...fights].filter(p => !pinOf(p.room, p.id)).map(p => `${p.room} ${p.id}`)).toEqual([]);
            /* a step that ends by going on is marked at the door that leads there */
            const opened = (c: Condition): string[] => ('any' in c ? c.any.flatMap(opened) : 'all' in c ? c.all.flatMap(opened) : 'flag' in c ? [c.flag] : []);
            const astray = STORY.flatMap(c => c.steps).filter(s => {
                const door = s.pin?.startsWith('way_') ? pinOf(roomId(s.room), s.pin) : undefined;
                return door && !opened(s.mark).some(flag => flag === enteredFlag(parseInt(door.opensPlace?.slice(1) ?? '', 16)));
            });
            expect(astray.map(s => s.id)).toEqual([]);
            /* a treasure is the one lying there, and ticks by the mark its pin does */
            const treasures = entries.filter(e => e.id.startsWith('treasure-'));
            const wrong = treasures.filter(e => {
                const pin = pinOf(e.locationId ?? '', e.pinId ?? '');
                return pin?.label !== e.name || JSON.stringify(pin.collectedBy) !== JSON.stringify(e.collectedBy);
            });
            expect(wrong.map(e => `${e.id} ${e.name}: ${pinOf(e.locationId ?? '', e.pinId ?? '')?.label}`)).toEqual([]);
        },
        ALL_ROOMS_TIMEOUT_MS,
    );

    it(
        'REFOUR-18, REFOUR-19: need several maps in just the rooms the reader knows of',
        () => {
            const discs = openRe4Discs(inputs);
            const several = ROOMS.filter(r => !WITHOUT_MAP.has(r.no) && layersOf(readRoom(discs, r, []).walked).length > 1);
            expect(several.map(r => roomId(r.no))).toEqual([...SEVERAL_MAPS].map(roomId));
        },
        ALL_ROOMS_TIMEOUT_MS,
    );
});
