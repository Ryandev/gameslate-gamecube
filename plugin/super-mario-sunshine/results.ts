/*! Derived from doldecomp/sms (CC0-1.0): what each record in the save is, what stands there before there is one (TFlagManager::correctFlag), and how the game writes a race's time and the seconds of the crates (TTalk2D2) */
import type { GameState, PackViews } from '@mabelguide/sdk';
import { FLAG_SET } from './flags.js';
import { FOUND, isSet } from './found.js';
import { shineOf } from './shines.js';
import { AREA } from './stages.js';

/*
 * The best results the save keeps: the most coins of one visit to each place, the three races and the crates.
 * They travel as the save's own list of numbers does, counted from its first.
 */

/** How many numbers the save keeps beside its marks. */
export const SAVED_NUMBERS = 21;
export const recordAt = (no: number): string => `record-${no}`;

const FIRST_COINS = 5;
const COIN_AREAS = [AREA.airstrip, AREA.plaza, AREA.bianco, AREA.ricco, AREA.gelato, AREA.pinna, AREA.sirena, AREA.noki, AREA.pianta, AREA.corona];
const CRATES = { no: 4, before: 3000, shine: 0x5e } as const;
/* a time that isn't his: what the game has him beat the first time */
const RACES = [
    { no: 2, before: 3500, shine: shineOf(2, 5), place: 'Gelato Beach' },
    { no: 20, before: 4000, shine: shineOf(5, 5), place: 'Noki Bay' },
    { no: 3, before: 3000, shine: shineOf(6, 2), place: 'Pianta Village' },
] as const;
const HUNDREDTHS = 100;
const MINUTE = 60 * HUNDREDTHS;
const KEPT = [...COIN_AREAS.map(area => FIRST_COINS + area), ...RACES.map(r => r.no), CRATES.no];

const nameOf = (area: number): string => (area === AREA.airstrip ? 'Delfino Airstrip' : (FOUND.find(f => f.area === area)?.name ?? ''));
const two = (n: number): string => String(n).padStart(2, '0');
const asTime = (n: number): string => `${Math.floor(n / MINUTE)}:${two(Math.floor((n % MINUTE) / HUNDREDTHS))}.${two(n % HUNDREDTHS)}`;

export const recordsOf = (numbers: readonly number[]): Record<string, number> => Object.fromEntries(KEPT.filter(no => (numbers[no] ?? 0) > 0).map(no => [recordAt(no), numbers[no] ?? 0]));

/** The list under Missions; none before there is a result. */
export function bestResults({ counters = {}, flagSets }: GameState): PackViews['timelines'] {
    const flags = flagSets?.[FLAG_SET] ?? [];
    const entry = (no: number, title: string, when: string) => ({ id: recordAt(no), title, when, status: 'done' as const });
    const beaten = ({ no, before, shine }: { readonly no: number; readonly before: number; readonly shine: number }): number | undefined => {
        const record = counters[recordAt(no)];
        return record !== undefined && record > 0 && record < before && isSet(flags, shine) ? record : undefined;
    };
    const races = RACES.flatMap(race => {
        const time = beaten(race);
        return time === undefined ? [] : [entry(race.no, `The race in ${race.place}`, asTime(time))];
    });
    const crates = beaten(CRATES);
    const coins = COIN_AREAS.flatMap(area => {
        const most = counters[recordAt(FIRST_COINS + area)] ?? 0;
        return most === 0 ? [] : [entry(FIRST_COINS + area, `Most coins in ${nameOf(area)}`, String(most))];
    });
    const entries = [...races, ...(crates === undefined ? [] : [entry(CRATES.no, 'Break the crates', `${Math.ceil(crates / HUNDREDTHS)} seconds`)]), ...coins];
    return entries.length === 0 ? [] : [{ id: 'results', title: 'Best results', subtitle: 'As your save keeps them', group: 'side', entries }];
}
