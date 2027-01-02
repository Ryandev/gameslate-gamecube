/*! Derived from projectPiki/pikmin2 (CC0-1.0): which file holds a kind's own numbers (EnemyParmsBase: mHealth is fp00), the two that are stronger or weaker in one cave (Queen and SnakeCrow setParameters), the sightless bloyster's own health (UmiMushi), and that a beaten one's body is the entry of its name in the disc's list (EnemyBase::setCarcassArg) */
import type { GcDisc } from '../../gamecube/disc.js';
import { getArchiveFile, readArchive } from '../../gamecube/rarc.js';
import type { Body, CreatureData } from '../guide/creature-notes.js';
import { KIND_NAMES } from '../kind-names.js';
import { BODY_LIST, textOf } from './lists.js';
import { readBodies } from './places.js';

/* What the disc says of each kind of creature in numbers: its health, and what its body is worth. */

const NUMBERS = 'enemy/parm/enemyParms.szs';
/* they run off and never fall, or stand for no number: a flint beetle drops something at each hit, and a honeywisp its egg at the first */
const NEVER_BEATEN = new Set([9, 10, 11, 16]);
/* no health of its own in the usual place: a number of another's file, by the kind */
const OWN_PLACE: Readonly<Record<number, { readonly file: string; readonly own: string }>> = { 101: { file: 'umimushi', own: 'fp12' } };
/* another health in one cave */
const IN_ONE_CAVE: Readonly<Record<number, string>> = { 30: 'fp11', 34: 'fp31' };

/* groups of `{code} size value`: first what every thing that moves has, then what every creature has, then its own */
const EVERY_CREATURE = 1;
const ITS_OWN = 2;
function numberIn(text: string, group: number, code: string): number {
    const part = text.split(/^# .*$/m).filter(p => p.includes('{'))[group] ?? '';
    const value = Number(new RegExp(`\\{${code}\\} 4 ([\\d.]+)`).exec(part)?.[1]);
    if (!Number.isFinite(value)) throw new Error(`a creature's numbers have no ${code}`);
    return value;
}

function healthOf(text: (name: string) => string, kind: number): number[] {
    const own = OWN_PLACE[kind];
    if (own) return [numberIn(text(own.file), ITS_OWN, own.own)];
    const numbers = text(KIND_NAMES[kind]?.toLowerCase() ?? '');
    const inOne = IN_ONE_CAVE[kind];
    return [numberIn(numbers, EVERY_CREATURE, 'fp00'), ...(inOne ? [numberIn(numbers, ITS_OWN, inOne)] : [])];
}

export function readCreatureData(disc: GcDisc, kinds: Iterable<number>): CreatureData {
    const files = readArchive(disc.read(NUMBERS));
    const bodies = readBodies(textOf(disc.read(BODY_LIST)));
    const text = (name: string): string => textOf(getArchiveFile(files, `${name}/enemyparm.txt`));
    const all = [...kinds];
    return {
        health: new Map(all.filter(k => !NEVER_BEATEN.has(k)).map(k => [k, healthOf(text, k)])),
        bodies: new Map(all.flatMap((k): [number, Body][] => {
            const body = bodies.get(KIND_NAMES[k] ?? '');
            return body ? [[k, body]] : [];
        })),
    };
}
