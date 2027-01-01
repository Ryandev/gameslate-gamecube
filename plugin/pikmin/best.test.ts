import fs from 'node:fs';
import path from 'node:path';
import { guardNotNull, packViewsFor, PackViewsSchema } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { bestOf } from './best.js';
import { SCREEN } from './addresses.js';
import { fakePikminMem1, fakePikminMemory, type FakePikmin } from './fixtures/fake-pikmin.js';
import { pikminPack } from './pack.js';
import { pikminState, readPikminRaw } from './source.js';

const listsOf = (f: FakePikmin) => {
    const raw = readPikminRaw(fakePikminMemory(fakePikminMem1(f)));
    guardNotNull(raw, 'no read');
    return PackViewsSchema.parse(packViewsFor(pikminPack, pikminState(raw, 1))).timelines;
};
const rowsOf = (best: FakePikmin['best']) => listsOf(best ? { best } : {}).flatMap(list => list.entries.map(e => [e.title, e.when.replaceAll('\u00a0', ' ')]));

describe('the best results', () => {
    it('PIKMIN-54: the best games of the card, each result its own, and no row says that anything is done', () => {
        expect(rowsOf({ games: [[30, 24], [29, 30]], alive: [1294, 51, 7], lost: [0, 852] })).toEqual([
            ['Ship parts, and the days it took', '30 in 24 days, 29 in 30 days'],
            ['Pikmin at the end', '1294, 51, 7'],
            ['Pikmin lost, with all 30 parts home', '0, 852'],
        ]);
        const [list, ...more] = listsOf({ best: { games: [[30, 24]] } });
        expect(more).toEqual([]);
        expect(list).toMatchObject({ title: 'Best results', subtitle: 'The best five of each on this memory card', group: 'main' });
        expect(list?.entries.filter(e => e.status !== undefined)).toEqual([]);
    });

    it('PIKMIN-54: a rank nobody has says nothing, and a card with no finished game has no list', () => {
        expect(rowsOf({ games: [[12, 30]] })).toEqual([['Ship parts, and the days it took', '12 in 30 days']]);
        expect(listsOf({})).toEqual([]);
        expect(listsOf({ best: { alive: [5] }, screen: SCREEN.files })).toEqual([]);
        expect(listsOf({ best: { alive: [5] }, challenge: true })).toEqual([]);
    });
});

/*
 * A real card's own file, beside the memory of a game that had read it (PIKMIN_CARD_RUN, a folder
 * with one `.gci` and one `ram-*.bin`). On the card each rank has its parts, days, alive and lost side by side,
 * then five numbers of Challenge Mode; in memory each kind is a list of its own.
 */
const CARD_RUN = findLocalEnv('PIKMIN_CARD_RUN');
const [GCI_HEADER, COPY, BLOCKS, RANK_WORDS, RANKS] = [0x40, 0x2000, [1, 2], 9, 5];
/* the sound and controller settings that come first, and the count of all Pikmin */
const BEFORE = 7 + 4;

describe.skipIf(!CARD_RUN)('the best results of a real card', () => {
    it('PIKMIN-54: what is read is what the card holds', () => {
        const files = fs.readdirSync(CARD_RUN ?? '');
        const read = (end: string): Uint8Array => {
            const name = files.find(f => f.endsWith(end));
            guardNotNull(name, () => `no ${end} there`);
            return new Uint8Array(fs.readFileSync(path.join(CARD_RUN ?? '', name)));
        };
        const card = read('.gci');
        const words = new DataView(card.buffer, card.byteOffset);
        const copies = BLOCKS.map(block => {
            const at = (rank: number, word: number) => words.getInt32(GCI_HEADER + block * COPY + BEFORE + (rank * RANK_WORDS + word) * 4);
            const ranks = Array.from({ length: RANKS }, (_, i) => i);
            return {
                games: ranks.map(i => ({ parts: at(i, 0), days: at(i, 1) })).filter(g => g.parts > 0),
                alive: ranks.map(i => at(i, 2)).filter(n => n > 0),
                lost: ranks.map(i => at(i, 3)).filter(n => n !== 9999),
            };
        });
        const raw = readPikminRaw(fakePikminMemory(read('.bin')));
        const best = bestOf(raw?.best ?? []);
        /* a card with nothing on it would hold whatever is read */
        expect([best.games.length, best.alive.length, best.lost.length]).not.toContain(0);
        expect(copies).toContainEqual(best);
    });
});
