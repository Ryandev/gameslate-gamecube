/*! Derived from PrimeDecomp/prime (CC0-1.0): what a memory relay is and what sets it, from its CScriptMemoryRelay and CScriptMailbox */
import { guardNotNull, type Condition } from '@mabelguide/sdk';
import { PRIME_ARTIFACTS, PRIME_ENERGY_TANKS, PRIME_MISSILES, PRIME_POWER_BOMBS, PRIME_UPGRADES, type PrimeItem } from './items.js';
import { PRIME_WORLD_IDS, type PrimeWorldId } from './worlds.js';

/*
 * Every pickup that adds to what Samus can hold, by the ids the disc gives it: its room, its
 * object, the item and the memory relay that takes it out of its room for good. Taking one sets
 * several relays in some rooms (a door that opens, a fight that starts); its own is the one the
 * world's relay table has send the pickup itself "deactivate". Ids alone, checked against the
 * player's disc (tools/disc.test.ts); where each lies is read there (tools/pickup-pins.ts).
 */
export interface PrimePickup {
    readonly room: number;
    readonly object: number;
    readonly item: number;
    /** set together when it's taken; one, but for the Sunchamber's artifact, which has two */
    readonly relays: readonly number[];
}

const pickup = (room: number, object: number, item: number, relays: readonly number[]): PrimePickup => ({ room, object, item, relays });

/* A second Phazon Suit lies on another layer of its room, with no relay of its own: the suit's
 * row counts it by the suit (takenWhen). */
export const PHAZON_SUIT_SPARE = 0x41a04c5;
const PHAZON_SUIT = 23;

export const PRIME_PICKUPS: Readonly<Record<PrimeWorldId, readonly PrimePickup[]>> = {
    'space-pirate-frigate': [],
    'chozo-ruins': [
        pickup(2, 0x2012c, 4, [0x2012d]),
        pickup(2, 0x20131, 4, [0x20132]),
        pickup(2, 0x2006a, 4, [0x2006b]),
        pickup(2, 0x20156, 24, [0x20159]),
        pickup(8, 0x80076, 4, [0x80077]),
        pickup(9, 0x90024, 16, [0x90028]),
        pickup(9, 0x90068, 4, [0x90069]),
        pickup(9, 0x9006d, 4, [0x9006e]),
        pickup(11, 0xb003d, 4, [0xb003e]),
        pickup(12, 0xc0026, 24, [0xc002d]),
        pickup(16, 0x100062, 4, [0x100004]),
        pickup(18, 0x120003, 4, [0x120004]),
        pickup(20, 0x1400ed, 7, [0x1400ee]),
        pickup(21, 0x150335, 28, [0x150336]),
        pickup(27, 0x1b0019, 33, [0x1b001a]),
        pickup(28, 0x1c0024, 4, [0x1c002f]),
        pickup(28, 0x1c0054, 4, [0x1c0061]),
        pickup(30, 0x1e0172, 24, [0x1e0173]),
        pickup(32, 0x200057, 4, [0x200058]),
        pickup(36, 0x2401dc, 4, [0x2401dd]),
        pickup(37, 0x2528ee, 22, [0x2528ef]),
        pickup(37, 0x18252f7d, 32, [0x18252f7e, 0x18253094]),
        pickup(38, 0x260008, 4, [0x260009]),
        pickup(41, 0x290085, 10, [0x290086]),
        pickup(41, 0x2927e6, 4, [0x2927e7]),
        pickup(45, 0x2d0022, 4, [0x2d0023]),
        pickup(45, 0x2d00ad, 4, [0x2d00ae]),
        pickup(48, 0x300036, 4, [0x300037]),
        pickup(48, 0x30278a, 6, [0x30278b]),
        pickup(49, 0x31005e, 4, [0x310063]),
        pickup(49, 0x31000a, 24, [0x31000c]),
        pickup(52, 0x3402de, 24, [0x3402df]),
        pickup(53, 0x3502c8, 4, [0x3502c9]),
        pickup(57, 0x390003, 38, [0x390004]),
        pickup(61, 0x3d0003, 1, [0x3d0004]),
    ],
    'phendrana-drifts': [
        pickup(2, 0x2016e, 4, [0x2016f]),
        pickup(2, 0x20176, 4, [0x20177]),
        pickup(8, 0x80257, 37, [0x80258]),
        pickup(9, 0x928ed, 7, [0x928ee]),
        pickup(10, 0xa00ab, 4, [0xa00ac]),
        pickup(10, 0xa0191, 4, [0xa0192]),
        pickup(14, 0xe0058, 2, [0xe0059]),
        pickup(15, 0xf022c, 24, [0xf022d]),
        pickup(16, 0x1000e1, 18, [0x1000e3]),
        pickup(24, 0x1801ca, 19, [0x1801cc]),
        pickup(25, 0x190513, 4, [0x190514]),
        pickup(27, 0x1b0011, 4, [0x1b0012]),
        pickup(30, 0x1e02f6, 11, [0x1e02f7]),
        pickup(31, 0x1f00a5, 24, [0x1f00a6]),
        pickup(39, 0x2704cf, 31, [0x2704d0]),
        pickup(40, 0x428011c, 9, [0x428011d]),
        pickup(41, 0x290187, 4, [0x290188]),
        pickup(51, 0x3303e0, 24, [0x3303e1]),
        pickup(51, 0x330411, 4, [0x330412]),
        pickup(53, 0x35001f, 21, [0x350021]),
        pickup(53, 0x35012c, 4, [0x35012d]),
        pickup(54, 0x3600a9, 39, [0x3600aa]),
        pickup(55, 0x370019, 7, [0x37001a]),
    ],
    'tallon-overworld': [
        pickup(0, 0x7e, 4, [0x85]),
        pickup(4, 0x40007, 15, [0x4000e]),
        pickup(8, 0x801fb, 4, [0x801fc]),
        pickup(13, 0xd00c6, 4, [0xd00c7]),
        pickup(15, 0xf0032, 4, [0xf00fe]),
        pickup(16, 0x41001d4, 29, [0x41001d5]),
        pickup(19, 0x130136, 4, [0x130137]),
        pickup(20, 0x140015, 4, [0x140016]),
        pickup(27, 0x1b0115, 24, [0x1b0116]),
        pickup(30, 0x1e02ec, 4, [0x1e02ed]),
        pickup(35, 0x230053, 24, [0x230054]),
        pickup(37, 0x25000d, 4, [0x25000e]),
        pickup(39, 0x270036, 4, [0x270037]),
        pickup(42, 0x2a0021, 13, [0x2a0022]),
        pickup(42, 0x2a0234, 35, [0x2a0235]),
    ],
    'phazon-mines': [
        pickup(2, 0x20233, 4, [0x20234]),
        pickup(5, 0x50187, 4, [0x50188]),
        pickup(9, 0x90003, 12, [0x90005]),
        pickup(12, 0xc0026, 8, [0xc0027]),
        pickup(13, 0xd0340, 34, [0xd0341]),
        pickup(13, 0xd04f1, 4, [0xd04f2]),
        pickup(15, 0xf008d, 4, [0xf008e]),
        pickup(18, 0x12010c, 24, [0x12010e]),
        pickup(19, 0x130766, 4, [0x130767]),
        pickup(22, 0x1600a7, 24, [0x1600a8]),
        pickup(26, 0x1a04b8, 23, [0x1a04b9]),
        pickup(27, 0x1b04b1, 7, [0x1b04b2]),
        pickup(31, 0x1f0205, 4, [0x1f0206]),
        pickup(32, 0x2005ea, 4, [0x2005eb]),
        pickup(36, 0x240127, 4, [0x240128]),
        pickup(39, 0x27007f, 40, [0x270080]),
        pickup(40, 0x280102, 4, [0x280103]),
    ],
    'magmoor-caverns': [
        pickup(4, 0x4287c, 36, [0x4287d]),
        pickup(6, 0x6010c, 4, [0x6010d]),
        pickup(8, 0x8000f, 4, [0x80010]),
        pickup(10, 0xa0006, 24, [0xa0044]),
        pickup(11, 0xb0037, 30, [0xb0038]),
        pickup(12, 0xc0028, 14, [0xc0029]),
        pickup(14, 0xe01da, 4, [0xe01db]),
        pickup(14, 0xe023f, 7, [0xe0240]),
        pickup(21, 0x15001f, 3, [0x150020]),
        pickup(23, 0x17028e, 24, [0x17028f]),
    ],
    'impact-crater': [],
};

/** The flag set of a world's pickups, a bit each in the table's order. */
export const pickupSet = (worldId: PrimeWorldId): string => `pickups.${worldId}`;

const BITS_PER_BYTE = 8;

/** A world's pickups as its flag set's bytes: a bit is set once any of the pickup's relays is. */
export function pickupBytes(worldId: PrimeWorldId, relays: readonly number[]): number[] {
    const set = new Set(relays);
    const list = PRIME_PICKUPS[worldId];
    return Array.from({ length: Math.ceil(list.length / BITS_PER_BYTE) }, (_, byte) =>
        list.slice(byte * BITS_PER_BYTE, (byte + 1) * BITS_PER_BYTE).reduce((bits, p, i) => bits | (p.relays.some(r => set.has(r)) ? 1 << i : 0), 0),
    );
}

/** When the pickup is taken, for its pin and its row alike. */
export function takenWhen(worldId: PrimeWorldId, p: PrimePickup): Condition {
    const no = PRIME_PICKUPS[worldId].indexOf(p);
    const bit: Condition = { bit: { set: pickupSet(worldId), index: Math.floor(no / BITS_PER_BYTE), mask: 1 << no % BITS_PER_BYTE } };
    return p.item === PHAZON_SUIT ? { any: [bit, { has: itemOf(PHAZON_SUIT).id }] } : bit;
}

/** Its pin's and its row's id. */
export const pickupId = (p: Pick<PrimePickup, 'object'>): string => `pickup-${p.object.toString(16)}`;

export type PickupKind = 'missiles' | 'energy-tanks' | 'power-bombs' | 'artifacts' | 'upgrades';

const ITEMS = [...PRIME_UPGRADES, ...PRIME_ARTIFACTS];
function itemOf(no: number): PrimeItem {
    const found = ITEMS.find(i => i.no === no);
    guardNotNull(found, `metroid-prime: item ${no} has no name`);
    return found;
}

/* the first of each is the thing itself, not an expansion of it: the Missile Launcher and the
 * Power Bomb, by their object */
const FIRST_OF_ITS_KIND: ReadonlySet<number> = new Set([0x2401dc, 0x1b04b1]);

export interface PickupNaming {
    readonly kind: PickupKind;
    readonly name: string;
    /** the catalogue item it is, for one Samus holds or doesn't */
    readonly itemId?: string;
}

/** What a pickup is called and which list it is on. */
export function namePickup(p: PrimePickup): PickupNaming {
    if (p.item === PRIME_ENERGY_TANKS) return { kind: 'energy-tanks', name: 'Energy Tank' };
    if (!FIRST_OF_ITS_KIND.has(p.object)) {
        if (p.item === PRIME_MISSILES) return { kind: 'missiles', name: 'Missile Expansion' };
        if (p.item === PRIME_POWER_BOMBS) return { kind: 'power-bombs', name: 'Power Bomb Expansion' };
    }
    const { id, name } = itemOf(p.item);
    return { kind: PRIME_ARTIFACTS.some(a => a.no === p.item) ? 'artifacts' : 'upgrades', name, itemId: id };
}

/** Every pickup with its world, in the tables' order. */
export const allPickups = (): Array<{ worldId: PrimeWorldId; pickup: PrimePickup }> =>
    PRIME_WORLD_IDS.flatMap(worldId => PRIME_PICKUPS[worldId].map(p => ({ worldId, pickup: p })));

/** How many of a kind there are. */
export const pickupsOf = (kind: PickupKind): number => allPickups().filter(p => namePickup(p.pickup).kind === kind).length;
