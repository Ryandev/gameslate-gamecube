import fs from 'node:fs';
import path from 'node:path';
import { LocationMetaSchema, type MapLayer, type Walkthrough } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findLocalEnv } from '../tools/local-env.mjs';
import { walkthrough as prime } from './metroid-prime/guide/walkthrough.js';
import { walkthrough as prime2 } from './metroid-prime-2/guide/walkthrough.js';
import { walkthrough as ttyd } from './paper-mario-ttyd/guide/walkthrough.js';
import { walkthrough as pikmin } from './pikmin/guide/walkthrough.js';
import { walkthrough as re4 } from './resident-evil-4/guide/walkthrough.js';
import { walkthrough as sunshine } from './super-mario-sunshine/guide/walkthrough.js';
import { mapInPicture, type PictureInput } from './testing/next-picture.js';
import { walkthrough as windWaker } from './wind-waker/guide/walkthrough.js';

/* a floor of two rooms at its top left, as the frigate's first deck lies: the middle has nothing */
const ROOMS = `<svg viewBox="0 0 1000 1000"><g fill="#fff">
    <path data-cell="a_0" d="M50,50L150,50L150,150L50,150Z"/>
    <path data-cell="a_1" d="M50,800L150,800L150,900L50,900ZM80,830L120,830L120,870L80,870Z"/>
</g></svg>`;
const input = (cell: string | undefined, z: number): PictureInput => ({
    map: {
        viewBox: [1000, 1000],
        hysteresisMs: 0,
        layers: [{ id: 'f', name: 'F', priority: 1, rooms: [0], headingOffsetDeg: 0, headingSign: 1, svg: 'maps/f.svg', affine: [1, 0, 0, 0, 1, 0], landmarks: [{ id: 'next', label: 'N', world: [100, 0, z], ...(cell ? { cell } : {}) }], exploredWhen: { a_0: { flag: 'x' }, a_1: { flag: 'y' }, pins_a_0: { flag: 'x' } } }],
    },
    pinId: 'next',
    outlineOf: () => ROOMS,
});

describe("the picture on Next's card", () => {
    it('PRIME-22: is empty for a floor whose middle is, and shows the room its pin is in', () => {
        expect(mapInPicture({ ...input('a_0', 100), pinId: undefined })).toEqual({ phone: 0, ipad: 0, missesPin: false, isRoomAlone: false });
        const room = mapInPicture(input('a_0', 100));
        expect(room?.missesPin).toBe(false);
        /* 100 by 100 of the 333 by 194 round the pin */
        expect(room?.phone).toBeGreaterThan(0.12);
        expect(room?.phone).toBeLessThan(0.25);
        /* a ring's hole is not drawn, and the ring is */
        const ring = mapInPicture(input('a_1', 850));
        expect(ring?.phone).toBeLessThan(room?.phone ?? 0);
        expect(ring?.phone).toBeGreaterThan(0.05);
    });

    it('PRIME-22: is the empty middle again for a pin in a cell nothing is drawn in', () => {
        expect(mapInPicture(input('pins_a_0', 100))).toEqual({ phone: 0, ipad: 0, missesPin: true, isRoomAlone: false });
    });

    it('PRIME-22: has nothing where the pin is and the drawing is not', () => {
        expect(mapInPicture(input(undefined, 500))?.phone).toBe(0);
    });
});

/* the folder of maps a player's Mabel built from their own discs, a folder a game */
const BUILT = findLocalEnv('GAMECUBE_MAPS');
const BuiltSchema = z.object({ locations: z.record(LocationMetaSchema) });
/* many outlines are read; the room is for a loaded machine */
const BUILT_TIMEOUT_MS = 600_000;
/* a visible patch: less is the edge of a room at the card's border */
const LEAST = 0.02;
/* a lift's room is a few squares of the card, and whole: any of it drawn is the place */
const SMALLEST_ROOM = 0.005;
/* looked at: the picture has lava or rock there, which the outline leaves out as no ground */
const PICTURE_HAS_MORE = new Set(['wind-waker/gohma', 'wind-waker/gohma_again', 'wind-waker/nayrus_pearl']);
const GUIDES: ReadonlyArray<readonly [string, Walkthrough]> = [
    ['wind-waker', windWaker],
    ['metroid-prime', prime],
    ['metroid-prime-2', prime2],
    ['resident-evil-4', re4],
    ['super-mario-sunshine', sunshine],
    ['paper-mario-ttyd', ttyd],
    ['pikmin', pikmin],
];

describe.runIf(BUILT)("the maps built from the player's discs", () => {
    it.each(GUIDES)("PRIME-22, TWW-86: %s: each step's picture has map in it, or what the step is for", (game, { chapters }) => {
        const root = path.join(BUILT ?? '', game);
        const { locations } = BuiltSchema.parse(JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')));
        const outlineOf = (l: MapLayer) => (fs.existsSync(path.join(root, 'maps', `${l.id}.webp`)) ? fs.readFileSync(path.join(root, l.svg), 'utf8') : undefined);
        const empty: string[] = [];
        let looked = 0;
        for (const chapter of chapters) {
            for (const { id, pinId, shows, locationId = chapter.locationId } of chapter.steps) {
                const map = locationId === undefined ? undefined : locations[locationId]?.map;
                const seen = map && mapInPicture({ map, pinId, outlineOf });
                if (!seen) continue;
                looked++;
                const isEmpty = Math.min(seen.phone, seen.ipad) < (seen.isRoomAlone ? SMALLEST_ROOM : LEAST) && !shows && !PICTURE_HAS_MORE.has(`${game}/${id}`);
                if (seen.missesPin || isEmpty) empty.push(`${id}: ${JSON.stringify(seen)}`);
            }
        }
        expect(looked).toBeGreaterThan(40);
        expect(empty).toEqual([]);
    }, BUILT_TIMEOUT_MS);
});
