import type { Condition } from '@mabelguide/sdk';
import type { Vec3 } from './cursor.js';

/** One room's record of a door. */
export interface DoorSide<Kind> {
    readonly id: string;
    /** the room whose record it is */
    readonly room: number;
    readonly opens: Kind;
    /** in the app's axes */
    readonly at: Vec3;
}

/* the two rooms' records of one door lie at most 4.3 units apart, two doors at least 20 */
const SAME_DOOR_UNITS = 6;

/**
 * A door on the map once, though both of its rooms list it. The side that asks for more is the one
 * drawn, but from a room whose neighbour isn't on the game's map yet the player sees its own side.
 */
export function doorSides<Kind>(sides: ReadonlyArray<DoorSide<Kind>>, opensToAny: (opens: Kind) => boolean, shown: (room: number) => Condition): Array<{ side: DoorSide<Kind>; hidden: Condition[] }> {
    const asksMore = (a: DoorSide<Kind>, b: DoorSide<Kind>) => (opensToAny(a.opens) === opensToAny(b.opens) ? a.room < b.room : opensToAny(b.opens));
    return sides.map(side => {
        const mate = sides.find(o => o.room !== side.room && Math.hypot(side.at[0] - o.at[0], side.at[1] - o.at[1], side.at[2] - o.at[2]) < SAME_DOOR_UNITS);
        if (!mate) return { side, hidden: [] };
        const [own, other] = [shown(side.room), shown(mate.room)];
        return { side, hidden: [asksMore(side, mate) ? { all: [other, { not: own }] } : { any: [other, { not: own }] }] };
    });
}
