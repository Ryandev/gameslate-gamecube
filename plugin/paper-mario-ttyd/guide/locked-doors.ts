import type { Condition } from '@mabelguide/sdk';
import { KEY_ITEMS } from '../items.js';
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
}
const DOOR = 'Locked door';
const LIFT = 'Lift without power';
export const KEYED_DOORS: readonly KeyedDoor[] = [
    { room: 'eki_00', spot: shape('a_suitti'), label: LIFT, how: 'A key from somewhere in the station starts it.', opened: 321 },
    { room: 'aji_01', spot: shape('A_ekagi1'), label: LIFT, how: 'A key from this side of the base starts it.', opened: 363 },
    { room: 'aji_01', spot: shape('A_kagi1'), label: DOOR, how: 'A password opens it, not a key.', opened: 365 },
    { room: 'aji_01', spot: shape('A_ekagi4'), label: LIFT, how: 'It takes a key of its own, not the first lift’s.', opened: 368 },
    { room: 'aji_18', spot: shape('A_kagi2'), label: DOOR, how: 'Three cards open it, one for each slot.', opened: 369 },
    { room: 'aji_13', spot: shape('A_kagi1'), label: DOOR, how: 'A card from this room opens it.', opened: 372 },
    { room: 'las_10', spot: shape('A_daiza1'), label: 'Empty stand', how: 'It takes a key in the shape of a star.', opened: 389 },
    { room: 'las_10', spot: shape('A_kagi1'), label: 'Eight keyholes', how: 'Each takes a key, one from every riddle room.', opened: 390 },
];

/* this one's key goes by a list the room makes up as it runs */
const KEY_BY_LOCK: Readonly<Record<string, number>> = { 'mri_03 mobj_lock01': 17 };
/* this one keeps no flag */
const OPENED_BY_STEP: Readonly<Record<string, Condition>> = { 'las_05 lock': past(385) };

export const openedByStep = (room: string, lock: string): Condition | undefined => OPENED_BY_STEP[`${room} ${lock}`];

/** The key of a padlock, by our name for it. */
export function keyOf(room: string, lock: string, said: unknown): string | undefined {
    const no = KEY_BY_LOCK[`${room} ${lock}`] ?? said;
    return KEY_ITEMS.find(k => k.no === no)?.name;
}
