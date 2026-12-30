/*! Derived from zeldaret/tww (CC0-1.0): the menu icons' file names in res/Msg/itemicon.arc (d_item_data.cpp's item_texture_tbl and item_resource, d_menu_collect.cpp's triTex, symTex and wepTex) */

/*
 * The pictures the pause menu draws, by the icon ids the pack names: each one a texture in the
 * disc's `res/Msg/itemicon.arc`, named as the decomp's tables name them (ids commit, the
 * pictures are built on the player's PC). Several items share a picture in the game itself:
 * every song is drawn with the Wind Waker's baton, as Quest Status draws them, and water and forest
 * water's bottles are one picture in two files.
 */

import { BAG_ICON_TEXTURES } from './bags.js';

export const TWW_ICON_ARCHIVE = 'res/Msg/itemicon.arc';

/** the header's logo (theme.logo): the title screen's, built by `tools/logo.ts` */
export const TWW_LOGO_ICON = 'game-logo';

/** icon id → the texture's file name in the archive */
export const TWW_ICON_TEXTURES: Readonly<Record<string, string>> = {
    telescope: 'telescope.bti',
    sail: 'sail_00.bti',
    'wind-waker': 'baton.bti',
    'grappling-hook': 'rope.bti',
    'spoils-bag': 'coverofbeast.bti',
    boomerang: 'boomerang.bti',
    'deku-leaf': 'fan.bti',
    'tingle-tuner': 'whistle.bti',
    'picto-box': 'camera.bti',
    'deluxe-picto-box': 'camera_2.bti',
    'iron-boots': 'boots_00.bti',
    'magic-armor': 'shield_02.bti',
    'bait-bag': 'coverofbait.bti',
    bow: 'bow_01.bti',
    'magic-arrows': 'arrow_power_01.bti',
    'light-arrows': 'arrow_power_02.bti',
    bombs: 'bomb_00.bti',
    'empty-bottle': 'bottle_00.bti',
    'red-potion': 'bottle_01.bti',
    'green-potion': 'bottle_02.bti',
    'blue-potion': 'bottle_03.bti',
    soup: 'bottle_04.bti',
    water: 'bottle_05.bti',
    fairy: 'bottle_06.bti',
    firefly: 'bottle_07.bti',
    'forest-water': 'bottle_08.bti',
    'half-soup': 'bottle_09.bti',
    'delivery-bag': 'delivery.bti',
    hookshot: 'hookshot.bti',
    'skull-hammer': 'hammer_01.bti',
    /* Quest Status (d_menu_collect.cpp's itemSet: the Master Sword is drawn by its power, sword_01
     * to _03; the pack draws the first, since it reads one Master Sword) */
    'heros-sword': 'sword_00.bti',
    'master-sword': 'sword_01.bti',
    'heros-shield': 'shield_00.bti',
    'mirror-shield': 'shield_01.bti',
    'power-bracelets': 'gloves_00.bti',
    'pirates-charm': 'amulet_00.bti',
    'heros-charm': 'amulet_01.bti',
    'nayrus-pearl': 'god_symbol_02.bti',
    'dins-pearl': 'god_symbol_00.bti',
    'farores-pearl': 'god_symbol_01.bti',
    'triforce-shard-1': 'triforce_00.bti',
    'triforce-shard-2': 'triforce_01.bti',
    'triforce-shard-3': 'triforce_02.bti',
    'triforce-shard-4': 'triforce_03.bti',
    'triforce-shard-5': 'triforce_04.bti',
    'triforce-shard-6': 'triforce_05.bti',
    'triforce-shard-7': 'triforce_06.bti',
    'triforce-shard-8': 'triforce_07.bti',
    /* the upgrades' get-item pictures (the base wallet, quiver and bag have none) */
    'wallet-1000': 'big_purse.bti',
    'wallet-5000': 'max_purse.bti',
    'quiver-60': 'arrowcase_1.bti',
    'quiver-99': 'arrowcase_2.bti',
    'bomb-bag-60': 'bombpouch_1.bti',
    'bomb-bag-99': 'bombpouch_2.bti',
    /* the hearts' picture: a heart container's get-item icon (the rupee's, get_rupy, is a grey
     * shape the game tints by its colour as it draws it, so the app draws its own) */
    'heart-container': 'heart_up_01.bti',
    /* a Piece of Heart's get-item icon: item_resource[dItemNo_HEART_PIECE_e].mTexture is
     * TEXTURE_IDX_HEART_UP_02 (d_item_data.cpp), the container's TEXTURE_IDX_HEART_UP_01 */
    'heart-piece': 'heart_up_02.bti',
    /* the charts' pictures, one a kind (d_item_data.cpp: item_resource[dItemNo_COLLECT_MAP_nn_e]
     * is TEXTURE_IDX_CMAP_TRI2 for the Triforce Charts and CMAP_TREASURE2_0 for the Treasure
     * Charts) */
    'chart-triforce': 'cmap_tri2.bti',
    'chart-treasure': 'cmap_treasure2.bti',
    /* every Tingle Statue's (item_resource[dItemNo_TINGLE_STATUE_n_e]: TEXTURE_IDX_TINGLE_FIGURE) */
    'tingle-statue': 'tingle_figure.bti',
    /* what the bags hold (bags.ts) */
    ...BAG_ICON_TEXTURES,
};

/**
 * The starting quiver, bomb bag and wallet: the menu never draws them, so the disc has no picture
 * of them (only of their upgrades). Each borrows one of the game's own pictures (the maintainer,
 * 2026-12-15, mabelguide-gamecube#3): the quiver the bow's, the bag the bombs', and the wallet
 * the Big Wallet's dimmed (the rupee's is a grey shape the game tints as it draws it).
 */
export const TWW_BORROWED_ICONS: Readonly<Record<string, { texture: string; dimmed: boolean }>> = {
    quiver: { texture: 'bow_01.bti', dimmed: false },
    'bomb-bag': { texture: 'bomb_00.bti', dimmed: false },
    wallet: { texture: 'big_purse.bti', dimmed: true },
};
