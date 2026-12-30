/*! Derived from zeldaret/tww (CC0-1.0): an actor's health and max_health (f_op_actor.h's fopAc_ac_c, d_cc_uty.cpp's cc_at_check), and the game's own enemy and boss meters (d_meter.cpp's dMeter_enemyMove, dMeter_zakoEnemyMove, dMeter_bossEnemyMove) */
import type { EnemyActor } from '@mabelguide/sdk';

/*
 * What is left of an enemy, as the game's own meter has it: once Link wears the Hero's Charm the
 * game draws health over max_health beside the enemy he targets, and one along the edge for a
 * dungeon's boss. An actor with no max_health has no health to lose (Beamos, a boss
 * before its room has made it), and the game draws it no meter either.
 */

/** What of an actor its health rests on. */
export interface TwwFighter {
    readonly procName: number;
    /** the parameters it was spawned with (fopAcM_GetParam) */
    readonly param: number;
    readonly health: number;
    readonly maxHealth: number;
}

const GOHDAN = 0x00f2;
const GANONDORF = 0x00f8;

/** The bosses dMeter_enemyMove gives the boss meter: Gohma, Kalle Demos, the Helmaroc King,
 * Gohdan, Molgera and Jalhalla. */
const METERED_BOSSES: ReadonlySet<number> = new Set([0x00eb, 0x00ec, 0x00f0, GOHDAN, 0x00da, 0x00d4]);

/** Puppet Ganon's three shapes. All three are loaded, whole, from the fight's start (daBgn_Create),
 * and a beaten one stays loaded with nothing left, out of sight (d_a_bgn.cpp's move). The game has
 * no meter for them, so the shape being fought is the one that's hurt and not yet beaten. */
const PUPPET_GANON: ReadonlySet<number> = new Set([0x00f5, 0x00f6, 0x00f7]);

/** Gohdan's two hands are actors of his own process: the low bits say which part one is, 0 the
 * head (bst_class's mBstPartType). */
const PART_MASK = 0xf;

/** Whether the actor's health is one to show. Ganondorf's isn't: the decomp hasn't his actor's
 * code, and the game leaves him out of its own meter, so what his numbers mean isn't known. */
const hasHealth = (a: TwwFighter): boolean =>
    a.maxHealth > 0 && a.procName !== GANONDORF && !(a.procName === GOHDAN && (a.param & PART_MASK) !== 0);

/**
 * An enemy's health, and whether it is the boss being fought; nothing for one with no health to
 * show. `bossFightOn`: the game's own word that this room's boss fight has begun and isn't won
 * (save-flags.ts).
 */
export function enemyFight(a: TwwFighter, bossFightOn: boolean): Pick<EnemyActor, 'health' | 'boss'> {
    if (!hasHealth(a)) return {};
    /* a killing blow takes health below 0, and health can stand past its own full: an Ice
     * Arrow adds 4 to a ReDead's */
    const left = Math.min(Math.max(a.health, 0), a.maxHealth);
    const isBoss = METERED_BOSSES.has(a.procName) ? bossFightOn : PUPPET_GANON.has(a.procName) && left > 0 && left < a.maxHealth;
    return { health: { left, full: a.maxHealth }, ...(isBoss ? { boss: true } : {}) };
}
