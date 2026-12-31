import fs from 'node:fs';
import type { InputFile } from '@mabelguide/sdk';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { openGcDisc } from '../../gamecube/disc.js';

/** The player's own disc image: the tests that read it are skipped unless it's set. */
export const DISC = findLocalEnv('PRIME_DISC');
/** A world is read and drawn in seconds; the room is for a loaded machine. */
export const BUILD_TIMEOUT_MS = 600_000;

export function discInput(): InputFile {
    const file = DISC ?? '';
    const fd = fs.openSync(file, 'r');
    return {
        name: 'prime.iso',
        size: fs.statSync(file).size,
        read: (offset, length) => {
            const out = new Uint8Array(length);
            fs.readSync(fd, out, 0, length, offset);
            return out;
        },
    };
}
export const openDisc = () => openGcDisc(discInput());
