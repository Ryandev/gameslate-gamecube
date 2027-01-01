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
    /** the room it is drawn for, when not its own */
    readonly from?: number;
}

/* the two rooms' records of one door lie at most 4.3 units apart, two doors at least 20 */
const SAME_DOOR_UNITS = 6;
/** Two rooms' records of one door. */
const isSameDoor = (a: DoorSide<unknown>, b: DoorSide<unknown>): boolean => a.room !== b.room && Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2]) < SAME_DOOR_UNITS;

/** The sides of the rooms drawn round a floor, without the doors into one of its own rooms: each is that room's to mark, by where it leads from here. */
export const sidesRound = <Side extends DoorSide<unknown>>(around: readonly Side[], own: readonly Side[]): Side[] => around.filter(side => !own.some(o => isSameDoor(side, o)));

/**
 * A floor's own sides, and with each a shield that is on its other side, in a room of another floor: it stands at the
 * floor's own side and leads where that leads. A beam's colour there bars only whoever comes from there.
 */
export const sidesWithShields = <Kind>(own: ReadonlyArray<DoorSide<Kind>>, elsewhere: ReadonlyArray<DoorSide<Kind>>, barsBothWays: (opens: Kind) => boolean): Array<DoorSide<Kind>> => [
    ...own,
    ...own.flatMap(side => elsewhere.filter(o => barsBothWays(o.opens) && o.opens !== side.opens && isSameDoor(side, o)).map(o => ({ ...o, at: side.at, from: side.room }))),
];

/**
 * A door on the map once, though both of its rooms list it. The side that asks for more is the one
 * drawn, but from a room whose neighbour isn't on the game's map yet the player sees its own side.
 */
export function doorSides<Kind>(sides: ReadonlyArray<DoorSide<Kind>>, opensToAny: (opens: Kind) => boolean, shown: (room: number) => Condition): Array<{ side: DoorSide<Kind>; hidden: Condition[] }> {
    const asksMore = (a: DoorSide<Kind>, b: DoorSide<Kind>) => (opensToAny(a.opens) === opensToAny(b.opens) ? a.room < b.room : opensToAny(b.opens));
    return sides.map(side => {
        const mate = sides.find(o => isSameDoor(side, o));
        if (!mate) return { side, hidden: [] };
        const [own, other] = [shown(side.room), shown(mate.room)];
        return { side, hidden: [asksMore(side, mate) ? { all: [other, { not: own }] } : { any: [other, { not: own }] }] };
    });
}
