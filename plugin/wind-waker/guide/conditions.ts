import type { Condition } from '@mabelguide/sdk';
import { chartSalvagedBy, TRIFORCE_CHART_COUNT } from '../chart-bits.js';
import { eventBit, STORY_EVENTS } from '../events.js';
import { findItemGotBit, TWW_SONGS } from '../items.js';
import { bossBeatenBy, TWW_BOSS_TABLES } from '../save-flags.js';

/*
 * Conditions the guide shares. The inventory lists an upgraded slot's base item too (twwInventory:
 * the bow with magic arrows is still a bow), but the equipment row draws only the best sword and
 * the best shield, so the Hero's Sword and Shield leave the list once their upgrades come. An item
 * the decoder leaves off is in the state's `inventoryUnread`, so `has` on it reads not tracked.
 */

/*
 * The game takes things away. The first fortress takes the sword (d_s_play.cpp); each old boss
 * fought again swaps the items, bags, songs, pearls and shards for those of the first fight
 * (dComIfGs_setPlayerRecollectionData); the last roof empties the bow's slot. What the story has
 * given is still given, so the guide asks `held`, never a bare `has`: an item by the game's record
 * of every one ever got, a pearl by its statue, a song by what only comes after it (TWW-73).
 */
const event = (name: keyof typeof STORY_EVENTS): Condition => eventBit(STORY_EVENTS[name]);

const TOWER_RAISED = event('towerRaised');
/* only the tower has the old bosses, and its barrier comes after every song but one */
const BARRIER_CUT = event('barrierCut');
const GIVEN_ONCE: ReadonlyMap<string, readonly Condition[]> = new Map([
    /* the first fortress takes it, and the shield is given with it already in hand */
    ['heros-sword', [{ has: 'master-sword' }, { has: 'heros-shield' }, { has: 'mirror-shield' }]],
    ['dins-pearl', [event('dinsPearlSet'), TOWER_RAISED]],
    ['farores-pearl', [event('faroresPearlSet'), TOWER_RAISED]],
    ['nayrus-pearl', [event('nayrusPearlSet'), TOWER_RAISED]],
    ...TWW_SONGS.map((s): [string, Condition[]] => [s.id, [s.id === 'song-of-passing' ? event('passingLearned') : BARRIER_CUT]]),
]);

/** An item, song or pearl the player has been given, whatever the game has taken away since. The
 * shields, bracelets and charms are never swapped, so theirs is what the menu shows. */
export function held(id: string): Condition {
    const got = findItemGotBit(id);
    const since = got ? [{ bit: got }] : (GIVEN_ONCE.get(id) ?? []);
    return since.length > 0 ? { any: [{ has: id }, ...since] } : { has: id };
}

export const SHIELD_HELD: Condition = { any: [{ has: 'heros-shield' }, { has: 'mirror-shield' }] };
export const SWORD_HELD: Condition = held('heros-sword');
/* Tetra and her crew are met in the woods; later saves have the shield */
export const TETRA_MET: Condition = { any: [event('girlFound'), SHIELD_HELD] };
/* the bird takes Aryll as Link leaves the woods. The shield, handed over next, is the first thing
 * the save keeps after it */
export const ARYLL_TAKEN: Condition = SHIELD_HELD;

/* a bow with the Light Arrows fires the Fire and Ice ones too, and the decoder lists both; a
 * state from anywhere else may list only the last */
export const FIRE_AND_ICE_HELD: Condition = { any: [held('magic-arrows'), held('light-arrows')] };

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
export const SAGES_DONE: Condition = { any: [SWORD_FULL_POWER, held('light-arrows')] };
export const SWORD_HALF_POWER_OR_MORE: Condition = { any: [swordBit(0x04), SWORD_FULL_POWER] };

export const ALL_PEARLS: Condition = { any: [{ counter: 'pearls', gte: 3 }, TOWER_RAISED] };
/* a shard's chart is marked salvaged as it comes up, which no fight swaps */
export const ALL_SHARDS: Condition = {
    any: [{ counter: 'triforceShards', gte: TRIFORCE_CHART_COUNT }, { all: Array.from({ length: TRIFORCE_CHART_COUNT }, (_, i) => chartSalvagedBy(i + 1)) }],
};

/* the hunt for the shards is set once both temples are done; a save holding a shard has begun it
 * whatever the sword says. Before then the guide and the AI keep the Triforce out of sight (TWW-48) */
export const TRIFORCE_QUEST_STARTED: Condition = { any: [SAGES_DONE, { counter: 'triforceShards', gte: 1 }] };

/* each dungeon boss beaten, from its save table's boss bit (save-flags.ts); without the `bosses`
 * group these read not tracked. Puppet Ganon and Ganondorf leave no such bit */
export const BOSS_BEATEN = {
    gohma: bossBeatenBy(TWW_BOSS_TABLES.gohma),
    kalleDemos: bossBeatenBy(TWW_BOSS_TABLES.kalleDemos),
    gohdan: bossBeatenBy(TWW_BOSS_TABLES.gohdan),
    helmarocKing: bossBeatenBy(TWW_BOSS_TABLES.helmarocKing),
    jalhalla: bossBeatenBy(TWW_BOSS_TABLES.jalhalla),
    molgera: bossBeatenBy(TWW_BOSS_TABLES.molgera),
} as const satisfies Record<keyof typeof TWW_BOSS_TABLES, Condition>;

/*
 * When a name is safe to show before it's found (sdk 0.6.0's revealWhen, design rule 11, TWW-49):
 * the moment the player meets it, read from what the save keeps of the step just before. A boss
 * is met once its dungeon's own item is held, since each lies on the way to its boss's door; a
 * character of a twist once the event that shows them has passed. Each gate is one object, shared
 * by every text naming the same thing, so spoilerProblems sees one gate.
 */
/* the King of Red Lions sets the hunt for the pearls as Link takes his sail at Windfall, Din's
 * first; each of the others is named once the one before is held */
export const DINS_PEARL_TOLD: Condition = held('sail');
export const FARORES_PEARL_TOLD: Condition = held('dins-pearl');
export const NAYRUS_PEARL_TOLD: Condition = held('farores-pearl');
/* the songs (Quest Status's staff) mean nothing before the baton they're played on */
export const BATON_HELD: Condition = held('wind-waker');
/* Cyclos teaches the Ballad only to an archer */
export const BOW_HELD: Condition = held('bow');
/* the two temples, their songs and their sages come after the sword is drawn */
export const MASTER_SWORD_HELD: Condition = { has: 'master-sword' };

/** Each story name the pack draws (a figurine, a character's or boss's pin, a walkthrough step),
 * and when it's met. */
export const MET = {
    tetra: TETRA_MET,
    gohma: held('grappling-hook'),
    kalleDemos: held('boomerang'),
    gohdan: BOW_HELD,
    /* Phantom Ganon guards the Skull Hammer in the fortress the sword opens */
    phantomGanon: MASTER_SWORD_HELD,
    helmarocKing: held('skull-hammer'),
    /* past the Helmaroc King, Ganondorf shows himself, and beneath the sea Tetra and the King of
     * Red Lions show who they are */
    ganondorf: BOSS_BEATEN.helmarocKing,
    zelda: BOSS_BEATEN.helmarocKing,
    kingOfHyrule: BOSS_BEATEN.helmarocKing,
    /* a sage's ghost shows itself only once their temple's song is played, after it's learned */
    laruto: held('earth-gods-lyric'),
    fado: held('wind-gods-aria'),
    jalhalla: { has: 'mirror-shield' },
    molgera: held('hookshot'),
    /* the Light Arrows are won just before Puppet Ganon's room */
    puppetGanon: held('light-arrows'),
} as const satisfies Record<string, Condition>;

/** The names, as the figurines and the actors' pins write them, that wait for their meeting. */
export const STORY_NAMES: ReadonlyMap<string, Condition> = new Map([
    ['Tetra', MET.tetra],
    ['Pirate', MET.tetra],
    ['Gohma', MET.gohma],
    ['Kalle Demos', MET.kalleDemos],
    ['Gohdan', MET.gohdan],
    ['Phantom Ganon', MET.phantomGanon],
    ['Helmaroc King', MET.helmarocKing],
    ['Ganondorf', MET.ganondorf],
    ['Princess Zelda', MET.zelda],
    ['King of Hyrule', MET.kingOfHyrule],
    ['Laruto', MET.laruto],
    ['Fado', MET.fado],
    ['Jalhalla', MET.jalhalla],
    ['Molgera', MET.molgera],
    ['Puppet Ganon', MET.puppetGanon],
]);

/** The gate on a label that names a story name as a whole word ("Molgera Larva" is Molgera's);
 * undefined for a label naming none. */
export function findStoryReveal(label: string): Condition | undefined {
    for (const [name, gate] of STORY_NAMES)
        if (new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, 'u').test(label)) return gate;
    return undefined;
}
