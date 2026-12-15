import type { Condition } from '@gameslate/sdk';

/*
 * Conditions the guide shares. The inventory lists an upgraded slot's base item too (twwInventory:
 * the bow with magic arrows is still a bow), but the equipment row draws only the best sword and
 * the best shield, so the Hero's Sword and Shield leave the list once their upgrades come. An item
 * the decoder leaves off is in the state's `inventoryUnread`, so `has` on it reads not tracked.
 */

export const SWORD_HELD: Condition = { any: [{ has: 'heros-sword' }, { has: 'master-sword' }] };
export const SHIELD_HELD: Condition = { any: [{ has: 'heros-shield' }, { has: 'mirror-shield' }] };

/* the Light Arrows come from Ganon's Tower, which needs the Power Bracelets, which need the Ice
 * Arrows: a save with them has had the Fire and Ice Arrows, though its slot no longer says so */
export const FIRE_AND_ICE_HELD: Condition = { any: [{ has: 'magic-arrows' }, { has: 'light-arrows' }] };

/*
 * The Master Sword's power, from the collect bytes the equipment row reads (dSv_player_collect_c
 * mCollect, byte 0): bit 2 a sword half woken, bit 3 a sword fully woken (d_menu_collect.cpp's
 * itemSet draws sword_02 and sword_03 for them). The decoder streams the set with the
 * `equipment` group; without it these read not tracked.
 */
export const COLLECT_SET = 'collect';
const swordBit = (mask: number): Condition => ({ bit: { set: COLLECT_SET, index: 0, mask } });
export const SWORD_FULL_POWER = swordBit(0x08);
/* Ganon's Tower's barrier yields only to the fully woken sword, and the Light Arrows lie inside */
export const SAGES_DONE: Condition = { any: [SWORD_FULL_POWER, { has: 'light-arrows' }] };
export const SWORD_HALF_POWER_OR_MORE: Condition = { any: [swordBit(0x04), SWORD_FULL_POWER] };

export const ALL_PEARLS: Condition = { counter: 'pearls', gte: 3 };
export const ALL_SHARDS: Condition = { counter: 'triforceShards', gte: 8 };
