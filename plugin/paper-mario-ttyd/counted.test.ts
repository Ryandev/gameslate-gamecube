import fs from 'node:fs';
import path from 'node:path';
import { countFullList, parseSupportFile, type InputFile } from '@mabelguide/sdk';
import { findBuiltGame } from '@mabelguide/sdk/host';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { momentsIn, readBuilt, recorded } from '../gamecube/fixtures/counted.js';
import { ofTheMaps, ofTheMoments, ofThePack, readCards } from './counted.fixtures.js';
import { openGcDisc } from '../gamecube/disc.js';
import { ofTheDisc, roomsPutting } from './counted-disc.fixtures.js';
import { fakeTtydMemory } from './fixtures/fake-ttyd.js';
import { FOE_TITLES } from './guide/foe-names.js';
import { FOES } from './guide/foes.js';
import { KEY_LIES } from './guide/locked-doors.js';
import { ttydPack } from './pack.js';
import { readTtydRaw, TTYD_GAME_ID } from './source.js';

/*
 * The numbers support.json gives, held to the pack, to the maps your own Mabel built (GAMECUBE_MAPS) and to
 * memory recorded in running games (GAMECUBE_MOMENTS): .env.local.example.
 */
const MAPS = findLocalEnv('GAMECUBE_MAPS');
const MOMENTS = findLocalEnv('GAMECUBE_MOMENTS');
const DISC = findLocalEnv('TTYD_DISC');
const TIMEOUT_MS = 120_000;
const { features } = parseSupportFile(fs.readFileSync(new URL('./support.json', import.meta.url), 'utf8'));

/* the people's marks are live, which the sdk's code can't see */
const COUNTED_HERE = ['map.people', 'map.peoplePictures'];
function imageOf(file: string): InputFile {
    return {
        name: path.basename(file),
        size: fs.statSync(file).size,
        read(offset, length) {
            const out = new Uint8Array(length);
            const fd = fs.openSync(file, 'r');
            fs.readSync(fd, out, 0, length, offset);
            fs.closeSync(fd);
            return out;
        },
    };
}

describe('the counts of The Thousand-Year Door’s support record', () => {
    it('TTYD-29: are what the pack has, with what is missing by name', () => {
        const counts = ofThePack();
        expect(Object.keys(counts).length).toBeGreaterThan(20);
        expect(recorded(features, counts)).toEqual(counts);
    });

    it.skipIf(!MAPS)('TTYD-29: are what the built maps have', { timeout: TIMEOUT_MS }, () => {
        const counts = ofTheMaps(readBuilt(MAPS ?? '', TTYD_GAME_ID));
        expect(recorded(features, counts)).toEqual(counts);
    });

    it.skipIf(!MAPS || !DISC)('TTYD-29: are of as many as the disc itself has', { timeout: TIMEOUT_MS }, () => {
        const image = imageOf(DISC ?? '');
        const built = readBuilt(MAPS ?? '', TTYD_GAME_ID);
        const counts = ofTheDisc(openGcDisc(image), image, built, readCards(built));
        expect(recorded(features, counts)).toEqual(counts);
    });

    it.skipIf(!DISC)('TTYD-56: each lock’s key lies in the one room whose script puts it there', { timeout: TIMEOUT_MS }, () => {
        const keys = Object.entries(KEY_LIES);
        expect(keys.length).toBeGreaterThan(0);
        const found = roomsPutting(openGcDisc(imageOf(DISC ?? '')), keys.map(([no]) => Number(no)));
        expect(Object.fromEntries(found)).toEqual(Object.fromEntries(keys.map(([no, room]) => [no, [room]])));
    });

    it.skipIf(!MAPS)('TTYD-29: are what the sdk’s own count finds', { timeout: TIMEOUT_MS }, () => {
        const { catalogue, theme } = ttydPack;
        const found = countFullList({ catalogue, theme, built: findBuiltGame(MAPS ?? '', { gameId: TTYD_GAME_ID, catalogue }) });
        const ids = Object.keys(features).filter(id => found[id] !== undefined && features[id]?.count !== undefined && !COUNTED_HERE.includes(id));
        expect(ids.length).toBeGreaterThan(20);
        for (const id of ids) expect({ id, have: features[id]?.count?.have }).toEqual({ id, have: found[id]?.have });
        /* what the code says is lacking is lacking here too */
        for (const id of ids) expect(features[id]?.count?.missing ?? []).toEqual(expect.arrayContaining(found[id]?.missing ?? []));
    });

    it.skipIf(!MAPS)('TTYD-29: find the logo, the colours and a filter for the foes', () => {
        const { catalogue, theme } = ttydPack;
        const found = countFullList({ catalogue, theme, built: findBuiltGame(MAPS ?? '', { gameId: TTYD_GAME_ID, catalogue }) });
        for (const id of ['look.logo', 'look.colours'] as const) expect({ id, ...found[id] }).toMatchObject({ id, have: 1, missing: [] });
        const cards = readCards(readBuilt(MAPS ?? '', TTYD_GAME_ID));
        expect(FOES.filters?.map(f => f.id)).toEqual(['kind', 'place']);
        for (const { id, choices } of FOES.filters ?? []) for (const choice of choices) expect({ choice: choice.id, held: cards.some(c => c.filters?.[id]?.includes(choice.id)) }).toEqual({ choice: choice.id, held: true });
    });

    it.skipIf(!MAPS)('TTYD-36: each foe is called on the Map what its card is, so that the one finds the other', () => {
        const cards = readCards(readBuilt(MAPS ?? '', TTYD_GAME_ID)).map(c => c.name);
        expect(cards.sort()).toEqual([...FOE_TITLES.values()].sort());
    });

    it.skipIf(!MAPS || !MOMENTS)('TTYD-29: are what was recorded in the running game', { timeout: TIMEOUT_MS }, () => {
        const moments = momentsIn(MOMENTS ?? '', TTYD_GAME_ID, memory => readTtydRaw(fakeTtydMemory(memory)));
        expect(moments.length).toBeGreaterThan(0);
        const counts = ofTheMoments(moments, readBuilt(MAPS ?? '', TTYD_GAME_ID));
        expect(recorded(features, counts)).toEqual(counts);
    });
});
