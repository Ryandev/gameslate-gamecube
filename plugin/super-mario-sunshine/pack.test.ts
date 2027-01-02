import fs from 'node:fs';
import { checkCatalogue, spoilerProblems, themeProblems, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import live from '../live.js';
import { fakeSunshineMem1, fakeSunshineMemory, type FakeSunshine } from './fixtures/fake-sunshine.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { catalogue, sunshinePack } from './pack.js';
import { SHOWN_BY_THEN } from './shown-by-then.js';
import { shineWords } from './shines.js';
import { readSunshineRaw, sunshineState } from './source.js';

const stateOf = (f: FakeSunshine): GameState => {
    const raw = readSunshineRaw(fakeSunshineMemory(fakeSunshineMem1(f)));
    if (!raw) throw new Error('no read');
    return sunshineState(raw, 1);
};
const told = (f: FakeSunshine): string[] => sunshinePack.describeState?.(stateOf(f)) ?? [];

describe('the pack', () => {
    it('is one the core takes, in a theme that reads', () => {
        expect(checkCatalogue(catalogue)).toEqual([]);
        expect(spoilerProblems(catalogue, { allowedNames: SHOWN_BY_THEN })).toEqual([]);
        expect(themeProblems(sunshinePack.theme ?? {})).toEqual([]);
    });

    it('SUNSHINE-21: Inventory shows each number once', () => {
        const row = (catalogue.counterRow ?? []).flatMap(c => (c.kind === 'count' ? [c.counter] : []));
        const shown = [...row, ...catalogue.inventoryLayouts.flatMap(l => (l.kind === 'counters' ? l.counters : []))];
        expect(shown.filter((id, i) => shown.indexOf(id) !== i)).toEqual([]);
        expect(shown).toEqual(expect.arrayContaining(['lives', 'coins', 'redCoins', 'water', 'shines', 'blueCoins']));
    });

    it('has a switch for every kind of pin the maps carry, and no other', () => {
        expect(catalogue.pinCategories?.map(c => c.id).sort()).toEqual(Object.values(PIN_CATEGORIES).sort());
    });

    it('is one of the plugin’s games, with its reader', () => {
        expect(live.packs).toContain(sunshinePack);
        expect(live.sources.map(s => s.gameId)).toContain(sunshinePack.id);
    });

    it('tells the AI where he is, with the episode where a place has them', () => {
        expect(told({ running: [2, 4], shines: 9, blueCoins: 5, lives: 6, health: 7 })).toEqual(['In Bianco Hills, episode 5', '7 of 8 health', '9 Shine Sprites, 5 blue coins and 6 lives; 4 coins and 0 red coins here', 'With him: Squirt Nozzle and Hover Nozzle; the tank is 90% full']);
        expect(told({ running: [1, 7] })[0]).toBe('In Delfino Plaza');
        /* inside, the game numbers its own scenes */
        expect(told({ running: [13, 1] })[0]).toBe('In Pinna Park, episode 3');
        expect(told({ running: [7, 2] })[0]).toBe('In Hotel Delfino, episodes 4 and 5');
        expect(told({ running: null, going: [4, 0] })).toEqual(['Loading Gelato Beach']);
        expect(told({ app: 8 })).toEqual(['In the menus']);
    });

    it('SUNSHINE-43: Inventory opens with the episode in a course, and has no such line in the plaza or the menus', () => {
        const line = (f: FakeSunshine) => sunshinePack.ui?.statusStrip?.(stateOf(f));
        expect(line({ running: [2, 4] })).toEqual({ label: 'Episode 5' });
        expect(line({ running: [7, 2] })).toEqual({ label: 'Episodes 4 and 5' });
        expect([line({ running: [1, 7] }), line({ running: null, going: [4, 0] }), line({ app: 8 })]).toEqual([null, null, null]);
    });
});

describe('the README', () => {
    const readme = fs.readFileSync(new URL('./README.md', import.meta.url), 'utf8');

    it('marks in Caveats, before Limitations and pointing to it, each thing no screen has shown', () => {
        const caveats = readme.slice(readme.indexOf('\n## Caveats'), readme.indexOf('\n## Limitations'));
        expect(caveats).toContain('](#limitations)');
        const named = [...caveats.matchAll(/^- \*\*(.+?):\*\*/gm)].map(m => m[1]);
        expect(named).toEqual(['Pins ticking', 'Coins', 'Best results', 'Turbo and Yoshi', 'Bosses', 'Places', "The story's steps"].map(t => `${t} (untested)`));
    });
});

describe('what a Shine Sprite is for', () => {
    it.each([
        [0, 'Episode 1.'],
        [17, 'Episode 8.'],
        [61, 'Episode 4.'],
        [8, 'For the red coins of episode 3.'],
        [19, 'A second one in episode 2.'],
        [29, 'Hidden: no episode is about it.'],
        [0x64, 'For 100 coins.'],
        [0x6b, 'For 100 coins.'],
        [0x46, undefined],
        [0x77, undefined],
    ])('SUNSHINE-06: number %i', (no, words) => {
        expect(shineWords(no)).toBe(words);
    });
});
