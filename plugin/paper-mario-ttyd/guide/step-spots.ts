/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): what the rooms' scripts call those they set up (rels/) */
/*
 * Where each step of the story is, by what the game's own files call it there: a way out, somebody, a thing
 * the room's scripts put down, or a shape of the room. Where that lies is read from the player's disc as
 * the maps are built (tools/step-pins.ts); no place is written down here.
 */
export type Spot =
    /** the way out that leads to this room */
    | { readonly way: string }
    /** somebody, by the game's own name for them: its bytes in hex */
    | { readonly who: string }
    /** a switch, a chest, a lock, a block or an item, by its name in the scripts */
    | { readonly thing: string }
    /** a shape of the room, drawn or walked on, by its name in the map file */
    | { readonly shape: string }
    /** the middle of the room: for a fight or a scene that fills it */
    | 'middle';

export const way = (room: string): Spot => ({ way: room });
export const thing = (name: string): Spot => ({ thing: name });
export const shape = (name: string): Spot => ({ shape: name });
export const MIDDLE: Spot = 'middle';

/** by their name's bytes */
export const who = (name: string): Spot => ({ who: name });
export const KROOP = who('91ba92b7');
export const GATEKEEPER = who('96e594d4836d8352836d8352');
export const FRANKLY = who('834e838a836e834a835a');
export const KOOPS = who('836d8352835e838d8345');
export const BONES_LEADER = who('838a815b835f815b');
export const LETTER_BONES = who('838a83608383815b8368');
export const FORTRESS_GUARD = who('8356839383478382839331');
export const PUNI_ELDER = who('8376836a91b092b79856');
export const ZESS = who('836983938356815b');
export const DON = who('837d837483428341837b8358');
export const FRANCESCA = who('8382836a815b');
export const BLIMP_GUIDE = who('94f28d7391448c5788f5');
export const EGG = who('82bd82dc82b2');
export const BARKEEP = who('8ef08fea93588ee5');
export const OFFICE_CHIEF = who('83568385838a8387815b');
export const DARKLY = who('834e8389834b838a82b382f1');
export const VIVIAN = who('8372837283418393');
export const FLAVIO = who('837d838b8352');
export const BOBBERY = who('83548393835f815b8358');
export const PODLEY = who('837d8358835e815b');
export const TRAIN_CLERK = who('897788f5');
export const CONDUCTOR = who('8ed48fb6');
export const COOK = who('83528362834e');
export const DETECTIVE = who('837c838f8393925492e3');
export const BIRTHDAY_BOY = who('83528369838a834c8393');
export const ENGINEER = who('895e935d8ee8');
export const CABIN_GHOST = who('82e482a482ea82a2');
export const BUSINESSMAN = who('83548389838a815b837d8393');
/* mayors share a name */
export const FAHR_MAYOR = KROOP;
export const GOLDBOB = who('8369838a834c839383708370');
export const DARK_BONES = who('8d95834a838d8393');
export const SLEEPER = who('837b8393836f836f');
