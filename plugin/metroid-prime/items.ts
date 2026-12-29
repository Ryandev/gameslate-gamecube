/*! Derived from PrimeDecomp/prime (CC0-1.0): the item ids of CPlayerState::EItemType */

/*
 * CPlayerState's power-ups by id: 41 of {amount, capacity}. An upgrade is held when its capacity
 * is above 0. Fusion's suit and the scan-only and unused ids have no row here.
 */
export const PRIME_MISSILES = 4;
export const PRIME_POWER_BOMBS = 7;
export const PRIME_ENERGY_TANKS = 24;

export interface PrimeItem {
    readonly no: number;
    readonly id: string;
    readonly name: string;
}

const item = (no: number, name: string): PrimeItem => ({ no, id: name.toLowerCase().replaceAll(' ', '-'), name });

export const PRIME_UPGRADES: readonly PrimeItem[] = [
    item(0, 'Power Beam'),
    item(1, 'Ice Beam'),
    item(2, 'Wave Beam'),
    item(3, 'Plasma Beam'),
    item(PRIME_MISSILES, 'Missile Launcher'),
    item(5, 'Scan Visor'),
    item(6, 'Morph Ball Bomb'),
    item(PRIME_POWER_BOMBS, 'Power Bomb'),
    item(8, 'Flamethrower'),
    item(9, 'Thermal Visor'),
    item(10, 'Charge Beam'),
    item(11, 'Super Missile'),
    item(12, 'Grapple Beam'),
    item(13, 'X-Ray Visor'),
    item(14, 'Ice Spreader'),
    item(15, 'Space Jump Boots'),
    item(16, 'Morph Ball'),
    item(17, 'Combat Visor'),
    item(18, 'Boost Ball'),
    item(19, 'Spider Ball'),
    item(20, 'Power Suit'),
    item(21, 'Gravity Suit'),
    item(22, 'Varia Suit'),
    item(23, 'Phazon Suit'),
    item(28, 'Wavebuster'),
];

export const PRIME_ARTIFACTS: readonly PrimeItem[] = [
    'Truth',
    'Strength',
    'Elder',
    'Wild',
    'Lifegiver',
    'Warrior',
    'Chozo',
    'Nature',
    'Sun',
    'World',
    'Spirit',
    'Newborn',
].map((name, i) => item(29 + i, `Artifact of ${name}`));
