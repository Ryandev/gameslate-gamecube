/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): where the tattle table lies (config/G8ME01/symbols.txt) and what a row of it holds (include/battle/battle_monosiri.h) */
import { ActorNotesFileSchema, actorLabelToSlug, type ActorFacts, type AssetOutput } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import { adviceOn, takenBy } from '../guide/foe-advice.js';
import { BOSS_KIND, BOSSES, bossOf, FOES, keptQuiet, metWhen, ORDINARY_KIND, placesOf } from '../guide/foes.js';
import { readBattles, readFights, type FoeBattle } from './foe-battle.js';
import { packIdOf, readDrops, type Drop } from './foe-drops.js';
import { readItems, type DiscText } from './names.js';
import { readRel } from './rel.js';

/*
 * A card for each kind of foe the game's own Tattle Log lists: the disc's numbers and words, and above them
 * what to do about it (guide/foe-advice.ts). Named once Goombella has told of it, which is the mark the log
 * itself keeps, or once it is beaten for a boss.
 */
export const FOE_NOTES = FOES.id;

const TABLE = 0x8036cf40;
const ROW_BYTES = 0x18;
const ROWS = 0x15a8 / ROW_BYTES;
const LOG_TAG = /^menu_enemy_(\d+)$/;
const [TOLD_AT, MODEL_AT, POSE_AT, PLACE_AT] = [0x8, 0xc, 0x10, 0x14];
const STAT = /(Max HP|Attack|Defense)(?::| is)\s*(\d+|Unknown)\.?,?/g;
const TIP_MAX = 400;
/* as many as a card takes, and a chance to a tenth of a per cent */
const DROPS_MAX = 12;
const CHANCE_STEPS = 1000;
/* more than the log has rows */
const LATER = 1000;

export interface Foe {
    readonly unit: number;
    readonly order: number;
    readonly name: string;
    /** the name of its card: whoever is fought twice has one for each time */
    readonly title: string;
    readonly place: string;
    readonly told: string;
    /** the character of the disc it is drawn with, and the pose the log has it in */
    readonly model: string;
    readonly pose: string;
}

/* one goes by nothing but question marks, which make no key */
const nameable = ({ name, place }: Pick<Foe, 'name' | 'place'>): string => (/\w/.test(name) ? name : `${place}: ${name}`);

/** The rows of the log, in its own order. */
export function readFoes({ program, say }: DiscText): Foe[] {
    const rows = Array.from({ length: ROWS }, (_, unit): Omit<Foe, 'title'>[] => {
        const at = TABLE + unit * ROW_BYTES;
        const tag = program.u32(at + TOLD_AT);
        const order = tag === 0 ? undefined : LOG_TAG.exec(program.text(tag))?.[1];
        const place = say(program.u32(at + PLACE_AT));
        /* the makers' own tests are listed nowhere */
        if (order === undefined || place === '') return [];
        return [{ unit, order: Number(order), name: say(program.u32(at)), place, told: say(tag), model: program.text(program.u32(at + MODEL_AT)), pose: program.text(program.u32(at + POSE_AT)) }];
    });
    return titled(rows.flat().sort((a, b) => a.order - b.order));
}

export function titled(foes: readonly Omit<Foe, 'title'>[]): Foe[] {
    /* the log has who is fought last first, where it has one twice */
    const fight = ({ unit, order }: Omit<Foe, 'title'>): number => (bossOf(unit) ? LATER + BOSSES.findIndex(b => b.unit === unit) : order);
    return foes.map(foe => {
        const before = foes.filter(f => f.name === foe.name && fight(f) < fight(foe)).length;
        return { ...foe, title: before === 0 ? nameable(foe) : `${nameable(foe)} ${before + 1}` };
    });
}

/** How each foe fights, and the areas that have a fight with it, by the foe's own number. */
export interface Lore {
    readonly battles: ReadonlyMap<number, FoeBattle>;
    readonly areas: ReadonlyMap<number, ReadonlySet<string>>;
    /** what each leaves behind, by the foe's own number, and what the disc calls each thing */
    readonly drops: ReadonlyMap<number, readonly Drop[]>;
    readonly itemNames: readonly string[];
}

const AREA_PROGRAM = /^rel\/([a-z]{3})2?\.rel$/;

export function readLore(disc: GcDisc, text: DiscText): Lore {
    const drops = new Map<number, Drop[]>();
    const battles = new Map<number, FoeBattle>();
    const areas = new Map<number, Set<string>>();
    for (const file of disc.files.keys()) {
        const area = AREA_PROGRAM.exec(file)?.[1];
        if (area === undefined) continue;
        const rel = readRel(disc.read(file));
        for (const [unit, battle] of readBattles(rel)) battles.set(unit, battle);
        for (const [unit, left] of readDrops(rel, at => text.program.u32(at))) drops.set(unit, left);
        for (const unit of readFights(rel).flat()) areas.set(unit, (areas.get(unit) ?? new Set()).add(area));
    }
    return { battles, areas, drops, itemNames: readItems(text).map(i => i.name) };
}

/** What it leaves behind, the likeliest first. */
function dropsOf(unit: number, { drops, itemNames }: Lore): NonNullable<ActorFacts['drops']> {
    const all = (drops.get(unit) ?? []).flatMap(({ item, chance }) => {
        const [name, itemId] = [itemNames[item], packIdOf(item)];
        return name === undefined ? [] : [{ item: name, ...(itemId === undefined ? {} : { itemId }), chance: Math.max(1, Math.round(chance * CHANCE_STEPS)) / CHANCE_STEPS }];
    });
    return all.sort((a, b) => b.chance - a.chance).slice(0, DROPS_MAX);
}

export function foeFacts({ unit, place, told, title }: Foe, lore: Lore): Omit<ActorFacts, 'name'> {
    const { battles, areas } = lore;
    const stats = [...told.matchAll(STAT)].map(([, label = '', value = '']) => ({ label, value }));
    const hp = Number(stats.find(s => s.label === 'Max HP')?.value);
    const battle = battles.get(unit);
    const drops = dropsOf(unit, lore);
    const boss = bossOf(unit);
    /* who joins a boss's fight once it has begun is on no area's list */
    const fought = [...(areas.get(unit) ?? []), ...(boss ? [boss.room.slice(0, boss.room.indexOf('_'))] : [])];
    const said = keptQuiet(unit) ? '' : told.replace(STAT, '').replace(/\s+/g, ' ').trim();
    const advice = battle ? adviceOn(unit, battle) : '';
    const both = [advice, said].filter(s => s !== '').join(' ');
    /* what to do comes first, and the log's words go when there is no room for both */
    const tip = both.length > TIP_MAX ? advice : both;
    return {
        seenWhen: metWhen(unit),
        picture: actorLabelToSlug(title),
        where: [place],
        ...(Number.isInteger(hp) ? { hp } : {}),
        stats: stats.filter(s => s.label !== 'Max HP'),
        ...(battle ? takenBy(battle) : {}),
        ...(drops.length > 0 ? { drops } : {}),
        ...(tip === '' ? {} : { tip }),
        filters: { kind: [boss ? BOSS_KIND : ORDINARY_KIND], place: placesOf(place, fought) },
    };
}

/** The cards by the key the app makes from a name. */
export const foeCards = (foes: readonly Foe[], lore: Lore): Record<string, ActorFacts> => Object.fromEntries(foes.map(foe => [actorLabelToSlug(foe.title), { name: foe.title, ...foeFacts(foe, lore) }]));

export const buildFoeNotes = (disc: GcDisc, text: DiscText): AssetOutput => ({ kind: 'notes', id: FOE_NOTES, json: JSON.stringify(ActorNotesFileSchema.parse({ actors: foeCards(readFoes(text), readLore(disc, text)) })) });
