/*! Derived from PrimeDecomp/echoes (CC0-1.0): the item ids of CPlayerState::EItemType */

/*
 * CPlayerState's power-ups by id: 109 of {amount, capacity, time left}. An upgrade is held when its
 * capacity is above 0. The multiplayer's own, the counters and the ids nothing gives have no row.
 */
export const PRIME2_ENERGY_TANKS = 0x2a;
export const PRIME2_POWER_BOMBS = 0x2b;
export const PRIME2_MISSILES = 0x2c;
export const PRIME2_DARK_AMMO = 0x2d;
export const PRIME2_LIGHT_AMMO = 0x2e;

export interface Prime2Item {
    readonly no: number;
    readonly id: string;
    readonly name: string;
}

const item = (no: number, name: string): Prime2Item => ({ no, id: name.toLowerCase().replaceAll(' ', '-'), name });

export const PRIME2_UPGRADES: readonly Prime2Item[] = [
    item(0x00, 'Power Beam'),
    item(0x01, 'Dark Beam'),
    item(0x02, 'Light Beam'),
    item(0x03, 'Annihilator Beam'),
    item(0x04, 'Super Missile'),
    item(0x05, 'Darkburst'),
    item(0x06, 'Sunburst'),
    item(0x07, 'Sonic Boom'),
    item(0x08, 'Combat Visor'),
    item(0x09, 'Scan Visor'),
    item(0x0a, 'Dark Visor'),
    item(0x0b, 'Echo Visor'),
    item(0x0c, 'Varia Suit'),
    item(0x0d, 'Dark Suit'),
    item(0x0e, 'Light Suit'),
    item(0x0f, 'Morph Ball'),
    item(0x10, 'Boost Ball'),
    item(0x11, 'Spider Ball'),
    item(0x12, 'Morph Ball Bomb'),
    item(0x16, 'Charge Beam'),
    item(0x17, 'Grapple Beam'),
    item(0x18, 'Space Jump Boots'),
    item(0x19, 'Gravity Boost'),
    item(0x1a, 'Seeker Launcher'),
    item(0x1b, 'Screw Attack'),
    item(PRIME2_POWER_BOMBS, 'Power Bomb'),
    item(PRIME2_MISSILES, 'Missile Launcher'),
    item(0x61, 'Violet Translator'),
    item(0x62, 'Amber Translator'),
    item(0x63, 'Emerald Translator'),
    item(0x64, 'Cobalt Translator'),
    item(0x6b, 'Energy Transfer Module'),
];

const keys = (temple: string, ids: readonly number[]): Prime2Item[] => ids.map((no, i) => item(no, `${temple} Key ${i + 1}`));

/** Three open each dark temple, and nine the way to the last one. */
export const PRIME2_SKY_KEYS = keys('Sky Temple', [0x1d, 0x1e, 0x1f, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a]);
export const PRIME2_KEYS: readonly Prime2Item[] = [...keys('Dark Agon', [0x20, 0x21, 0x22]), ...keys('Dark Torvus', [0x23, 0x24, 0x25]), ...keys('Ing Hive', [0x26, 0x27, 0x28]), ...PRIME2_SKY_KEYS];
