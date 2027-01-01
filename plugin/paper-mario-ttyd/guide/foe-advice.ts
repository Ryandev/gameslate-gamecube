/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): which blows a spike, a shell or a floating foe lets through (src/battle/battle_mario.c, src/data/battle/battle_item_data.c, src/battle/battle_damage.c) */
import type { ActorFacts } from '@mabelguide/sdk';
import { BLOWS, BODY, TAKES, TOUCH, type FoeBattle } from '../tools/foe-battle.js';
import { knownAdvice, logSaysHow } from './foes.js';

/*
 * What to do about a foe, in our own words, made on the player's PC from what the disc says of it: where
 * its spikes are, whether the hammer reaches it, what tips it over. A foe the numbers say nothing
 * useful of gets no line.
 */

/* beetles whose shell only counts once they are on the floor: some hang or fly when the fight starts */
const SHELL_LATER: ReadonlySet<number> = new Set([46, 72, 73, 89, 105]);
/* a Defense no light blow gets through */
const HIGH_DEFENSE = 3;

const TIPS_OVER = 'and its Defense is gone while it lies there';

interface Seen { readonly unit: number; readonly battle: FoeBattle }
const does = (bits: number, bit: number): boolean => (bits & bit) !== 0;

function onReach({ battle: { touch, body, ceiling, hammerReaches } }: Seen): string[] {
    if (does(touch, TOUCH.spikyFront)) return ['It is all spikes: a jump and a plain hammer blow both hurt you.'];
    if (does(touch, TOUCH.spikyTop)) return [`Don’t jump on it without the Spike Shield badge. ${hammerReaches ? 'The hammer is safe.' : 'The hammer doesn’t reach it either, so use something from your bag.'}`];
    if (does(touch, TOUCH.fiery)) return ['It burns whoever touches it: use the hammer, or jump only with the Ice Power badge.'];
    if (ceiling) return ['It hangs from the ceiling, where neither jump nor hammer reaches it: use something from your bag, or the Hammer Throw badge.'];
    if (does(body, BODY.winged)) return ['The hammer doesn’t reach it in the air. A jump brings it down.'];
    return hammerReaches ? [] : ['It floats out of the hammer’s reach: jump on it.'];
}

function onShell({ unit, battle: { touch, body } }: Seen): string[] {
    if (does(body, BODY.blastTips)) return [`A blast or a POW Block tips it over, ${TIPS_OVER}.`];
    if (!does(body, BODY.shell) && !SHELL_LATER.has(unit)) return [];
    if (does(touch, TOUCH.spikyTop)) return does(body, BODY.winged) ? [] : [`A POW Block or the Quake Hammer badge tips it over, ${TIPS_OVER}.`];
    return [`${does(body, BODY.winged) ? 'Once it is down, another jump' : 'A jump'} tips it over, ${TIPS_OVER}.`];
}

function onDefense({ unit, battle }: Seen): string[] {
    const tips = does(battle.body, BODY.shell | BODY.blastTips) || SHELL_LATER.has(unit);
    return !tips && (battle.defense[0] ?? 0) >= HIGH_DEFENSE ? ['Its Defense is high: one hard blow does more than many light ones.'] : [];
}

const onDeath = ({ battle }: Seen): string[] => (battle.risesAgain ? ['It can get up again after it falls: beat the others soon after it.'] : []);

/** What to do about it; empty for a foe the log tells enough of, and for one there is nothing to say of. */
export function adviceOn(unit: number, battle: FoeBattle): string {
    if (logSaysHow(unit)) return '';
    const known = knownAdvice(unit);
    const seen = { unit, battle };
    /* nothing but the one trick hurts it, so how to reach it is no help */
    if (known !== undefined && battle.takes.every(t => t === TAKES.immuneToo)) return known;
    return [...(known === undefined ? [] : [known]), ...onReach(seen), ...onShell(seen), ...onDefense(seen), ...onDeath(seen)].join(' ');
}

/** What kinds of blow do beside their plain damage, for the card's own lines. */
export function takenBy({ takes }: FoeBattle): Pick<ActorFacts, 'weakTo' | 'immuneTo' | 'absorbs'> {
    const that = (...ways: readonly number[]): string[] => BLOWS.filter((_, i) => ways.includes(takes[i] ?? 0));
    const lines = { weakTo: that(TAKES.weak), immuneTo: that(TAKES.immune, TAKES.immuneToo), absorbs: that(TAKES.heals) };
    return Object.fromEntries(Object.entries(lines).filter(([, kinds]) => kinds.length > 0));
}
