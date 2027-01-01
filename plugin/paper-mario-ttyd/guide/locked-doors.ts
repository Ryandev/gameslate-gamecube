import { guard, type Condition } from '@mabelguide/sdk';
import { KEY_ITEMS } from '../items.js';
import { areaOf } from '../rooms.js';
import { past } from './story.js';
import { shape, type Spot } from './step-spots.js';

/*
 * The doors that take a key. Most have a padlock the room's own script puts there, which says its key and its flag
 * (tools/lock-pins.ts); those without one are here, each opened at a step of the story.
 * No text here calls a key by its own name: the name waits until he has it, and the whole text would wait with it.
 */
export interface KeyedDoor {
    readonly room: string;
    readonly spot: Spot;
    readonly label: string;
    readonly how: string;
    /** the step that says it is open */
    readonly opened: number;
    /** the step Mario himself comes here at, where somebody else has been through the room before him */
    readonly from?: number;
}
const DOOR = 'Locked door';
const LIFT = 'Lift without power';
/* the princess walks these halls after each chapter, and the lifts run for her */
const MARIO_IN_BASE = 361;
export const KEYED_DOORS: readonly KeyedDoor[] = [
    { room: 'eki_00', spot: shape('a_suitti'), label: LIFT, how: 'A key from somewhere in the station starts it.', opened: 321 },
    { room: 'aji_01', spot: shape('A_ekagi1'), label: LIFT, how: 'A key from this side of the base starts it.', opened: 363, from: MARIO_IN_BASE },
    { room: 'aji_01', spot: shape('A_kagi1'), label: DOOR, how: 'A password opens it, not a key.', opened: 365, from: MARIO_IN_BASE },
    { room: 'aji_01', spot: shape('A_ekagi4'), label: LIFT, how: 'It takes a key of its own, not the first lift’s.', opened: 368, from: MARIO_IN_BASE },
    { room: 'aji_18', spot: shape('A_kagi2'), label: DOOR, how: 'Three cards open it, one for each slot.', opened: 369, from: MARIO_IN_BASE },
    { room: 'aji_13', spot: shape('A_kagi1'), label: DOOR, how: 'A card from this room opens it.', opened: 372, from: MARIO_IN_BASE },
    { room: 'las_10', spot: shape('A_daiza1'), label: 'Empty stand', how: 'It takes a key in the shape of a star.', opened: 389 },
    { room: 'las_10', spot: shape('A_kagi1'), label: 'Eight keyholes', how: 'Each takes a key, one from every riddle room.', opened: 390 },
];

/* this one's key goes by a list the room makes up as it runs */
const KEY_BY_LOCK: Readonly<Record<string, number>> = { 'mri_03 mobj_lock01': 17 };
/* this one keeps no flag */
const OPENED_BY_STEP: Readonly<Record<string, Condition>> = { 'las_05 lock': past(385) };

export const openedByStep = (room: string, lock: string): Condition | undefined => OPENED_BY_STEP[`${room} ${lock}`];

/** The key of a padlock, by the game's own number. */
export function keyOf(room: string, lock: string, said: unknown): number {
    const no = KEY_BY_LOCK[`${room} ${lock}`] ?? said;
    guard(typeof no === 'number' && KEY_ITEMS.some(k => k.no === no), () => `${room} has a lock nothing is known of: ${lock}`);
    return no;
}

/** The room each padlock's key is had in, from where the rooms' scripts put it. */
export const KEY_LIES: Readonly<Record<number, string>> = {
    12: 'gon_03', 13: 'gon_04', 14: 'gon_05', 15: 'gon_12', 16: 'mri_04', 17: 'mri_09', 18: 'tou_01', 19: 'tou_02', 20: 'dou_04', 21: 'gra_02', 22: 'jin_00', 23: 'jin_08',
    24: 'hom_00', 25: 'eki_02', 46: 'las_05', 47: 'las_22', 48: 'las_24', 49: 'gor_01',
};
/* in words that name no place he may not have been to */
const KEY_ELSEWHERE: Readonly<Record<number, string>> = { 21: 'It isn’t in this town: look along the way out of it.' };

/** Where to look for the key of a padlock. */
export function whereKeyLies(room: string, key: number): string {
    const lies = KEY_LIES[key];
    guard(lies !== undefined, () => `nothing says where key ${key} lies`);
    const elsewhere = KEY_ELSEWHERE[key];
    if (areaOf(lies) === areaOf(room)) return 'It is somewhere in this area.';
    guard(elsewhere !== undefined, () => `key ${key} lies in ${lies}, not where its lock in ${room} is`);
    return elsewhere;
}
