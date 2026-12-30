import { getCollectibleStatus, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS, TWW_TRACKED } from './evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { TINGLE_STATUES } from './guide/tingle-statues.js';
import { TWW_ICON_TEXTURES } from './icons.js';
import { catalogue } from './pack.js';
import { readTwwRaw, twwState } from './source.js';
import { chestPinId } from './pin-ids.js';
import { getTingleStatueTable, TINGLE_STATUE_CHEST, tingleStatueChecklist } from './tingle-statues.js';

const decode = (f: FakeTww, tracked = TWW_ALL_GROUPS): GameState => {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 3, ...f })), tracked);
    if (!raw) throw new Error('no read');
    return twwState(raw, 1, tracked);
};
const CHEST_15 = 1 << TINGLE_STATUE_CHEST;

describe('the Tingle Statues (TWW-41)', () => {
    const set = tingleStatueChecklist();
    const entry = (id: string) => {
        const e = set.entries?.find(x => x.id === id);
        if (!e) throw new Error(`no ${id}`);
        return e;
    };

    it('TWW-41: lists the five statues by dungeon, each with where, its chest’s pin and its picture', () => {
        expect(set.entries?.map(e => e.id)).toEqual([
            'tingle-statue-dragon',
            'tingle-statue-forbidden',
            'tingle-statue-goddess',
            'tingle-statue-earth',
            'tingle-statue-wind',
        ]);
        for (const e of set.entries ?? []) {
            expect(e.where).toContain('Tingle Tuner');
            expect(e.needItems).toContain('tingle-tuner');
            expect(TWW_ICON_TEXTURES[e.icon ?? '']).toBe('tingle_figure.bti');
        }
        expect(entry('tingle-statue-earth').pinId).toBe(chestPinId(6, 15));
        expect(catalogue.inventoryLayouts?.find(l => l.id === 'tingle-statues')).toMatchObject({ counters: ['tingleStatues'] });
    });

    /* the five dungeons' tables, each with chest 15 open alone: the statue of that dungeon only */
    it.each(TINGLE_STATUES.map(s => [s.id, getTingleStatueTable(s.no)] as const))(
        'TWW-41: %s reads taken from chest 15 of table %s, and no other statue does',
        (id, table) => {
            const state = decode({ savedTables: { [table]: { tbox: CHEST_15 } } }, TWW_TRACKED);
            for (const e of set.entries ?? []) expect(getCollectibleStatus(e, state), e.id).toBe(e.id === id ? 'collected' : 'missing');
            expect(state.counters?.['tingleStatues']).toBe(1);
        },
    );

    it('TWW-41: another chest of the dungeon, or chest 15 of a table no statue uses, takes no statue', () => {
        const state = decode({ savedTables: { 3: { tbox: ~CHEST_15 >>> 0 }, 8: { tbox: CHEST_15 } } }, TWW_TRACKED);
        expect(getCollectibleStatus(entry('tingle-statue-dragon'), state)).toBe('missing');
        expect(state.counters?.['tingleStatues']).toBe(0);
    });

    it('TWW-41: reads the dungeon’s own copy while Link is in it', () => {
        const state = decode({ savedTables: { 4: { tbox: 0 } }, currentTable: { tbox: CHEST_15 }, danStageNo: 4 }, TWW_TRACKED);
        expect(getCollectibleStatus(entry('tingle-statue-forbidden'), state)).toBe('collected');
    });

    it('TWW-41: with the chests off, no statue and no count', () => {
        const groups = new Set([...TWW_TRACKED].filter(g => g !== 'chests'));
        const state = decode({ savedTables: { 3: { tbox: CHEST_15 } } }, groups);
        expect(state.counters).not.toHaveProperty('tingleStatues');
        expect(getCollectibleStatus(entry('tingle-statue-dragon'), state)).toBe('untracked');
    });
});
