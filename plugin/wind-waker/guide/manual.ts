import type { Condition, ReferenceEntry, ReferenceSection } from '@gameslate/sdk';
import { TWW_ITEMS } from '../items.js';
import { refPictureId } from '../ref-pictures.js';
import { ALL_SHARDS, BOSS_BEATEN, findStoryReveal, held, MASTER_SWORD_HELD, MET, TRIFORCE_QUEST_STARTED } from './conditions.js';
import { enemyFilters, TWW_ENEMY_FILTERS } from './enemy-filters.js';
import {
    TWW_BACKSTORY,
    TWW_ENEMIES,
    TWW_HOW_TO_PLAY,
    TWW_ITEM_HOW_TO,
    TWW_PEOPLE,
    TWW_STORY,
    type TwwPerson,
    type TwwStoryPart,
} from './manual-text.js';

/*
 * The Ref page read like the game's manual (the maintainer, 2026-12-21: "think of [the Ref page] a
 * little like the manuals that used to come with some games"): the backstory, the story so far,
 * the characters, how to play and the enemies. The text is manual-text.ts; this file says when
 * each entry is safe to show, from what the save proves (evidence.ts's tracked groups): a pearl
 * held, a dungeon's boss beaten, a temple's song learnt, the Master Sword drawn, the shards held.
 * The twists (who Tetra is, who the King of Red Lions is, the kingdom under the sea) are told
 * only in the part past the Helmaroc King, the moment the game shows them.
 */

/** The story's parts, in the order the game tells them. */
export const TWW_STORY_ORDER: readonly TwwStoryPart[] = [
    'outset',
    'castaway',
    'dragon-roost',
    'forest-haven',
    'jabun',
    'tower',
    'master-sword',
    'fortress-return',
    'earth-temple',
    'wind-temple',
    'triforce-hunt',
    'triforce-whole',
];

/**
 * When each part of the story is safe to tell, every one from a group the README's Verification
 * backs: Outset Island from the start (the booklet's own prologue); the night at sea once the sail
 * is bought from Zunari; each pearl's island once its pearl is held; the Tower of the Gods once
 * Gohdan's bit is set; the sunken castle once the Master Sword is held; the return to the fortress
 * once the Helmaroc King's bit is set (the twists, MET.zelda); each temple once its song is learnt
 * (the sage's ghost appears as it's played, MET.laruto, MET.fado); the hunt for the shards once
 * the sword is fully woken or a shard is held; the last part once all eight shards are held.
 */
export const TWW_STORY_REACH: Readonly<Record<TwwStoryPart, Condition | undefined>> = {
    outset: undefined,
    castaway: held('sail'),
    'dragon-roost': held('dins-pearl'),
    'forest-haven': held('farores-pearl'),
    jabun: held('nayrus-pearl'),
    tower: BOSS_BEATEN.gohdan,
    'master-sword': MASTER_SWORD_HELD,
    'fortress-return': MET.zelda,
    'earth-temple': MET.laruto,
    'wind-temple': MET.fado,
    'triforce-hunt': TRIFORCE_QUEST_STARTED,
    'triforce-whole': ALL_SHARDS,
};

const reachOf = (part: TwwStoryPart): Condition | undefined => TWW_STORY_REACH[part];

/**
 * A person's or enemy's gate: a name the pack already holds back (conditions.ts's STORY_NAMES: the
 * bosses, the twists, the sages' ghosts) keeps that one gate, shared with its figurine and its
 * pin; anyone else waits for the part they are first met in.
 */
export function personGate(p: TwwPerson): Condition | undefined {
    const story = findStoryReveal(p.title);
    /* the sdk this repo pins has no guard(); an import-time throw fails every test file */
    if (story && p.metIn) throw new Error(`wind-waker: ${p.id} keeps its STORY_NAMES gate, so its metIn would never be read`);
    if (story) return story;
    if (!p.metIn) throw new Error(`wind-waker: ${p.id} names no story part it is first met in`);
    return reachOf(p.metIn);
}

const withReveal = (c: Condition | undefined) => (c ? { revealWhen: c } : {});

export const TWW_STORY_SECTION_ID = 'story_so_far';
export const storyEntryId = (part: TwwStoryPart) => `story_${part}`;

function personEntry(prefix: string, p: TwwPerson): ReferenceEntry {
    const id = `${prefix}_${p.id}`;
    return {
        id,
        title: p.title,
        /* the core draws it only while the entry's name shows (its SPOILERS-13) */
        icon: refPictureId(id),
        summary: p.summary,
        /* a labelled line each, as a manual's page of people has them */
        rows: [{ label: 'Where', detail: p.where }, ...(p.notes ? [{ label: 'About', detail: p.notes.join(' ') }] : [])],
        ...withReveal(personGate(p)),
    };
}

function itemLabel(id: string): string {
    const item = TWW_ITEMS.find(i => i.id === id);
    /* TWW_ITEM_HOW_TO names inventory items only (manual.test.ts): a miss is a typo */
    if (!item) throw new Error(`wind-waker: no item ${id} for How to Play`);
    return item.label;
}

/** The manual's sections, in the order a manual reads. */
export function manualSections(): ReferenceSection[] {
    const story: ReferenceEntry[] = TWW_STORY_ORDER.map(part => {
        const t = TWW_STORY[part];
        return { id: storyEntryId(part), title: t.title, summary: t.summary, notes: [...t.notes], ...withReveal(reachOf(part)) };
    });
    /* an item's entry is ticked by the item itself, as the inventory's own guide is: below level 3
     * it waits until the item is held, and its title is the inventory's label, a name the pack
     * draws anyway, so it takes no revealWhen (one would make spoilerProblems read the walkthrough's
     * "Buy a sail" as a leak) */
    const items: ReferenceEntry[] = Object.entries(TWW_ITEM_HOW_TO).map(([id, t]) => ({
        id: `how_${id}`,
        item: id,
        title: itemLabel(id),
        summary: t.summary,
        rows: t.rows.map(r => ({ ...r })),
        ...(t.notes ? { notes: [...t.notes] } : {}),
    }));
    return [
        {
            id: 'backstory',
            title: 'Backstory',
            entries: TWW_BACKSTORY.map(b => ({ id: `backstory_${b.id}`, title: b.title, summary: b.summary, notes: [...b.notes] })),
        },
        {
            id: TWW_STORY_SECTION_ID,
            title: 'The Story So Far',
            intro: 'Each part opens once your save shows you have lived it.',
            entries: story,
        },
        {
            id: 'people',
            title: 'Characters',
            intro: 'Each is named once the story reaches where you first meet them.',
            entries: TWW_PEOPLE.map(p => personEntry('person', p)),
        },
        {
            id: 'how_to_play',
            title: 'How to Play',
            pad: 'gamecube',
            /* else it would count the entries, and say there are more to come */
            badge: '',
            intro: 'The GameCube controller. Tap a button to see what it does. Each item that changes one is told once you hold it.',
            entries: [
                ...TWW_HOW_TO_PLAY.map(h => ({
                    id: `how_${h.id}`,
                    title: h.title,
                    ...(h.summary ? { summary: h.summary } : {}),
                    ...(h.rows ? { rows: h.rows.map(r => ({ ...r })) } : {}),
                    ...(h.notes ? { notes: [...h.notes] } : {}),
                })),
                ...items,
            ],
        },
        {
            id: 'enemies',
            title: 'Enemies',
            intro: 'Each is named once you have met it.',
            filters: TWW_ENEMY_FILTERS,
            entries: TWW_ENEMIES.map(e => ({ ...personEntry('enemy', e), filters: enemyFilters(e.id) })),
        },
    ];
}

export const TWW_MANUAL: ReferenceSection[] = manualSections();
