import type { Bytes } from '@mabelguide/sdk';
import type { Vec3 } from '../cursor.js';

/* What the drawing of a room needs of its file, and where the two games' files differ. */

export interface RoomFormat {
    /** bytes of a material between its vertex list and its colours: its group, and the second game's masks */
    readonly groupBytes: number;
    /** sections after each model that aren't shapes */
    readonly afterModel: number;
    /** what a triangle of a collision is, by its material's bits: 64 of them in the second game, 32 in the first */
    readonly collision: {
        readonly materialBytes: 4 | 8;
        /** whether a list of half words, which nothing here needs, comes before the points */
        readonly hasExtraList: boolean;
        /** whether it holds Samus */
        readonly holds: (low: number, high: number) => boolean;
        /** whether its corners run the other way round */
        readonly isFlipped: (low: number, high: number) => boolean;
    };
}

export interface RoomFile {
    readonly format: RoomFormat;
    /** how many models its shapes are in */
    readonly models: number;
    /** the sections of what stops her and of its lamps; its materials are the first section, its models next */
    readonly collision: number;
    readonly lamps: number;
    /** One section's bytes. Asked for in order, each part of the file is read once. */
    section(index: number): Bytes;
}

/** What holds her at a thing: a file of its own, a box from corner to corner in the world, or the box its shapes just fit in. */
export type ThingCollision = { readonly file: number } | { readonly from: Vec3; readonly to: Vec3 } | 'bounds';

/** A thing a room's script places, and where. */
export interface PlacedThing {
    readonly model: number;
    /** none for one she goes through */
    readonly collision: ThingCollision | undefined;
    readonly at: Vec3;
    /** degrees about each axis, x first */
    readonly turn: Vec3;
    readonly size: Vec3;
}

/** A room as its game reads it: its file, and the things its script leaves standing in it for good. */
export interface RoomToRead {
    readonly open: () => RoomFile;
    readonly standing: () => readonly PlacedThing[];
    /** the middle of each doorway, in the world: the game's own map marks a door only where one shuts */
    readonly doorways: readonly Vec3[];
}
