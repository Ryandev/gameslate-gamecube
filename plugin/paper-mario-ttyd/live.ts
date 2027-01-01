/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the characters' and fighters' fields (include/driver/npcdrv.h, include/battle/battle.h, battle_unit.h); the places are addresses.ts' */
import { evaluate, type GameState } from '@mabelguide/sdk';
import { MEM1_START, type Mem1Reader } from '../gamecube/mem1.js';
import { TTYD_CHARACTER as N, TTYD_FIGHTERS, TTYD_OFFSETS as O, TTYD_SYMBOLS } from './addresses.js';
import { FOE_TITLES, foeKey } from './guide/foe-names.js';
import { bossOf, metWhen } from './guide/foes.js';
import { PEOPLE, type Person } from './guide/people.js';
import { ONLY_ROOM, toMap, type Point3 } from './units.js';

/*
 * Who is about: the people to talk to and the foes walking round the room, and in a battle those on
 * the other side with what health they have left.
 */

export interface Character {
    readonly slot: number;
    readonly flags: number;
    /** the game's own name for it, its bytes in hex */
    readonly called: string;
    /** its row in the table of characters, -1 without one */
    readonly row: number;
    readonly at: Point3;
    readonly talks: boolean;
    /** the number of the first foe of its fight; only read of a field foe */
    readonly unit?: number;
}
export interface Fighter {
    readonly place: number;
    readonly unit: number;
    readonly at: Point3;
    readonly hp: readonly [left: number, full: number];
}
export interface Battle {
    /** the place of who it was met as in the room, -1 when that is nobody there */
    readonly metAs: number;
    readonly fighters: readonly Fighter[];
}

const WORD_BYTES = 4;

/** Follows one pointer further for each: all in one go, and a null stays null. */
function follow(r: Mem1Reader, pointers: readonly number[], offset = 0): number[] {
    const there = pointers.filter(p => p !== 0);
    const words = r.many(there.map(p => p + offset), WORD_BYTES).map(b => b.readUInt32BE(0));
    let next = 0;
    return pointers.map(p => (p === 0 ? 0 : (words[next++] ?? 0)));
}

export function readCharacters(r: Mem1Reader): Character[] {
    const list = r.bytes(TTYD_SYMBOLS.characters, N.listEnd);
    const [count, entries] = [list.readInt32BE(N.listMax), list.readUInt32BE(N.listEntries)];
    if (entries === 0) return [];
    const all = r.bytes(entries, Math.min(count, N.places) * N.bytes);
    const found: (Character & { readonly group: number })[] = [];
    for (let slot = 0; slot * N.bytes < all.length; slot++) {
        const at = slot * N.bytes;
        const flags = all.readUInt32BE(at);
        if ((flags & N.inUse) === 0) continue;
        let called = '';
        for (let i = at + N.name; i < at + N.name + N.nameBytes && all.readUInt8(i) !== 0; i++) called += all.readUInt8(i).toString(16).padStart(2, '0');
        const kind = all.readUInt32BE(at + N.kind);
        const place = at + N.position;
        found.push({
            slot,
            flags,
            called,
            row: kind < MEM1_START ? -1 : (kind - TTYD_SYMBOLS.characterKinds) / N.kindBytes,
            at: [all.readFloatBE(place), all.readFloatBE(place + 4), all.readFloatBE(place + 8)],
            talks: all.readUInt32BE(at + N.talk) !== 0,
            group: (flags & N.enemy) === 0 ? 0 : all.readUInt32BE(at + N.fight),
        });
    }
    /* a fight's group, its first fighter, that one's kind, and the number it starts with */
    const units = follow(r, follow(r, follow(r, found.map(c => c.group), WORD_BYTES)));
    return found.map(({ group, ...c }, i) => (group === 0 ? c : { ...c, unit: units[i] ?? 0 }));
}

export function readBattle(r: Mem1Reader, save: number): Battle | null {
    const battle = r.u32(TTYD_SYMBOLS.battle);
    if (battle === 0) return null;
    const places = r.bytes(battle + O.b_units, TTYD_FIGHTERS.places * WORD_BYTES);
    const units = Array.from({ length: TTYD_FIGHTERS.places }, (_, place) => ({ place, unit: places.readUInt32BE(place * WORD_BYTES) })).filter(u => u.unit !== 0);
    const read = r.many(units.map(u => u.unit), O.u_end);
    const fighters = units.flatMap(({ place }, i): Fighter[] => {
        const u = read[i];
        if (!u || u.readUInt8(O.u_side) !== TTYD_FIGHTERS.foes) return [];
        const at = O.u_position;
        return [{ place, unit: u.readUInt32BE(O.u_kind), at: [u.readFloatBE(at), u.readFloatBE(at + 4), u.readFloatBE(at + 8)], hp: [u.readInt16BE(O.u_hp), u.readInt16BE(O.u_hpMax)] }];
    });
    const [met, entries] = [r.u32(r.u32(save + O.s_fight) + N.metAs), r.u32(TTYD_SYMBOLS.characters + N.listEntries)];
    return { metAs: met === 0 ? -1 : (met - entries) / N.bytes, fighters };
}

/* whoever isn't on stage is kept far under it */
const UNDER_THE_STAGE = -500;
const isSeen = ({ flags, at }: Character): boolean => (flags & N.unseen) === 0 && at[1] > UNDER_THE_STAGE;

const isPerson = (room: string, c: Character) => (p: Person): boolean => p.rows.includes(c.row) && (p.room ?? room) === room && (p.called ?? c.called) === c.called;
const findPerson = (room: string, c: Character): Person | undefined => PEOPLE.find(isPerson(room, c));

const placed = (room: string, at: Point3): { x: number; y: number; z: number; roomId: number } => {
    const [x, y, z] = toMap(room, at);
    return { x, y, z, roomId: ONLY_ROOM };
};

/** The named people in the room he can talk to. */
export function peopleIn(room: string, all: readonly Character[], story: number): NonNullable<GameState['npcs']> {
    return all.flatMap(c => {
        const person = c.talks && (c.flags & N.enemy) === 0 && isSeen(c) ? findPerson(room, c) : undefined;
        if (!person || (person.secret && story < person.met)) return [];
        return [{ id: `person-${c.slot}`, label: person.name, ...placed(room, c.at) }];
    });
}

/** A foe Goombella hasn't told of yet has no name here, as in the game's own log. */
export const NOT_MET = '?';

/** A foe by its number: its name and card once it has been told of. */
function foeOf(unit: number, state: GameState): { label: string; notes?: string; boss?: true } {
    const title = FOE_TITLES.get(unit);
    const boss = bossOf(unit) ? { boss: true as const } : {};
    if (title === undefined || evaluate(metWhen(unit), state) !== 'met') return { label: NOT_MET, ...boss };
    return { label: title, notes: foeKey(title), ...boss };
}

/** The foes about. In a battle only its own are: each stands where the one he ran into stood, as far apart as on the stage. */
export function foesIn(room: string, { characters, battle }: { characters: readonly Character[]; battle: Battle | null }, { state, player }: { state: GameState; player: Point3 }): NonNullable<GameState['enemies']> {
    if (battle === null) {
        return characters.flatMap(c => (c.unit === undefined || !isSeen(c) ? [] : [{ id: `foe-${c.slot}`, ...foeOf(c.unit, state), ...placed(room, c.at) }]));
    }
    const [x, y, z] = characters.find(c => c.slot === battle.metAs)?.at ?? player;
    /* a part of a foe that the log has no page for, a tentacle, is left to the foe it belongs to */
    const named = battle.fighters.filter(f => FOE_TITLES.has(f.unit));
    const first = named[0]?.at[0] ?? 0;
    return named.map(f => ({
        id: `fighter-${f.place}`,
        ...foeOf(f.unit, state),
        ...placed(room, [x + f.at[0] - first, y, z]),
        health: { left: Math.max(0, f.hp[0]), full: f.hp[1] },
    }));
}
