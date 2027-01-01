import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { bossPin, BOSSES, isBeaten, type Boss } from '../bosses.js';
import { facingFlag, foeNamed } from '../foes.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { enteredFlag, findRoom, flagBit, furnitureSet, roomId, roomTakenSet, shotBit, TAKEN_SET } from '../rooms.js';
import { toMap } from '../units.js';
import type { DoorArea, Furniture, ItemArea, RoomArea } from './areas.js';
import type { Point3 } from './collision.js';

/* A room's pins, from its files: the ways out, the typewriters, the ladders, the merchant, the blue
 * medallions and what lies there to be taken. */

const MEDALLION = 26;
/* a list keeps what an enemy or a crate will hold at the room's own middle until then */
const HELD_BACK = (p: Point3): boolean => p.every(v => v === 0);
/* and some rooms park theirs all at one other spot; as many as this never lie in one place */
const PARKED = 3;
/* something else put down this near to such a spot (1 m) was parked with them */
const BESIDE_PARKED = 1000;
/* A way out this far from all the ground he walks (10 m) is one the game takes him through in a scene, and it was
 * put anywhere. Where somebody comes in beside it (15 m) it is real: a boat, or ground that isn't drawn. */
const OUT_OF_REACH = 1000;
const COMES_IN_BESIDE = 1500;

/* an item's kind by its number; what is in neither list is a key, a weapon or a paper */
const SUPPLIES: ReadonlySet<number> = new Set([
    0x00, 0x01, 0x02, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0e, 0x12, 0x13, 0x14, 0x15, 0x16, 0x18, 0x19, 0x1a, 0x1c, 0x20, 0x46, 0x47, 0x6a, 0x72, 0xa0, 0xa8,
]);
const TREASURE: ReadonlySet<number> = new Set([
    0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x5b, 0x5c, 0x5d, 0x5e, 0x5f, 0x60, 0x61, 0x71, 0x77, 0x78, 0x79, 0x89, 0x8a, 0x8f, 0x90, 0x91, 0x93, 0x96, 0x98, 0x9a, 0x9b,
    0x9c, 0xa1, 0xa9, 0xb8, 0xb9, 0xba, 0xbb, 0xc6, 0xc7, 0xc8, 0xc9, 0xd1, 0xd2, 0xd3, 0xd4,
]);

/* the papers to read lie in three runs of numbers */
const FILES = [[0x48, 0x50], [0xae, 0xb7], [0xf4, 0xfb]] as const;

function categoryOf(item: number): { category: string } {
    if (SUPPLIES.has(item)) return { category: PIN_CATEGORIES.supplies };
    if (TREASURE.has(item)) return { category: PIN_CATEGORIES.treasure };
    return FILES.some(([first, last]) => item >= first && item <= last) ? { category: PIN_CATEGORIES.files } : { category: PIN_CATEGORIES.keys };
}

const tenth = (n: number): number => Math.round(n * 10) / 10;
const placed = (p: Point3): [number, number, number] => {
    const [x, y, z] = toMap(p);
    return [tenth(x), tenth(y), tenth(z)];
};

/** That an item was taken: its bit in the game's list, or in the room's own; unknown with neither. */
export function takenWhen(room: number, { takenFlag, roomFlag }: Pick<ItemArea, 'takenFlag' | 'roomFlag'>): Condition | undefined {
    if (takenFlag !== 0) return { bit: { set: TAKEN_SET, ...flagBit(takenFlag) } };
    return roomFlag === 0 ? undefined : { bit: { set: roomTakenSet(room), ...flagBit(roomFlag) } };
}

const wayId = (i: number): string => `way_${i}`;

/** A way out: where it goes is told once that room has been entered. */
function doorPin(door: DoorArea, i: number): MapLandmark {
    const to = findRoom(door.to);
    const pin: MapLandmark = { id: wayId(i), label: 'Way out', world: placed(door.at), kind: 'exit', category: PIN_CATEGORIES.ways };
    return to ? { ...pin, opensPlace: roomId(to.no), holds: `Leads to: ${to.name}.`, holdsRevealWhen: { flag: enteredFlag(to.no) } } : pin;
}

type Spot = readonly [x: number, z: number];
const nearest = ([x, z]: Spot, spots: readonly Spot[]): number => spots.reduce((least, s) => Math.min(least, Math.hypot(s[0] - x, s[1] - z)), Infinity);

/** The ways out nobody walks to, by their pins: `ground` is where he walks, `arrivals` where other rooms put him. */
export function waysOutOfReach(doors: readonly Pick<DoorArea, 'at'>[], ground: readonly Spot[], arrivals: readonly Point3[]): ReadonlySet<string> {
    const onMap = (p: Point3): Spot => {
        const [x, , z] = toMap(p);
        return [x, z];
    };
    const comesIn = arrivals.map(onMap);
    return new Set(doors.flatMap(({ at }, i) => (nearest(onMap(at), ground) > OUT_OF_REACH && nearest(onMap(at), comesIn) > COMES_IN_BESIDE ? [wayId(i)] : [])));
}

function itemPins(room: number, items: readonly ItemArea[], names: readonly string[]): MapLandmark[] {
    const seen = new Set<string>();
    const itemsAt = (p: Point3): number => new Set(items.filter(i => i.stands.join() === p.join()).map(i => i.item)).size;
    const piles = items.filter(i => itemsAt(i.stands) >= PARKED).map(i => i.stands);
    const isParked = ([x, , z]: Point3): boolean => piles.some(p => Math.hypot(p[0] - x, p[2] - z) <= BESIDE_PARKED);
    return items.flatMap((area): MapLandmark[] => {
        const name = names[area.item];
        const spot = `${area.item}@${area.stands.join()}`;
        /* a number with no name stands for "something", which the game draws lots for when it is found */
        if (HELD_BACK(area.stands) || isParked(area.stands) || !name || seen.has(spot)) return [];
        /* some spots are listed again for each time the game may fill them */
        seen.add(spot);
        const taken = takenWhen(room, area);
        return [
            {
                id: `item_${area.no}`,
                label: name,
                world: placed(area.stands),
                kind: 'poi',
                ...categoryOf(area.item),
                ...(taken ? { collectedBy: taken } : {}),
                ...(area.shotDown ? { context: 'Out of reach: shoot it down.' } : {}),
            },
        ];
    });
}

export interface RoomThings {
    readonly areas: readonly RoomArea[];
    readonly furniture: readonly Furniture[];
    /** where a merchant stands in the room, over the game's lists of who is about */
    readonly merchants: readonly Point3[];
    readonly bosses: readonly { readonly boss: Boss; readonly at: Point3 }[];
    readonly itemNames: readonly string[];
}

/** A big fight: "?" until it is before him in that room, and done once the game has it beaten. Of a kind he meets more
 * than once, having met one says nothing of the next. */
const fightPin = ({ boss, at }: RoomThings['bosses'][number]): MapLandmark => ({
    id: bossPin(boss.id),
    label: foeNamed(boss.foe).name,
    world: placed(at),
    kind: 'poi',
    category: PIN_CATEGORIES.bosses,
    revealWhen: { any: [{ all: [{ at: roomId(boss.room) }, { flag: facingFlag(boss.foe) }] }, ...(BOSSES.filter(b => b.foe === boss.foe).length === 1 ? [foeNamed(boss.foe).met] : []), isBeaten(boss)] },
    collectedBy: isBeaten(boss),
});

export function roomPins(room: number, { areas, furniture, merchants, bosses, itemNames }: RoomThings): MapLandmark[] {
    const spots = (kind: RoomArea['kind']) => areas.filter(a => a.kind === kind);
    return [
        ...areas.filter(a => a.kind === 'door').map(doorPin),
        ...spots('typewriter').map((a, i): MapLandmark => ({ id: `typewriter_${i}`, label: 'Typewriter', world: placed(a.at), kind: 'poi', category: PIN_CATEGORIES.typewriters, spoilerFree: true })),
        ...spots('ladder').map((a, i): MapLandmark => ({ id: `ladder_${i}`, label: 'Ladder', world: placed(a.at), kind: 'poi', category: PIN_CATEGORIES.ladders, spoilerFree: true })),
        ...merchants.slice(0, 1).map((p): MapLandmark => ({ id: 'merchant', label: 'Merchant', world: placed(p), kind: 'npc', category: PIN_CATEGORIES.merchant })),
        ...bosses.map(fightPin),
        ...furniture
            .filter(f => f.model === MEDALLION)
            .map((f): MapLandmark => ({ id: `medallion_${f.no}`, label: 'Blue medallion', world: placed(f.at), kind: 'poi', category: PIN_CATEGORIES.medallions, collectedBy: { bit: { set: furnitureSet(room), ...shotBit(f.no) } } })),
        ...itemPins(room, areas.filter(a => a.kind === 'item'), itemNames),
    ];
}
