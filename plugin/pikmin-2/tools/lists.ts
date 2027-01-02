/* The disc's own lists of things, in words. */

const PELLETS = 'user/Abe/Pellet/us';
export const TREASURE_LIST = `${PELLETS}/otakara_config.txt`;
export const ITEM_LIST = `${PELLETS}/item_config.txt`;
export const BODY_LIST = `${PELLETS}/carcass_config.txt`;

/** Words of the game's own files: names in Japanese stand only in comments, which nobody reads. */
export const textOf = (bytes: Uint8Array): string => Array.from(bytes, b => String.fromCharCode(b)).join('');
