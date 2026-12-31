/*
 * Whether a place's directions can be walked: the rooms its text names lie on one way from where the
 * place before it leaves her, with what she holds then. A door map alone can't say so: the first
 * directions to Torvus named two real rooms, each by its real doors, with no way between them yet.
 */
export interface Way {
    readonly to: string;
    /** what each door, shield and gate on it opens to, by the item's id */
    readonly needs: readonly string[];
}
export interface Room {
    readonly name: string;
    readonly ways: readonly Way[];
}
export type Rooms = ReadonlyMap<string, Room>;

export interface Walk {
    /** the rooms entered, in order */
    readonly rooms: readonly string[];
    readonly needs: ReadonlySet<string>;
}

/** The shortest way between two rooms that enters none of `passed`; undefined where there is none. */
function shortest(rooms: Rooms, from: string, isEnd: (key: string) => boolean, held: ReadonlySet<string>, passed: ReadonlySet<string>): Walk | undefined {
    const queue: Array<{ readonly at: string; readonly walk: Walk }> = [{ at: from, walk: { rooms: [], needs: new Set() } }];
    const seen = new Set([...passed, from]);
    for (const { at, walk } of queue) {
        if (isEnd(at)) return walk;
        for (const { to, needs } of rooms.get(at)?.ways ?? []) {
            if (seen.has(to) || !needs.every(n => held.has(n))) continue;
            seen.add(to);
            queue.push({ at: to, walk: { rooms: [...walk.rooms, to], needs: new Set([...walk.needs, ...needs]) } });
        }
    }
    return undefined;
}

const orders = (names: readonly string[]): string[][] => (names.length === 0 ? [[]] : names.flatMap((n, i) => orders(names.filter((_, j) => j !== i)).map(rest => [n, ...rest])));

/**
 * A way from one room to another by every room named, entering none twice. The names go in any order:
 * a text may tell of a door before the room to save in on the way to it.
 */
export function walkBy(rooms: Rooms, { from, to, by, held }: { readonly from: string; readonly to: string; readonly by: readonly string[]; readonly held: ReadonlySet<string> }): Walk | undefined {
    const inOrder = (names: readonly string[]): Walk | undefined => {
        const ends = [...names.map(n => (key: string) => rooms.get(key)?.name === n), (key: string) => key === to];
        let walk: Walk = { rooms: [], needs: new Set() };
        for (const isEnd of ends) {
            const on = shortest(rooms, walk.rooms.at(-1) ?? from, isEnd, held, new Set([from, ...walk.rooms]));
            if (!on) return undefined;
            walk = { rooms: [...walk.rooms, ...on.rooms], needs: new Set([...walk.needs, ...on.needs]) };
        }
        return walk;
    };
    return orders(by)
        .flatMap(names => inOrder(names) ?? [])
        .sort((a, b) => a.rooms.length - b.rooms.length)[0];
}

/** The rooms a text names, the longest name first where one holds another. */
export function roomsIn(text: string, rooms: Rooms): string[] {
    const names = [...new Set([...rooms.values()].map(r => r.name))].sort((a, b) => b.length - a.length);
    let left = text;
    return names.filter(name => {
        const found = left.includes(name);
        left = left.replaceAll(name, '...');
        return found;
    });
}

/* a door as a text describes it, and what opens it */
const LOOKS: ReadonlyArray<readonly [RegExp, string]> = [
    [/\bred (shield|door)|\bshielded door/i, 'missile-launcher'],
    [/\bgreen (shield|door)/i, 'super-missile'],
    [/\bpurple (shield|door|one)/i, 'seeker-launcher'],
    [/\byellow (shield|door)/i, 'power-bomb'],
    [/\bblack doors?/i, 'dark-beam'],
    [/\bwhite doors?/i, 'light-beam'],
    [/\bgrey doors?/i, 'annihilator-beam'],
    [/\bviolet gate/i, 'violet-translator'],
    [/\bamber gate/i, 'amber-translator'],
];
export const doorsIn = (text: string): string[] => LOOKS.filter(([look]) => look.test(text)).map(([, item]) => item);
