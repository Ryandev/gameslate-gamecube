/* The pictures the disc has for what the player holds, by the ids the pack gives them; the pictures are built on the player's PC. */

export const ICON = {
    shine: 'shine', blueCoin: 'blue-coin', redCoin: 'red-coin', coin: 'coin', mario: 'mario',
    squirt: 'squirt-nozzle', hover: 'hover-nozzle', rocket: 'rocket-nozzle', turbo: 'turbo-nozzle',
} as const;
export type IconId = (typeof ICON)[keyof typeof ICON];

export const ICON_ARCHIVE = 'data/game_6.szs';
export const ICON_TEXTURES: Readonly<Record<IconId, string>> = {
    shine: 'shine_icon.bti',
    'blue-coin': 'bluecoin_icon.bti',
    'red-coin': 'redcoin_icon.bti',
    coin: 'coin_icon.bti',
    mario: 'mario_icon.bti',
    'squirt-nozzle': 'water_nozzle_01.bti',
    'hover-nozzle': 'water_nozzle_02.bti',
    'rocket-nozzle': 'water_nozzle_03.bti',
    'turbo-nozzle': 'water_nozzle_04.bti',
};

/** Yoshi, while Mario rides him, and his picture, which is drawn from his model (tools/creature-pictures.ts). */
export const YOSHI_ITEM = 'yoshi';

/** The picture on a person's page (tools/people-pictures.ts). */
export const personIcon = (id: string): string => `who-${id}`;

export const LOGO = 'game-logo';
export const LOGO_ARCHIVE = 'data/option.szs';
export const LOGO_TEXTURE = 'title_logo.bti';

/** What the Map draws for a pin: the same picture on a pale round plate, to stand out on dark water. */
export const PLATED: readonly IconId[] = [ICON.shine, ICON.blueCoin, ICON.redCoin, ICON.hover, ICON.rocket, ICON.turbo];
export const plateOf = (icon: IconId): string => `pin-${icon}`;
