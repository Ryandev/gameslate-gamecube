import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { actorLabelToSlug, guardNotNull, type InputFile } from '@mabelguide/sdk';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { findBuildId, openGcDisc } from '../../gamecube/disc.js';
import { cardPicture, isDark } from '../../gamecube/rim.js';
import { DARK, PICTURED } from '../guide/creature-notes.js';
import { reference } from '../guide/manual.js';
import { missions } from '../guide/missions.js';
import { PART_NOTES } from '../guide/part-notes.js';
import { partsList } from '../guide/parts-list.js';
import { walkthrough } from '../guide/walkthrough.js';
import { SURPRISES } from '../met.js';
import { PARTS } from '../parts.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { AREAS, PIKMIN_US_BUILD } from '../stages.js';
import { pinsOf } from './assets.js';
import { groundOf } from './maps.js';
import { readMod } from './mod.js';
import { buildPictures } from './pictures.js';
import { readLoads, readWaypoints } from './tables.js';

/*
 * The readers on the player's own disc image (PIKMIN_DISC): skipped unless it's set, as the disc
 * never leaves the PC it's on. It asserts shapes, never the disc's numbers.
 */
const discPath = findLocalEnv('PIKMIN_DISC');
const TIMEOUT_MS = 120_000;

function discFile(path: string): InputFile {
    const fd = fs.openSync(path, 'r');
    return {
        name: 'mine.iso',
        size: fs.fstatSync(fd).size,
        read: (offset, length) => {
            const out = new Uint8Array(length);
            return out.subarray(0, fs.readSync(fd, out, 0, length, offset));
        },
    };
}

describe.skipIf(!discPath)('the disc itself', () => {
    it('PIKMIN-28: marks each of the ship’s 30 parts once, and the Onions still to be found', { timeout: TIMEOUT_MS }, () => {
        const file = discFile(discPath ?? '');
        expect(findBuildId(file)).toBe(PIKMIN_US_BUILD);
        const disc = openGcDisc(file);
        const pins = AREAS.flatMap(a => pinsOf(disc, a));
        expect(pins.filter(p => p.category === PIN_CATEGORIES.parts && !p.id.includes('_')).map(p => p.id).sort()).toEqual(PARTS.map(p => p.id).sort());
        /* he has the red one from the start, so it never waits */
        expect([...new Set(pins.filter(p => p.id.endsWith('-onion-waiting')).map(p => p.id))].sort()).toEqual(['blue-onion-waiting', 'yellow-onion-waiting']);
        for (const area of AREAS) {
            const own = pins.filter(p => p.area === area.id);
            expect(own.some(p => p.id === 'ship'), area.id).toBe(true);
            expect(new Set(own.map(p => p.id)).size, area.id).toBe(own.length);
        }
    });

    it('PIKMIN-35: Missions has each part in the area it lies in, and asks for as many as the disc does', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(discPath ?? ''));
        const least = new Map(readLoads(disc.read('dataDir/parms/pelMgr.bin')).map(l => [l.id, l.least]));
        const areaOf = new Map(AREAS.flatMap(a => pinsOf(disc, a).map(p => [p.id, a.id] as const)));
        expect(PART_NOTES.map(p => [p.id, p.least, p.area])).toEqual(PART_NOTES.map(p => [p.id, least.get(p.id), areaOf.get(p.id)]));
    });

    it('PIKMIN-41: every place a step, a row or a list names is on the map it names', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(discPath ?? ''));
        const pins = new Map(AREAS.map(a => [a.id, new Set(pinsOf(disc, a).map(p => p.id))]));
        const steps = walkthrough.chapters.flatMap(c => c.steps);
        const named = [
            ...steps.flatMap(s => (s.pinId ? [{ from: s.id, areas: s.locationId ? [s.locationId] : AREAS.map(a => a.id), pin: s.pinId }] : [])),
            ...missions.flatMap(m => (m.pins ?? []).map(p => ({ from: m.id, areas: [p.locationId], pin: p.pinId }))),
            ...(partsList.entries ?? []).map(e => ({ from: e.id, areas: [e.locationId ?? ''], pin: e.pinId ?? '' })),
        ];
        /* a colour is grown where its Onion stands, and that is in every area he may be in but the last ones' */
        expect(named.flatMap(({ from, areas, pin }) => areas.filter(a => !pins.get(a)?.has(pin)).map(a => `${from}: ${pin} isn't in ${a}`))).toEqual([]);
        expect(steps.filter(s => s.pinId).length / steps.length).toBeGreaterThan(0.6);
    });

    it('PIKMIN-45: each of the eight nobody expects has its mark, where the disc has it', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(discPath ?? ''));
        const bosses = AREAS.flatMap(a => pinsOf(disc, a)).filter(p => p.category === PIN_CATEGORIES.bosses);
        const known = SURPRISES.map(s => s.id).filter(id => bosses.some(b => b.id.startsWith(`boss_${id}_`)));
        expect(known).toEqual(SURPRISES.map(s => s.id));
        /* of three snagrets one holds the part, and only its mark ticks */
        const ticks = bosses.filter(b => b.collectedBy !== undefined).map(b => SURPRISES.find(s => b.id.startsWith(`boss_${s.id}_`))?.id);
        expect(ticks.sort()).toEqual(SURPRISES.filter(s => s.holds !== undefined).map(s => s.id).sort());
        expect(bosses.filter(b => b.id.startsWith('boss_snagret_'))).toHaveLength(3);
    });

    it('PIKMIN-47: each button does what the game’s own settings and its own page of the controls say', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(discPath ?? ''));
        const rows = reference.find(s => s.id === 'how_to_play')?.entries.find(e => e.id === 'controls')?.rows ?? [];
        const ours = (button: string): string => rows.find(r => r.buttons?.some(b => b === button))?.detail ?? '';
        /* which button he throws, gathers, plucks, strikes, lets go and opens the menu with, in that order (KeyConfig::read) */
        const keys = disc.read('dataDir/parms/key.bin');
        const BITS = new Map([[0x1000, 'A'], [0x2000, 'B'], [0x4000, 'X'], [0x8000, 'Y']]);
        const says = [/Throws/, /Whistles/, /plucks/, /punches/, /Lets everyone go/, /own screen/];
        const set = says.map((_, i) => BITS.get(new DataView(keys.buffer, keys.byteOffset).getUint32(i * 4)) ?? '');
        expect(says.filter((words, i) => !words.test(ours(set[i] ?? '')))).toEqual([]);

        /* its page lays a few words beside the picture of each button, on the same half of the screen and as high: that tells whose they are */
        const page = disc.read('dataDir/screen/eng_blo/cont_00.blo');
        const text = String.fromCharCode(...page);
        const spot = (name: string): readonly [number, number] => {
            const at = text.indexOf(name.padStart(4, '\0'));
            guardNotNull(at === -1 ? undefined : at, () => `the page has no ${name}`);
            const view = new DataView(page.buffer, page.byteOffset + at + 4);
            return [view.getInt16(0) < 320 ? 0 : 1, view.getInt16(2) + view.getInt16(6) / 2];
        };
        const PICTURES = { a_m: 'A', b_m: 'B', x_m: 'X', y_m: 'Y', z_m: 'Z', l_m: 'L', r_m: 'R', '3d_m': 'stick', c_m: 'cstick' } as const;
        const WORDS: readonly (readonly [theirs: RegExp, ours: RegExp])[] = [[/throw/i, /Throws/], [/call/i, /Whistles/], [/dismiss/i, /Lets everyone go/], [/menu/i, /own screen/], [/elevation/i, /high above/], [/rotate/i, /camera behind/], [/zoom/i, /nearer or farther/], [/move/i, /Walks, and moves the cursor/], [/group/i, /whole group/]];
        const beside = Object.keys(PICTURES).map(picture => {
            const words = picture.replace('_m', '_p');
            const [half, high] = spot(words);
            const [nearest] = Object.entries(PICTURES).filter(([p]) => spot(p)[0] === half).map(([p, button]) => ({ button, far: Math.abs(spot(p)[1] - high) })).sort((a, b) => a.far - b.far);
            const from = text.indexOf(words.padStart(4, '\0')) + 4;
            return { button: nearest?.button ?? '', said: text.slice(from, text.indexOf('\0\0', from + 50)) };
        });
        expect(new Set(beside.map(b => b.button)).size).toBe(Object.keys(PICTURES).length);
        const wrong = beside.filter(({ button, said }) => !WORDS.some(([theirs, own]) => theirs.test(said) && own.test(ours(button))));
        expect(wrong.map(w => w.button)).toEqual([]);
    });

    it('PIKMIN-57: as the game draws them, those with a rim on the Map are the dark ones', { timeout: TIMEOUT_MS }, () => {
        const marks = DARK.map(actorLabelToSlug);
        const drawn = buildPictures(openGcDisc(discFile(discPath ?? ''))).flatMap(o => (o.kind === 'image' && !marks.includes(o.id) ? [o] : []));
        expect(drawn).toHaveLength(PICTURED.length);
        expect(drawn.filter(isDark).map(o => o.id).sort()).toEqual(DARK.map(n => cardPicture(n, DARK)).sort());
    });

    it('PIKMIN-28: every level reads, with ground and paths', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(discPath ?? ''));
        for (const area of AREAS) {
            const model = readMod(disc.read(`dataDir/courses/${area.model}`));
            expect(model.triangles.length, area.id).toBeGreaterThan(1000);
            expect(groundOf(model.collision).dry.length, area.id).toBeGreaterThan(1000);
            expect(readWaypoints(model.trailer).length, area.id).toBeGreaterThan(10);
        }
    });
});
