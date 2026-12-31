/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): where the tattle table lies (config/G8ME01/symbols.txt) and what a row of it holds (include/battle/battle_monosiri.h) */
import { ActorNotesFileSchema, actorLabelToSlug, type ActorFacts, type AssetOutput } from '@mabelguide/sdk';
import { flagSet, TATTLED } from '../flags.js';
import type { DiscText } from './names.js';

/*
 * A card for each kind of foe the game's own Tattle Log lists, in the disc's own words: named once
 * Goombella has told of it, which is the mark the log itself keeps.
 */
export const FOE_NOTES = 'foes';

const TABLE = 0x8036cf40;
const ROW_BYTES = 0x18;
const ROWS = 0x15a8 / ROW_BYTES;
const LOG_TAG = /^menu_enemy_(\d+)$/;
const [TOLD_AT, PLACE_AT] = [0x8, 0x14];
const STAT = /(Max HP|Attack|Defense)(?::| is)\s*(\d+|Unknown)\.?,?/g;

export interface Foe {
    readonly unit: number;
    readonly order: number;
    readonly name: string;
    readonly place: string;
    readonly told: string;
}

/** The rows of the log, in its own order. */
export function readFoes({ program, say }: DiscText): Foe[] {
    const rows = Array.from({ length: ROWS }, (_, unit): Foe[] => {
        const at = TABLE + unit * ROW_BYTES;
        const tag = program.u32(at + TOLD_AT);
        const order = tag === 0 ? undefined : LOG_TAG.exec(program.text(tag))?.[1];
        const place = say(program.u32(at + PLACE_AT));
        /* the makers' own tests are listed nowhere */
        return order === undefined || place === '' ? [] : [{ unit, order: Number(order), name: say(program.u32(at)), place, told: say(tag) }];
    });
    return rows.flat().sort((a, b) => a.order - b.order);
}

export function foeFacts({ unit, place, told }: Foe): Omit<ActorFacts, 'name'> {
    const stats = [...told.matchAll(STAT)].map(([, label = '', value = '']) => ({ label, value }));
    const hp = Number(stats.find(s => s.label === 'Max HP')?.value);
    return {
        seenWhen: flagSet(TATTLED + unit),
        where: [place],
        ...(Number.isInteger(hp) ? { hp } : {}),
        stats: stats.filter(s => s.label !== 'Max HP'),
        tip: told.replace(STAT, '').replace(/\s+/g, ' ').trim(),
    };
}

/** The cards by the key the app makes from a name; whoever is fought twice has one for each time. */
export function foeCards(foes: readonly Foe[]): Record<string, ActorFacts> {
    const cards: Record<string, ActorFacts> = {};
    for (const [i, foe] of foes.entries()) {
        /* one goes by nothing but question marks, which make no key */
        const name = /\w/.test(foe.name) ? foe.name : `${foe.place}: ${foe.name}`;
        const before = foes.slice(0, i).filter(f => f.name === foe.name).length;
        const title = before === 0 ? name : `${name} ${before + 1}`;
        cards[actorLabelToSlug(title)] = { name: title, ...foeFacts(foe) };
    }
    return cards;
}

export const buildFoeNotes = (text: DiscText): AssetOutput => ({ kind: 'notes', id: FOE_NOTES, json: JSON.stringify(ActorNotesFileSchema.parse({ actors: foeCards(readFoes(text)) })) });
