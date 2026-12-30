import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { QUEST } from './reference.js';
import { findLocalEnv } from '../../../tools/local-env.mjs';

/* Needs zeldaret/tww (TWW_DECOMP in .env.local). The game judges a song by
 * JAIZelInst::mMelodyPattern: each row is the beats to the bar, then each beat as the arm the
 * C-Stick points (m_Do_audio.h's mDoAud_ARM_*_e, read by mDoAud_getTactDirection); setBeat picks
 * the time from the Control Stick's arm. Our sources disagreed on the Earth God's Lyric
 * (mabelguide-gamecube#13): this holds every song's beats to the game's own table. */
const decomp = findLocalEnv('TWW_DECOMP');
const read = (file: string): string => fs.readFileSync(path.join(decomp ?? '', file), 'utf8');
const plain = (s: string): string => s.replace(/[’']/g, "'").toLowerCase();

/* read when a test runs: a skipped describe's body still runs to collect its tests */
function decompTables() {
    const arms = new Map(
        [...read('include/m_Do/m_Do_audio.h').matchAll(/\/\* (\d) \*\/ mDoAud_ARM_(\w+)_e/g)].map(m => [
            Number(m[1]),
            m[2] === 'CENTER' ? 'centre' : (m[2] ?? '').toLowerCase(),
        ]),
    );
    const inst = read('src/JAZelAudio/JAIZelInst.cpp');
    const table = /mMelodyPattern\[MELODY_COUNT\]\[7\] = \{([\s\S]*?)\n\};/.exec(inst)?.[1] ?? '';
    const rows = [...table.matchAll(/\{([^}]*)\},\s*\/\/ (.+)/g)].map(m => ({
        name: plain(m[2] ?? ''),
        bytes: (m[1] ?? '').split(',').map(v => parseInt(v, 16)),
    }));
    const setBeat = /void JAIZelInst::setBeat[\s\S]*?\n\}/.exec(inst)?.[0] ?? '';
    const timeOfArm = new Map(
        [...setBeat.matchAll(/case mDoAud_ARM_(\w+)_e:\s*mBeat = (\d);/g)].map(m => [Number(m[2]), m[1]]),
    );
    return { arms, rows, timeOfArm };
}

/* the notes' words for each arm of the Control Stick */
const stickWords: Record<string, string> = { CENTER: 'at rest', LEFT: 'left', RIGHT: 'right' };
const songs = QUEST.find(s => s.id === 'songs')?.entries ?? [];

describe.runIf(decomp)('the songs against the decomp', () => {
    it('reads the arms, six named songs and the three times', () => {
        const { arms, rows, timeOfArm } = decompTables();
        expect([...arms.values()].sort()).toEqual(['centre', 'down', 'left', 'right', 'up']);
        expect(rows.filter(r => !r.name.includes('todo'))).toHaveLength(6);
        expect([...timeOfArm.keys()].sort()).toEqual([3, 4, 6]);
    });

    it.each(songs.map(s => [s.title, s] as const))('TWW-18: %s has the beats and the time the game judges', (title, song) => {
        const { arms, rows, timeOfArm } = decompTables();
        const row = rows.find(r => r.name === plain(title));
        if (!row) throw new Error(`no mMelodyPattern row for ${title}`);
        const [beat = 0, ...notes] = row.bytes;
        expect(song.sequence).toEqual(notes.slice(0, beat).map(n => arms.get(n)));
        expect(song.notes?.[0]).toMatch(new RegExp(`^In ${beat}/4: .*Control Stick ${stickWords[timeOfArm.get(beat) ?? ''] ?? '?'}`));
    });
});
