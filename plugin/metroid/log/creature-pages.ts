import { actorLabelToSlug, guard, type ActorFacts, type ActorNotesFile, type ActorNotesReference, type AssetOutput, type Condition } from '@mabelguide/sdk';
import { scanned } from '../log-book.js';
import type { LogEntry, LogPlace } from './read-log.js';

/*
 * Ref's pages of what Samus fights: the disc says what each is called, where it is met and how much it takes,
 * and the guide how it is beaten, in our own words.
 */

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
    /** its model alone doesn't show it: made of light, or of parts the game puts together */
    readonly noPicture?: true;
    /** by its key, an entry to keep back though she has been to its room, or a later fight's: what says she has met it */
    readonly late?: Readonly<Record<string, Condition>>;
    /** fought along with a boss, and scanned nowhere else */
    readonly withBoss?: true;
}

export const creature = (key: string, how: string): CreatureWords => ({ of: [key], how });
export const boss = (key: string, how: string): CreatureWords => ({ of: [key], how, isBoss: true });
export const shielded = (key: string, how: string): CreatureWords => ({ of: [key], how, noHealth: true });
export const withBoss = (key: string, how: string): CreatureWords => ({ of: [key], how, withBoss: true });
/** Kept back until `met`, though she has walked through its room before. */
export const keptBack = (words: CreatureWords, met: Condition): CreatureWords => ({ ...words, late: Object.fromEntries(words.of.map(key => [key, met])) });
export const unpictured = (words: CreatureWords): CreatureWords => ({ ...words, noPicture: true });

export interface CreaturePlaces<WorldId extends string> {
    readonly worlds: readonly { readonly id: WorldId; readonly name: string }[];
    /** a world no page names before it must: only what lives nowhere else says so */
    readonly last?: WorldId;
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

/** Where it is met, a line a world. */
export function whereLines<WorldId extends string>(places: readonly LogPlace<WorldId>[], { worlds, last, roomName }: CreaturePlaces<WorldId>): string[] {
    const lines = worlds.flatMap(w => {
        const names = roomsOfPlaces(places)
            .filter(p => p.world === w.id)
            .map(p => roomName(w.id, p.room));
        return names.length > 0 ? [{ id: w.id, line: `${w.name}: ${roomsLine(names)}` }] : [];
    });
    return (lines.length > 1 ? lines.filter(l => l.id !== last) : lines).map(l => l.line);
}

/** That she has met an entry: been to a room of it, or come to the fight there. */
export function entryMet<WorldId extends string>(e: LogEntry<string, WorldId>, words: CreatureWords | undefined, visited: CreaturePlaces<WorldId>['visited']): Condition[] {
    const late = words?.late?.[e.key];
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
                where: whereLines(told, places),
                seenWhen: { any: [...entries.map(e => scanned(e.place)), ...entries.flatMap(e => entryMet(e, w, places.visited))] },
                tip: w.how,
                filters: { area: areas, ...(w.isBoss ? { kind: ['boss'] } : {}) },
                ...(hp === undefined ? {} : { hp }),
                ...(!w.noPicture && met.some(p => p.look) ? { picture: pagePicture(title) } : {}),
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
