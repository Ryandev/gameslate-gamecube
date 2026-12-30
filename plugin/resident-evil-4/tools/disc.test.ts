import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { isValidAssetOutput, meshProblem, type AssetOutput, type Condition, type InputFile, type MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { withRoomModule } from '../../testing/wasm.js';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { STORY } from '../guide/story.js';
import { catalogue } from '../pack.js';
import { enteredFlag, RE4_US_BUILD, roomId, ROOMS, SEVERAL_MAPS, WITHOUT_MAP } from '../rooms.js';
import { openRe4Discs, re4Extractor } from './assets.js';
import { buildItemPictures } from './item-pictures.js';
import { layersOf } from './layers.js';
import { readRoom } from './room.js';

/*
 * The map code on the player's own two disc images (RE4_DISC1, RE4_DISC2): skipped unless both are
 * set. It asserts shapes, never the discs' numbers.
 */
const FILES = [findLocalEnv('RE4_DISC1'), findLocalEnv('RE4_DISC2')].filter(f => f !== undefined);
/* a room takes seconds; the room is for a loaded machine, and all of them come in one test */
const PICTURES_TIMEOUT_MS = 5 * 60_000;
const ALL_ROOMS_TIMEOUT_MS = 30 * 60_000;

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
        expect(assets).toHaveLength(ROOMS.length - WITHOUT_MAP.size + 1);
        expect(notes).toEqual([]);
        expect(RE4_US_BUILD).toBe('G4BE08.00');
    });

    it(
        'REFOUR-04: make a map of every room, each with its mesh and pins',
        () => {
            const extractor = re4Extractor();
            const rooms = ROOMS.filter(r => !WITHOUT_MAP.has(r.no)).map(r => roomId(r.no));
            expect(rooms.flatMap(id => problemsOf(id, extractor.buildAsset(`map.${id}`, inputs)))).toEqual([]);
        },
        ALL_ROOMS_TIMEOUT_MS,
    );

    it('REFOUR-23: hold a picture of everything the pack has a slot for, the same on either disc', () => {
        const [first, second] = openRe4Discs(inputs).map(buildItemPictures);
        const named = [...catalogue.items, ...catalogue.counters].flatMap(x => x.icon ?? []);
        expect(first?.flatMap(o => (o.kind === 'image' ? [o.id] : [])).sort()).toEqual([...new Set(named)].sort());
        expect(first?.every(isValidAssetOutput)).toBe(true);
        const pixels = (outputs?: readonly AssetOutput[]) => outputs?.map(o => (o.kind === 'image' ? [o.id, createHash('sha1').update(o.pixels).digest('hex')] : o.kind));
        expect(pixels(second)).toEqual(pixels(first));
    }, PICTURES_TIMEOUT_MS);

    it(
        'REFOUR-21, REFOUR-22: have every pin the guide names, in the room it names, and call it what the guide does',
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
            expect([...steps, ...quests, ...found].filter(p => !pinOf(p.room, p.id)).map(p => `${p.room} ${p.id}`)).toEqual([]);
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
