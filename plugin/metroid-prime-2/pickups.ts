/*! Derived from PrimeDecomp/echoes (CC0-1.0): what a memory relay is and what sets it, from its CScriptMailbox and CWorldState; the ids are the US disc's own */
import { guardNotNull, type Condition } from '@mabelguide/sdk';
import { areaBit, packBits, withoutLayer } from '../metroid/area-bits.js';
import { PRIME2_DARK_AMMO, PRIME2_ENERGY_TANKS, PRIME2_KEYS, PRIME2_LIGHT_AMMO, PRIME2_MISSILES, PRIME2_POWER_BOMBS, PRIME2_SKY_KEYS, PRIME2_UPGRADES, type Prime2Item } from './items.js';
import { PRIME2_WORLD_IDS, type Prime2WorldId } from './worlds.js';

/*
 * Every pickup that adds to what Samus can hold, by the ids the disc gives it: its room, its
 * object, the item and the memory relay that takes it out of its room for good. Ids alone, checked
 * against the player's disc (tools/disc.test.ts); where each lies is read there.
 */
export interface Prime2Pickup {
    readonly room: number;
    readonly object: number;
    readonly item: number;
    readonly relay: number;
}

const pickup = (room: number, object: number, item: number, relay: number): Prime2Pickup => ({ room, object, item, relay });

export const PRIME2_PICKUPS: Readonly<Record<Prime2WorldId, readonly Prime2Pickup[]>> = {
    'temple-grounds': [
        pickup(6, 0x18060234, 44, 0x18060235),
        pickup(7, 0x70057, 26, 0x7005a),
        pickup(17, 0x1011013b, 44, 0x1011013a),
        pickup(20, 0x14008d, 44, 0x14008e),
        pickup(22, 0x1600cb, 42, 0x1600cc),
        pickup(24, 0x1800b4, 44, 0x1800d5),
        pickup(25, 0x1900a4, 44, 0x190056),
        pickup(29, 0x1d00f7, 6, 0x1d00f6),
        pickup(31, 0x1f011a, 43, 0x1f010b),
        pickup(33, 0x21001c, 42, 0x210011),
        pickup(34, 0x22004f, 44, 0x22005b),
        pickup(35, 0x230080, 105, 0x230081),
        pickup(39, 0x270139, 44, 0x27013c),
        pickup(43, 0x242b01ec, 44, 0x242b01ee),
        pickup(43, 0x2c2b0324, 44, 0x2c2b00a3),
        pickup(46, 0xc2e0030, 106, 0xc2e002f),
        pickup(48, 0x300026, 42, 0x300028),
        pickup(55, 0x3700cb, 45, 0x3700cd),
        pickup(55, 0x3700d7, 46, 0x3700cd),
        pickup(59, 0x3b00d6, 44, 0x3b0123),
        pickup(62, 0x3e0022, 104, 0x3e002c),
    ],
    'great-temple': [
        pickup(1, 0x10099, 44, 0x10097),
        pickup(5, 0x500cf, 44, 0x500dd),
        pickup(7, 0x200702c7, 14, 0x200702c6),
    ],
    'agon-wastes': [
        pickup(2, 0x20180, 42, 0x201a7),
        pickup(6, 0x6001f, 42, 0x60004),
        pickup(8, 0x80117, 5, 0x80122),
        pickup(9, 0x9005b, 44, 0x9005c),
        pickup(10, 0xa0228, 44, 0xa0226),
        pickup(13, 0xd0014, 44, 0xd0017),
        pickup(14, 0xe009e, 44, 0xe009f),
        pickup(15, 0xf002a, 44, 0xf0028),
        pickup(16, 0x1000e8, 42, 0x1000ea),
        pickup(20, 0x14007c, 44, 0x14007b),
        pickup(23, 0x170014, 44, 0x170017),
        pickup(24, 0x18019e, 44, 0x18019d),
        pickup(25, 0x190003, 24, 0x190002),
        pickup(26, 0x81a0074, 18, 0x81a0076),
        pickup(27, 0x1b0120, 32, 0x1b011f),
        pickup(29, 0x1d0223, 46, 0x1d022b),
        pickup(29, 0x1d022c, 45, 0x1d022b),
        pickup(31, 0x1f004c, 44, 0x1f0046),
        pickup(35, 0x230074, 43, 0x230072),
        pickup(36, 0x28240265, 13, 0x28240259),
        pickup(38, 0x2601de, 34, 0x2601e8),
        pickup(38, 0x1826023e, 29, 0x18260231),
        pickup(40, 0x28007d, 44, 0x28007e),
        pickup(42, 0x2a011e, 44, 0x2a0142),
        pickup(46, 0x102e0083, 44, 0x102e0082),
        pickup(50, 0x320283, 33, 0x320285),
        pickup(51, 0x330034, 44, 0x330035),
        pickup(52, 0x3400c1, 1, 0x3400c2),
        pickup(53, 0x143500b5, 30, 0x143500b7),
        pickup(61, 0x3d0038, 44, 0x3d003a),
        pickup(62, 0x3e0055, 43, 0x3e002d),
        pickup(65, 0x4100a6, 42, 0x4100a4),
        pickup(67, 0x430061, 2, 0x430055),
        pickup(69, 0x45006b, 44, 0x45006c),
        pickup(71, 0x47009e, 7, 0x470093),
    ],
    'torvus-bog': [
        pickup(2, 0x2004b, 44, 0x20052),
        pickup(4, 0x400e0, 44, 0x40111),
        pickup(5, 0x50032, 44, 0x50031),
        pickup(7, 0x70163, 44, 0x70164),
        pickup(9, 0x90113, 43, 0x90114),
        pickup(10, 0xa002f, 46, 0xa0031),
        pickup(10, 0xa003b, 45, 0xa0031),
        pickup(11, 0xb00d6, 44, 0xb00cb),
        pickup(12, 0xc0051, 44, 0xc0046),
        pickup(15, 0xf00c7, 31, 0xf00c6),
        pickup(16, 0x1001b6, 37, 0x1001b5),
        pickup(17, 0x110076, 42, 0x110078),
        pickup(19, 0x130086, 42, 0x130084),
        pickup(21, 0x1500b7, 43, 0x1500b8),
        pickup(24, 0x180032, 44, 0x180027),
        pickup(27, 0x1b02dc, 4, 0x1b02e8),
        pickup(28, 0x1c006c, 16, 0x1c006a),
        pickup(28, 0x1c0157, 35, 0x1c0158),
        pickup(30, 0x1e0083, 44, 0x1e0084),
        pickup(31, 0x1f0026, 42, 0x1f0025),
        pickup(32, 0x382000b3, 10, 0x382000a8),
        pickup(38, 0x260011, 42, 0x260033),
        pickup(40, 0x2800c7, 44, 0x2800e8),
        pickup(53, 0x3500f0, 36, 0x3500ef),
        pickup(54, 0x3600ad, 44, 0x3600ae),
        pickup(55, 0x37017b, 44, 0x37017a),
        pickup(59, 0xc3b022f, 23, 0xc3b01f1),
        pickup(60, 0x3c00e1, 44, 0x3c00d7),
        pickup(60, 0x83c0217, 43, 0x83c0219),
        pickup(61, 0x3d0032, 44, 0x3d0028),
        pickup(63, 0x3f005b, 42, 0x3f005c),
        pickup(65, 0x410126, 101, 0x41011b),
        pickup(66, 0x420040, 25, 0x42003f),
        pickup(67, 0x430017, 44, 0x430018),
    ],
    'sanctuary-fortress': [
        pickup(2, 0x200e2, 43, 0x200e0),
        pickup(5, 0x50063, 42, 0x50091),
        pickup(8, 0x80163, 43, 0x80161),
        pickup(9, 0x900ca, 44, 0x900c9),
        pickup(10, 0xa0045, 44, 0xa0047),
        pickup(11, 0xb019f, 44, 0xb01a0),
        pickup(15, 0xf0159, 38, 0xf0164),
        pickup(16, 0x1000a9, 44, 0x1000b4),
        pickup(20, 0x1402ae, 17, 0x14004c),
        pickup(20, 0x1404b6, 44, 0x1404b5),
        pickup(21, 0x150034, 44, 0x150031),
        pickup(24, 0x180176, 46, 0x180230),
        pickup(24, 0x18017e, 45, 0x180230),
        pickup(30, 0x141e0194, 103, 0x141e01a0),
        pickup(32, 0x2000d3, 44, 0x2000d2),
        pickup(33, 0x21001f, 42, 0x21002a),
        pickup(35, 0x230082, 40, 0x23008c),
        pickup(35, 0x230043, 44, 0x230046),
        pickup(36, 0x8240088, 43, 0x8240086),
        pickup(44, 0x2c0067, 27, 0x2c006a),
        pickup(46, 0x2e0097, 44, 0x2e0079),
        pickup(50, 0x32010b, 39, 0x32010a),
        pickup(53, 0x14350117, 3, 0x14350212),
        pickup(59, 0x103b0167, 102, 0x103b0152),
        pickup(65, 0x4100a7, 11, 0x4100b3),
    ],
};

/** Layers of a room's script that a game never switches on, with keys left over in them. */
export const PRIME2_SPARE_KEYS: ReadonlyArray<{ readonly world: Prime2WorldId; readonly room: number; readonly layer: number }> = [
    { world: 'temple-grounds', room: 42, layer: 3 },
    { world: 'agon-wastes', room: 36, layer: 2 },
];

/** The flag set of a world's pickups, a bit each in the table's order. */
export const pickupSet = (worldId: Prime2WorldId): string => `pickups.${worldId}`;

/** A world's pickups as its flag set's bytes: a bit is set once the pickup's relay is. */
export function pickupBytes(worldId: Prime2WorldId, relays: readonly number[]): number[] {
    const set = new Set(relays.map(withoutLayer));
    return packBits(PRIME2_PICKUPS[worldId].map(p => set.has(withoutLayer(p.relay))));
}

/** Its pin's and its row's id. */
export const pickupId = (p: Pick<Prime2Pickup, 'object'>): string => `pickup-${p.object.toString(16)}`;

export type PickupKind = 'missiles' | 'energy-tanks' | 'power-bombs' | 'beam-ammo' | 'temple-keys' | 'sky-temple-keys' | 'upgrades';

const ITEMS = [...PRIME2_UPGRADES, ...PRIME2_KEYS];
function itemOf(no: number): Prime2Item {
    const found = ITEMS.find(i => i.no === no);
    guardNotNull(found, () => `metroid-prime-2: item ${no} has no name`);
    return found;
}

/* the first of each is the thing itself, not an expansion of it: the Missile Launcher and the
 * Power Bomb, by their object */
const FIRST_OF_ITS_KIND: ReadonlySet<number> = new Set([0x242b01ec, 0x83c0217]);

export interface PickupNaming {
    readonly kind: PickupKind;
    readonly name: string;
    /** the catalogue item it is, for one Samus holds or doesn't */
    readonly itemId?: string;
}

function keyKind(no: number): 'temple-keys' | 'sky-temple-keys' | undefined {
    if (!PRIME2_KEYS.some(k => k.no === no)) return undefined;
    return PRIME2_SKY_KEYS.some(k => k.no === no) ? 'sky-temple-keys' : 'temple-keys';
}

/** What a pickup is called and which list it is on. */
export function namePickup(p: Prime2Pickup): PickupNaming {
    if (p.item === PRIME2_ENERGY_TANKS) return { kind: 'energy-tanks', name: 'Energy Tank' };
    if (p.item === PRIME2_DARK_AMMO) return { kind: 'beam-ammo', name: 'Beam Ammo Expansion' };
    if (!FIRST_OF_ITS_KIND.has(p.object)) {
        if (p.item === PRIME2_MISSILES) return { kind: 'missiles', name: 'Missile Expansion' };
        if (p.item === PRIME2_POWER_BOMBS) return { kind: 'power-bombs', name: 'Power Bomb Expansion' };
    }
    const { id, name } = itemOf(p.item);
    return { kind: keyKind(p.item) ?? 'upgrades', name, itemId: id };
}

/**
 * The pickups a player sees: a Beam Ammo Expansion is two objects, one of each ammo, taken out by
 * one relay, and is one pin and one of its count, by its dark half.
 */
export const pickupsIn = (worldId: Prime2WorldId): readonly Prime2Pickup[] => PRIME2_PICKUPS[worldId].filter(p => p.item !== PRIME2_LIGHT_AMMO);

/** Taken: the game set its relay. */
export function takenWhen(worldId: Prime2WorldId, p: Prime2Pickup): Condition {
    return { bit: { set: pickupSet(worldId), ...areaBit(PRIME2_PICKUPS[worldId].indexOf(p)) } };
}

/** How many of a kind there are. */
export const pickupsOf = (kind: PickupKind): number => PRIME2_WORLD_IDS.flatMap(pickupsIn).filter(p => namePickup(p).kind === kind).length;
