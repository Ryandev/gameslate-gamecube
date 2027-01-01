import { guard, type CollectibleEntry } from '@mabelguide/sdk';
import { roomCell } from '../cells.js';
import { scanned } from '../log-book.js';
import { entryMet, roomsOfPlaces, titleOf, whereLines, type CreaturePlaces, type CreatureWords } from './creature-pages.js';
import type { LogEntry } from './read-log.js';

/*
 * The log book as a list of what is left to scan: each entry by its title, and the rooms it is scanned in.
 */
export const LOG_BOOK_ID = 'log-book';

export interface LogPlaces<Group extends string, WorldId extends string> extends CreaturePlaces<WorldId> {
    /** what one entry of each part is called */
    readonly groups: Readonly<Record<Group, string>>;
    /** the world there is no way back to, and what the list says of it */
    readonly left?: { readonly world: WorldId; readonly says: string };
}

/** What a row says of a thing that can't be scanned at any time. */
function lastChance(leftBehind: string | undefined, told: CreatureWords | undefined, goes: boolean): string {
    if (leftBehind) return ` ${leftBehind}`;
    if (told?.isBoss) return ' Scan it in the fight: it isn’t there after.';
    if (told?.withBoss) return ' Best scanned in the fight there: it may not come again.';
    return goes ? ' It may not be there later: scan it when you see it.' : '';
}

export function logRows<Group extends string, WorldId extends string>(log: readonly LogEntry<Group, WorldId>[], words: readonly CreatureWords[], of: LogPlaces<Group, WorldId>): CollectibleEntry[] {
    const bosses = words.filter(w => w.isBoss);
    const metWith = (w: CreatureWords) => log.filter(e => e.group === 'creatures' && w.of.includes(e.key)).flatMap(e => entryMet(e, w, of.visited));
    return log.map(e => {
        const rooms = roomsOfPlaces(e.places);
        const [only] = rooms;
        const told = e.group === 'creatures' ? words.find(w => w.of.includes(e.key)) : undefined;
        /* a text called by a boss's name keeps it until she has met the boss */
        const tellsOf = told ? undefined : bosses.find(w => titleOf(w) === e.title);
        guard(only !== undefined, () => `${e.title} is scanned nowhere`);
        const gone = of.left !== undefined && rooms.every(p => p.world === of.left?.world);
        const where = rooms.length === 1 ? `Only in ${of.roomName(only.world, only.room)}` : whereLines(e.places, of, words.filter(w => w !== told)).join('. ');
        /* under the world she is likeliest to find it in */
        const home = rooms.find(p => p.world !== of.left?.world && p.world !== of.last) ?? only;
        return {
            id: `log-${e.place}`,
            name: e.title,
            locationId: home.world,
            collectedBy: scanned(e.place),
            revealWhen: { any: tellsOf ? metWith(tellsOf) : entryMet(e, told, of.visited) },
            where: `${of.groups[e.group]}. ${where}.${lastChance(gone ? of.left?.says : undefined, told, e.goes)}`,
            ...(rooms.length === 1 ? { mapCell: roomCell(only.world, only.room) } : {}),
        };
    });
}
