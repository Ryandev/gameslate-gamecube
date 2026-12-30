import fs from 'node:fs';
import path from 'node:path';
import { decodeHeights, type InputFile, type MapLayer } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { placeId, TWW_SEA_LOADING } from '../places.js';
import { TWW_SEA_ROOMS } from '../stages.js';
import { twwExtractor } from './assets.js';
import { groundHeights } from './heights.js';
import type { Triangle } from './raster.js';

/*
 * The recorded runs' state logs, held up against the maps built from the disc: the height the app
 * shades by is Link's own, so it has to be the drawn ground's under him. Needs TWW_DISC and
 * TWW_STATE_LOGS (.env.local.example); skipped without them.
 */
const discPath = findLocalEnv('TWW_DISC');
const logsDir = findLocalEnv('TWW_STATE_LOGS');
const TIMEOUT_MS = 300_000; /* builds a couple of dozen maps and reads every log: room, not a budget */
/* Link's feet rest a few units into a floor or over a slope, a little deeper as he steps down */
const ON_GROUND = 5;
const STEPPING = 15;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

interface Sample {
    readonly place: string;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly room: number;
}

/** Every position a log holds: a full state, then patches over it. */
function samplesOf(file: string): Sample[] {
    let state: Record<string, unknown> = {};
    const out: Sample[] = [];
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        if (!line.startsWith('{')) continue;
        const entry: unknown = JSON.parse(line);
        if (!isRecord(entry)) continue;
        const change = isRecord(entry.state) ? entry.state : entry.patch;
        if (!isRecord(change)) continue;
        const before = state.position;
        state = entry.type === 'state:full' ? { ...change } : { ...state, ...change };
        /* a patch gives only the position's changed fields */
        if (entry.type !== 'state:full' && isRecord(change.position) && isRecord(before)) state.position = { ...before, ...change.position };
        const p = state.position;
        if (state.phase !== 'in_stage' || !isRecord(p) || typeof state.locationId !== 'string') continue;
        const { x, y, z, roomId } = p;
        if (typeof x === 'number' && typeof y === 'number' && typeof z === 'number' && typeof roomId === 'number')
            out.push({ place: state.locationId, x, y, z, room: roomId });
    }
    return out;
}

function logFiles(dir: string): string[] {
    return fs.readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.jsonl')).map(f => path.join(dir, f));
}

function openDisc(file: string): InputFile {
    const fd = fs.openSync(file, 'r');
    return {
        name: 'ww.iso',
        size: fs.fstatSync(fd).size,
        read(offset, length) {
            const out = new Uint8Array(length);
            fs.readSync(fd, out, 0, length, offset);
            return out;
        },
    };
}

/** The drawn ground's heights at a spot of a layer, read back from what the app is given. */
function drawnGround(layer: MapLayer, data: Uint8Array): (x: number, z: number) => number[] {
    const { triangles } = decodeHeights(data);
    const [a, , tx, , d, ty] = layer.affine;
    const ground: Triangle[] = [];
    for (let i = 0; i < triangles.length; i += 9) {
        const corner = (n: number) => ({
            x: ((triangles[i + n * 3] ?? NaN) - tx) / a,
            y: triangles[i + n * 3 + 2] ?? NaN,
            z: ((triangles[i + n * 3 + 1] ?? NaN) - ty) / d,
        });
        ground.push([corner(0), corner(1), corner(2)]);
    }
    return groundHeights(ground);
}

describe.runIf(discPath && logsDir)("the live height against the drawn ground (the runs' logs and the disc)", () => {
    it('TWW-57: Link stands on the drawn ground wherever the runs walked, above the sea’s level and below it, on islands and dungeon floors', () => {
        const disc = openDisc(discPath ?? '');
        const extractor = twwExtractor();
        const samples = logFiles(logsDir ?? '').flatMap(samplesOf);
        const sectors = new Set(TWW_SEA_ROOMS.map(placeId));
        /* in a stage every step has a floor, and he's on it or above it; at sea he sails and swims */
        const lost: string[] = [];
        const seen = { on: 0, off: 0, islands: new Set<string>(), floors: new Set<string>(), heights: new Set<number>() };
        const built = new Map<string, Map<string, { layer: MapLayer; heights: (x: number, z: number) => number[] }>>();
        const layersOf = (place: string) => {
            const asset = sectors.has(place) ? `map.${TWW_SEA_LOADING.id}` : `map.${place}`;
            const known = built.get(asset);
            if (known) return known;
            const outputs = extractor.buildAsset(asset, [disc]);
            const layers = new Map<string, { layer: MapLayer; heights: (x: number, z: number) => number[] }>();
            for (const o of outputs)
                if (o.kind === 'location')
                    for (const layer of o.location.map?.layers ?? []) {
                        const plan = outputs.find(f => f.kind === 'floorplan' && `maps/${f.id}.svg` === layer.svg);
                        if (plan?.kind === 'floorplan' && plan.drawing.heights) layers.set(layer.id, { layer, heights: drawnGround(layer, plan.drawing.heights.data) });
                    }
            built.set(asset, layers);
            return layers;
        };
        for (const s of samples) {
            const own = [...layersOf(s.place).values()].filter(
                ({ layer: l }) => (l.id === s.place || l.id.startsWith(`${s.place}.`)) && l.rooms.includes(s.room) && (!l.yRange || (s.y >= l.yRange[0] && s.y < l.yRange[1])),
            );
            const spot = `${s.place} room ${s.room}`;
            if (!own.length) lost.push(`${spot}: no layer`);
            for (const { layer, heights } of own) {
                const under = heights(s.x, s.z);
                if (!sectors.has(s.place) && !under.some(h => h <= s.y + STEPPING)) lost.push(`${spot}: no ground under him`);
                /* at sea there is no ground; swimming, falling or in a boss's arms he's off it */
                if (!under.some(h => Math.abs(h - s.y) <= ON_GROUND)) {
                    seen.off += under.length ? 1 : 0;
                    continue;
                }
                seen.on += 1;
                seen.heights.add(Math.round(s.y / 100));
                if (sectors.has(s.place)) seen.islands.add(s.place);
                else if (layer.yRange) seen.floors.add(layer.id);
            }
        }
        expect([...new Set(lost)]).toEqual([]);
        expect(seen.on).toBeGreaterThan(20 * seen.off);
        expect(seen.islands.size).toBeGreaterThan(1);
        expect(seen.floors.size).toBeGreaterThan(1);
        /* a wrong sign or origin could still pass on ground at 0 alone */
        expect([...seen.heights].some(h => h < -5)).toBe(true);
        expect([...seen.heights].some(h => h > 5)).toBe(true);
    }, TIMEOUT_MS);
});
