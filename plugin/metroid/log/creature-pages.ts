import { actorLabelToSlug, guard, type ActorFacts, type ActorNotesFile, type ActorNotesReference, type AssetOutput, type Condition } from '@mabelguide/sdk';
import { scanned } from '../log-book.js';
import type { View } from '../models/model-picture.js';
import type { Spark } from '../models/spark-picture.js';
import type { LogEntry, LogPlace } from './read-log.js';

/*
 * Ref's pages of what Samus fights: the disc says what each is called, where it is met and how much it takes,
 * and the guide how it is beaten, in our own words.
 */

/** How a creature is drawn that its own model, solid and from the front, doesn't show. */
export interface PictureWords {
    readonly view?: View;
    /** what of it is light is drawn too */
    readonly lit?: true;
    /** the things of its room that are it, by their ids there: what it is scanned by has no shape, or is one part of it */
    readonly things?: readonly number[];
    /** only so much of it from its foot up, in the game's metres */
    readonly height?: number;
    /** it has no shape: one of the sparks it is made of */
    readonly spark?: Spark;
}

/** The guide's words for one page. */
export interface CreatureWords {
    /** the log book's entries it is made of: one, or a boss's forms */
    readonly of: readonly string[];
    readonly how: string;
    /** for a page of several entries; one alone goes by its own title */
    readonly title?: string;
    readonly isBoss?: true;
    /** the disc's number is not what it takes to beat it */
    readonly noHealth?: true;
    /** how its picture is made, where its own model alone doesn't show it */
    readonly picture?: PictureWords;
    /** by its key, an entry to keep back though she has been to its room, or a later fight's: what says she has met it, or its own scan alone */
    readonly late?: Readonly<Record<string, Condition | 'scanned'>>;
    /** fought along with a boss, and scanned nowhere else */
    readonly withBoss?: true;
}

export const creature = (key: string, how: string): CreatureWords => ({ of: [key], how });
export const boss = (key: string, how: string): CreatureWords => ({ of: [key], how, isBoss: true });
export const shielded = (key: string, how: string): CreatureWords => ({ of: [key], how, noHealth: true });
export const withBoss = (key: string, how: string): CreatureWords => ({ of: [key], how, withBoss: true });
/** Kept back until `met`, though she has walked through its room before. */
export const keptBack = (words: CreatureWords, met: Condition): CreatureWords => ({ ...words, late: Object.fromEntries(words.of.map(key => [key, met])) });
export const drawnBy = (words: CreatureWords, picture: PictureWords): CreatureWords => ({ ...words, picture });

export interface CreaturePlaces<WorldId extends string> {
    /** in the order the story comes to them */
    readonly worlds: readonly { readonly id: WorldId; readonly name: string }[];
    /** the world whose filter a page is under only when it lives nowhere else */
    readonly last?: WorldId;
    /** a room of its world's other half, which she is in long after the first */
    readonly isLater?: (world: WorldId, room: number) => boolean;
    readonly roomName: (world: WorldId, room: number) => string;
    readonly visited: (world: WorldId, room: number) => Condition;
    /** the health the game's editor gives a thing nobody set one for */
    readonly unset?: number;
}

const ROOMS_NAMED = 3;
/* past any boss's: a number for what no shot is meant to beat */
const NEVER_BEATEN = 5000;
/* the same number on nearly all of its kind, or it's a part's or a scene's */
const AGREED = 0.8;

/** What its kind takes to beat, where the disc gives one number for it. */
export function healthOf(places: readonly LogPlace[], unset?: number): number | undefined {
    const all = places.flatMap(p => p.health ?? []);
    const counts = new Map<number, number>();
    for (const hp of all) counts.set(hp, (counts.get(hp) ?? 0) + 1);
    const [most] = [...counts].sort((a, b) => b[1] - a[1]);
    if (!most || most[1] < all.length * AGREED || most[0] >= NEVER_BEATEN || most[0] <= 1 || most[0] === unset) return undefined;
    return most[0];
}

/** "Main Plaza, Hive Totem, Arboretum and 4 more". */
export function roomsLine(names: readonly string[]): string {
    const all = [...new Set(names)];
    /* one more is as short by its name */
    if (all.length <= ROOMS_NAMED + 1) return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : (all[0] ?? '');
    return `${all.slice(0, ROOMS_NAMED).join(', ')} and ${all.length - ROOMS_NAMED} more`;
}

/** Each room something is in, once. */
export const roomsOfPlaces = <WorldId extends string>(places: readonly LogPlace<WorldId>[]): LogPlace<WorldId>[] => [...new Map(places.map(p => [`${p.world}-${p.room}`, p])).values()];

const FURTHER_ON = 'And in places further on';
const IN_SEVERAL = 'In more than one world';

/** The name a page or a boss's fight goes by. */
export const titleOf = (words: CreatureWords): string => words.title ?? words.of[0] ?? '';
/** Whether a room is called by one of these bosses: only his own line names it. */
export const tellsOfBoss = (room: string, words: readonly CreatureWords[]): boolean => words.some(w => w.isBoss && room.includes(titleOf(w)));

/**
 * Where it is met: the rooms of the first world she can meet it in, and that there are more. A row and a
 * page are drawn whole once she has met it there, so they name no world that comes after.
 */
export function whereLines<WorldId extends string>(places: readonly LogPlace<WorldId>[], { worlds, isLater, roomName }: CreaturePlaces<WorldId>, bosses: readonly CreatureWords[] = []): string[] {
    const rooms = roomsOfPlaces(places);
    const quiet = rooms.filter(p => !tellsOfBoss(roomName(p.world, p.room), bosses));
    const told = quiet.length > 0 ? quiet : rooms;
    const first = worlds.find(w => told.some(p => p.world === w.id));
    guard(first !== undefined, 'lives in no world');
    const there = told.filter(p => p.world === first.id);
    const early = told.filter(p => !isLater?.(p.world, p.room));
    const named = early.length > 0 ? early.filter(p => p.world === first.id) : there;
    /* which she comes to first, the other half of one world or the first of another, nobody can say */
    if (named.length === 0) return [IN_SEVERAL];
    return [`${first.name}: ${roomsLine(named.map(p => roomName(p.world, p.room)))}`, ...(named.length < rooms.length ? [FURTHER_ON] : [])];
}

/** That she has met an entry: been to a room of it, or come to the fight there. */
export function entryMet<WorldId extends string>(e: LogEntry<string, WorldId>, words: CreatureWords | undefined, visited: CreaturePlaces<WorldId>['visited']): Condition[] {
    const late = words?.late?.[e.key];
    if (late === 'scanned') return [scanned(e.place)];
    return late ? [late] : roomsOfPlaces(e.places).map(p => visited(p.world, p.room));
}

/** The pages of the list, by the name the app looks each up by. */
export function creaturePages<WorldId extends string>(words: readonly CreatureWords[], log: readonly LogEntry<string, WorldId>[], places: CreaturePlaces<WorldId>): Record<string, ActorFacts> {
    const pages = words.map((w): [string, ActorFacts] => {
        const entries = log.filter(e => e.group === 'creatures' && w.of.includes(e.key));
        const [first] = entries;
        guard(first !== undefined && w.of.every(key => entries.some(e => e.key === key)), () => `the disc’s log book lacks ${w.of.join(' or ')}`);
        const title = w.title ?? first.title;
        const met = entries.flatMap(e => e.places);
        /* a page doesn't tell of a later fight, unless it is the only one */
        const early = entries.filter(e => !w.late?.[e.key]);
        const told = (early.length > 0 ? early : entries).flatMap(e => e.places);
        const hp = w.noHealth || entries.length > 1 ? undefined : healthOf(met, places.unset);
        const slug = actorLabelToSlug(title);
        const areas = [...new Set(told.map(p => p.world))].filter((id, _, all) => all.length === 1 || id !== places.last);
        return [
            slug,
            {
                name: title,
                where: whereLines(told, places, words.filter(other => other !== w)),
                seenWhen: { any: [...entries.map(e => scanned(e.place)), ...entries.flatMap(e => entryMet(e, w, places.visited))] },
                tip: w.how,
                filters: { area: areas, ...(w.isBoss ? { kind: ['boss'] } : {}) },
                ...(hp === undefined ? {} : { hp }),
                ...(w.picture || met.some(p => p.look) ? { picture: pagePicture(title) } : {}),
            },
        ];
    });
    guard(new Set(pages.map(([slug]) => slug)).size === pages.length, 'two pages of one name');
    return Object.fromEntries(pages);
}

/** What a page's picture goes by. */
export const pagePicture = (title: string): string => `creature-${actorLabelToSlug(title)}`;

/** The list in Ref, and the file of it that Build makes. */
export const CREATURES_ID = 'creatures';
export const creatureNotes = <WorldId extends string>(words: readonly CreatureWords[], log: readonly LogEntry<string, WorldId>[], places: CreaturePlaces<WorldId>): AssetOutput => ({
    kind: 'notes',
    id: CREATURES_ID,
    json: JSON.stringify({ actors: creaturePages(words, log, places) } satisfies ActorNotesFile),
});
export const creatureList = (areas: readonly { readonly id: string; readonly name: string; readonly revealWhen?: Condition }[]): ActorNotesReference => ({
    id: CREATURES_ID,
    title: 'Creatures',
    intro: 'How each is beaten. More get their names as you reach a room they live in, or scan them.',
    filters: [
        { id: 'area', label: 'Area', startsOnHere: true, choices: areas.map(a => ({ id: a.id, label: a.name, locationIds: [a.id], ...(a.revealWhen ? { revealWhen: a.revealWhen } : {}) })) },
        { id: 'kind', label: 'Kind', choices: [{ id: 'boss', label: 'Bosses' }] },
    ],
});
