import type { Condition } from '@mabelguide/sdk';
import { doneIn, doorOpened, holds, told } from '../marks.js';

/*
 * By step, the mark the game makes in the moment the thing it asks for is used and gone, by its own scripts: a
 * door's or a room's. The story's own list names them too, so a test of one against the other proves no number:
 * each was read in the script of its own room, and `saves.test.ts` finds each set in shared saves from the end.
 */
export const USED: Readonly<Record<string, Condition>> = {
    'valley-gate': doorOpened(9),
    'village-door': doorOpened(2),
    'church-open': doorOpened(3),
    'path-end-left': doorOpened(11),
    'path-end-right': doorOpened(12),
    'eye-gate': doorOpened(8),
    dungeon: doorOpened(16),
    'gallery-upstairs': doneIn(0x209, 2),
    'tile-picture': told(124),
    'back-to-leon': doneIn(0x20d, 3),
    'mine-door': told(134),
    'lion-door': doneIn(0x225, 1),
    freezer: holds('waste-disposal-card-key'),
    'waste-door': doorOpened(23),
    'open-cell': doorOpened(19),
    'emergency-lock': doorOpened(41),
    'sea-cave': doneIn(0x333, 0),
};
