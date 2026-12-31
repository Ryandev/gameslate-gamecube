import type { AssetOutput, CollectibleEntry, Condition, MapLandmark } from '@mabelguide/sdk';
import { COOKED, flagSet, SHINE_SPRITE_FLAGS, STAR_PIECE_FLAGS } from '../flags.js';
import { reachedWhen } from '../guide/reached.js';
import { FIRST_DISH, ITEMS } from '../items.js';
import type { Room } from '../rooms.js';
import type { ItemText } from './names.js';
import { PIN_CATEGORIES } from '../pin-categories.js';

/*
 * The checklists, made on the player's PC: the Star Pieces and Shine Sprites from the rooms' own
 * scripts, with those a person or a shelf gives, which no script puts at a place; and the dishes,
 * whose recipes the disc's own menu tells.
 */
export const LISTS = 'lists';

interface Given {
    readonly flag: number;
    readonly room: string;
    readonly where: string;
}

/* read in the scripts of the people and the furniture that give them */
export const GIVEN_STAR_PIECES: readonly Given[] = [
    { flag: 5625, room: 'tou_05', where: 'In the other drawer of the desk.' },
    { flag: 5650, room: 'rsh_03', where: 'The cook’s thanks when you bring back his Galley Pot.' },
    { flag: 5651, room: 'rsh_03', where: 'The waitress’s thanks for her Shell Earrings, which turn up when the thief is caught. Say yes when she asks for help.' },
    { flag: 5652, room: 'rsh_04', where: 'On the shelf of one of the cabins.' },
    { flag: 5665, room: 'aji_03', where: 'A prize of the crane game: put the Cog in, get the three switches right and play.' },
];
export const GIVEN_SHINES: readonly Given[] = [{ flag: 5560, room: 'rsh_04', where: 'The birthday boy’s thanks for the engineer’s autograph.' }];

export interface RoomPins {
    readonly room: Room;
    readonly pins: readonly MapLandmark[];
}

/** Told once the story has been in the room, or the thing itself is found. */
function toldWhen(room: string, found: Condition): Condition {
    const reached = reachedWhen(room);
    return reached ? { any: [reached, found] } : found;
}

function row(id: string, room: Room, found: Condition, rest: Pick<CollectibleEntry, 'where' | 'pinId'>): CollectibleEntry {
    const [area = '', name = ''] = room.name.split(': ');
    return { id, name, locationName: area, locationId: room.id, collectedBy: found, revealWhen: toldWhen(room.id, found), ...rest };
}

const kindOf = (pin: MapLandmark): string => pin.context ?? (pin.holds ? `In a ${pin.label.toLowerCase()}.` : 'In plain sight.');

function found(rooms: readonly RoomPins[], category: string, given: readonly Given[]): CollectibleEntry[] {
    return rooms.flatMap(({ room, pins }) => [
        ...pins.flatMap(p => (p.category === category && p.collectedBy ? [row(`${room.id}-${p.id}`, room, p.collectedBy, { where: kindOf(p), pinId: p.id })] : [])),
        ...given.filter(g => g.room === room.id).map(g => row(`given-${g.flag}`, room, flagSet(g.flag), { where: g.where })),
    ]);
}

/** A dish and how the menu says it is made. */
function dish(items: readonly ItemText[]): CollectibleEntry[] {
    return ITEMS.filter(i => i.no >= FIRST_DISH).map(({ no, id, name }) => {
        const told = items[no]?.told ?? '';
        const made = told.slice(Math.max(0, told.search(/Made (by|when|with|from)/)));
        return { id, name, icon: id, ...(made === '' ? {} : { where: made }), collectedBy: flagSet(COOKED.first + no - FIRST_DISH) };
    });
}

export function buildLists(rooms: readonly RoomPins[], items: readonly ItemText[]): Record<string, CollectibleEntry[]> {
    return {
        'star-pieces': found(rooms, PIN_CATEGORIES.stars, GIVEN_STAR_PIECES),
        'shine-sprites': found(rooms, PIN_CATEGORIES.shines, GIVEN_SHINES),
        recipes: dish(items),
    };
}

/** Whether each list holds what the game counts. */
export const LIST_SIZES = { 'star-pieces': STAR_PIECE_FLAGS.count, 'shine-sprites': SHINE_SPRITE_FLAGS.count, recipes: COOKED.count } as const;

export const listsFile = (lists: Record<string, CollectibleEntry[]>): AssetOutput => ({ kind: 'notes', id: LISTS, json: JSON.stringify(lists) });

