import { guard, guardNotNull, type Condition } from '@mabelguide/sdk';
import { areaBit } from '../../metroid/area-bits.js';
import { hintDone, hintRaised } from '../../metroid/hints.js';
import type { Sign } from '../../metroid/pictures.js';
import { pickupsIn, takenWhen } from '../pickups.js';
import { visitedSet } from '../source.js';
import type { Prime2WorldId } from '../worlds.js';
import { STORY_PLACES } from './places.js';

/*
 * How the game's own record of its hints tells where the story has got to. As Samus finishes at one
 * place its script drops that place's hint and raises the next one's in the same moment (checked
 * against the disc's scripts, 2026-12-30), so a place is named once its hint is raised: the story
 * itself has just sent her there. Its own reminder comes an hour or more later, which is no use to a
 * player who opens Next now. The game keeps the record with its hints switched off too.
 */
export type StoryChapterId = 'marines' | 'desert' | 'desert-dark' | 'bog' | 'bog-dark' | 'fortress' | 'fortress-dark' | 'end';

/** What a place can't be done without, that no hint sends her for: fetched on the way there. */
export interface Errand {
    readonly id: string;
    readonly world: Prime2WorldId;
    readonly room: number;
    /** the room as the game names it */
    readonly name: string;
    readonly title: string;
    /** what lies there isn't named: she doesn't hold it yet */
    readonly text: string;
    readonly needs?: readonly string[];
    readonly upgrade: { readonly item: string; readonly object: number };
}

export interface StoryPlace {
    readonly id: string;
    readonly chapter: StoryChapterId;
    /** the game's hint that sends Samus here. None: the game gives none, and the place before leads here */
    readonly hint?: number;
    /** for a place with no hint: the one that what she does here raises */
    readonly raises?: number;
    /** places whose hints come in one moment, so none of them says another is behind */
    readonly together?: string;
    readonly world: Prime2WorldId;
    readonly room: number;
    /** the room as the game names it */
    readonly name: string;
    /** Next until the place is named, where that isn't the moment the place before it is done with */
    readonly before?: { readonly title: string; readonly text: string; /** what it is about, of what she holds: its picture */ readonly about: string };
    readonly title: string;
    readonly text: string;
    /** what its words send her to on the way, for its picture */
    readonly sign?: Sign;
    /** every upgrade its text asks for */
    readonly needs?: readonly string[];
    /** what lies there, for Missions, and the pickup's object (pickups.ts) */
    readonly upgrade?: { readonly item: string; readonly object: number };
    /** the hint is dropped before what lies there is taken, so only the pickup says it is done */
    readonly doneOnceTaken?: true;
    /** the next place's hint, when it is raised here before what lies here is taken: no sign that she has it */
    readonly raisesFirst?: number;
    /** Next between the fight won there and its prize taken, and the boss's page (creatures.ts) for its picture */
    readonly prize?: { readonly title: string; readonly boss: string };
    readonly errands?: readonly Errand[];
}

export const STORY: readonly StoryPlace[] = STORY_PLACES;
export const ERRANDS: readonly Errand[] = STORY.flatMap(p => p.errands ?? []);

/** Samus has been in that room. */
export const beenIn = (world: Prime2WorldId, room: number): Condition => ({ bit: { set: visitedSet(world), ...areaBit(room) } });

/** The pickup is taken, by the game's own record: holding it says less, as she starts with some she is robbed of. */
export function pickedUp(world: Prime2WorldId, object: number): Condition {
    const found = pickupsIn(world).find(p => p.object === object);
    guardNotNull(found, () => `metroid-prime-2: no pickup 0x${object.toString(16)} in ${world}`);
    return takenWhen(world, found);
}

/** What the place is for is done. */
export function placeDone(p: StoryPlace): Condition {
    if (p.doneOnceTaken) {
        guardNotNull(p.upgrade, `${p.id}: nothing lies there`);
        return pickedUp(p.world, p.upgrade.object);
    }
    if (p.hint !== undefined) return hintDone(p.hint);
    guardNotNull(p.raises, `${p.id}: nothing says it is done`);
    return hintRaised(p.raises);
}

/** A temple's keys and the temple are told of in one moment: the temple's own hint, the batch's last place. */
const batchOf = (p: StoryPlace): StoryPlace | undefined => (p.together === undefined ? undefined : STORY.filter(q => q.together === p.together).at(-1));
/** One of a temple's keys: its hint is dropped by finding it, sent for it or not, so it says nothing of the rest. */
const isKey = (p: StoryPlace): boolean => p.together !== undefined && batchOf(p) !== p;

/** The game has sent her there: its hint is raised, or the place that leads to it is done with. */
export function placeNamed(p: StoryPlace): Condition {
    const temple = batchOf(p);
    if (temple && temple !== p) return placeNamed(temple);
    if (p.hint !== undefined) return hintRaised(p.hint);
    const before = STORY[STORY.indexOf(p) - 1];
    guardNotNull(before, `${p.id}: no place leads to it`);
    return placeBehind(before);
}

/** A hint raised by walking into a room, the Command Center, as well as by the place before it: no sign that anything is done. */
const RAISED_EARLY: ReadonlySet<number> = new Set([8]);

/** The hints no script touches until the story is past this place. */
export function laterHints(p: StoryPlace): number[] {
    const at = STORY.indexOf(p);
    guard(at >= 0, `${p.id} is no place of the story`);
    const after = STORY.slice(at + 1).filter(q => p.together === undefined || q.together !== p.together);
    return after.flatMap(q => (q.hint === undefined || isKey(q) || RAISED_EARLY.has(q.hint) || q.hint === p.raisesFirst ? [] : [q.hint]));
}

/** The story is past the place: what it is for is done, or something after it is under way. */
export const placeBehind = (p: StoryPlace): Condition => ({ any: [...laterHints(p).map(hintRaised), placeDone(p)] });

/** The fight there is won and its prize not taken: its hint is dropped as the boss falls. */
export const placeWon = (p: StoryPlace): Condition => {
    guardNotNull(p.hint, `${p.id} has no hint`);
    return { all: [hintDone(p.hint), { not: placeDone(p) }] };
};

/**
 * The pin Next marks for a place, one a room however often she is sent there: where its elevator is,
 * or in the middle of the room, by the room's name. Never the pickup's, whose name is the prize's.
 */
export const storyPin = (p: Pick<StoryPlace, 'world' | 'room'>): string => `next-${p.world}-${p.room}`;

/** Hints that send her to a save station, which the Map marks: nothing to do there, so no step. */
export const SAVE_STATION_HINTS: readonly number[] = [1, 2];
/** The way out, after the last fight there is a hint for. */
export const WAY_OUT = { id: 'way-out', world: 'temple-grounds', room: 42 } as const;
