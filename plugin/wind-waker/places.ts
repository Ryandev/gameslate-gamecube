import { TWW_SEA_ROOMS, TWW_STAGES } from './stages.js';

/*
 * Where Link is, as a registry location: one per place name (stages sharing a name, the Savage
 * Labyrinth's three, share a location), one per Great Sea sector (named for its island: sailing
 * near Outset Island and standing on it are one place), and `menus` for the title, the file
 * select and loads. plugin/registry/games/wind-waker/manifest.json lists the same ids and names
 * (places.test.ts).
 */

export interface TwwPlace {
    readonly id: string;
    readonly name: string;
}

export const TWW_MENUS: TwwPlace = { id: 'menus', name: 'Menus' };
/* the sea stage while it loads: its room is still the last stage's (the title's Outset sector in
 * run ww12) until Link's actor is placed */
export const TWW_SEA_LOADING: TwwPlace = { id: 'the-great-sea', name: 'The Great Sea' };
/* the stage the Great Sea is, whose rooms are its 49 sectors */
export const TWW_SEA_STAGE = 'sea';

export const placeId = (name: string): string =>
    name
        .toLowerCase()
        .replace(/'/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

const place = (name: string): TwwPlace => ({ id: placeId(name), name });

/** Every place the pack can report, by id. */
export const TWW_PLACES: ReadonlyMap<string, TwwPlace> = new Map(
    [
        TWW_MENUS,
        TWW_SEA_LOADING,
        ...Object.values(TWW_STAGES).map(place),
        ...TWW_SEA_ROOMS.map(name => place(name)),
    ].map(p => [p.id, p]),
);

/** Where a stage that's still loading is: the sea's sector isn't set yet. */
export function getLoadingPlace(stage: string, stayNo: number): TwwPlace {
    return stage === TWW_SEA_STAGE ? TWW_SEA_LOADING : getPlace(stage, stayNo);
}

/**
 * The place a stage (and, on the Great Sea, the sector Link is in) names; throws on a stage the
 * table doesn't list or a sector past the sea's 49: the read or the table is wrong.
 */
export function getPlace(stage: string, stayNo: number): TwwPlace {
    if (stage === TWW_SEA_STAGE) {
        const name = stayNo >= 1 ? TWW_SEA_ROOMS[stayNo - 1] : undefined;
        if (name === undefined) throw new Error(`wind-waker: the Great Sea has no room ${stayNo}`);
        return place(name);
    }
    const name = Object.hasOwn(TWW_STAGES, stage) ? TWW_STAGES[stage] : undefined;
    if (name === undefined) throw new Error(`wind-waker: stage "${stage}" is in no place`);
    return place(name);
}

/** The stages that share a stage's place, in the table's order: the Savage Labyrinth's three; a
 * stage alone in its place, or the sea, shares it with none. Throws on a stage the table lacks. */
export function stagesSharingPlace(stage: string): readonly string[] {
    if (stage === TWW_SEA_STAGE) return [];
    const name = Object.hasOwn(TWW_STAGES, stage) ? TWW_STAGES[stage] : undefined;
    if (name === undefined) throw new Error(`wind-waker: stage "${stage}" is in no place`);
    const parts = Object.keys(TWW_STAGES).filter(s => TWW_STAGES[s] === name);
    return parts.length > 1 ? parts : [];
}

/* a part's rooms in a shared place's map: part k's room r is k × this + r; a room past it throws
 * (mapRoomId), and the disc test builds every room of the parts through it */
export const SHARED_PLACE_ROOM_STRIDE = 100;

/**
 * The room the map knows a stage's room by. A stage alone in its place keeps the game's number.
 * Stages sharing a place (the Savage Labyrinth's three) repeat each other's room numbers, so one
 * map tells them apart by the stage: part k (from 1, in the table's order) numbers its rooms from
 * k × 100. Throws on a room outside the stride: the read or the stride is wrong.
 */
export function mapRoomId(stage: string, room: number): number {
    const parts = stagesSharingPlace(stage);
    if (!parts.length) return room;
    if (!Number.isInteger(room) || room < 0 || room >= SHARED_PLACE_ROOM_STRIDE)
        throw new Error(`wind-waker: ${stage}'s room ${room} is outside 0..${SHARED_PLACE_ROOM_STRIDE - 1}`);
    return (parts.indexOf(stage) + 1) * SHARED_PLACE_ROOM_STRIDE + room;
}
