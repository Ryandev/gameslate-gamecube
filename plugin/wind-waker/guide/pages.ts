import { guardNotNull, type Catalogue, type Condition, type Manual, type ReferenceEntry, type ReferenceSection } from '@mabelguide/sdk';
import { bottleContentId, bottleSlotId, TWW_BOTTLE_CONTENTS, TWW_BOTTLE_SLOTS } from '../items.js';
import { TWW_LOGO_ICON } from '../icons.js';
import { ANY_FOE_MET, TWW_ENEMIES_REFERENCE } from './enemy-filters.js';
import { ITEM_GUIDE } from './item-guide.js';
import { TWW_STORY_SECTION_ID } from './manual.js';
import { held } from './conditions.js';
import { missions } from './missions.js';
import { QUEST } from './reference.js';

/*
 * Ref page by page (TWW-74), under the page names Ocarina of Time's has and in its order. A page of nothing but names
 * waits for the first of them, and each section of Ref is on one page.
 */

const anyOf = (conditions: readonly (Condition | undefined)[]): Condition => ({ any: conditions.flatMap(c => c ?? []) });

/** When any of them has its name: a list with none is a column of empty cards. */
const anyNamed = (entries: readonly ReferenceEntry[]): Condition => anyOf(entries.map(e => e.revealWhen));

/* the inventory's four bottles, and what each may hold, are one thing here */
const isBottle = (id: string) => id !== 'empty-bottle' && /^bottle-\d/.test(id);
const ANY_BOTTLE: Condition = anyOf(
    TWW_BOTTLE_SLOTS.flatMap((_, i) => [bottleSlotId(i + 1), ...TWW_BOTTLE_CONTENTS.map(c => bottleContentId(i + 1, c.id))]).map(has => ({ has })),
);

function foundOf(e: ReferenceEntry): ReferenceEntry {
    guardNotNull(e.done, `wind-waker: nothing says when ${e.id} is found`);
    /* found is for good, whatever a rematch or the last roof takes back (TWW-73); the slot's own entry follows the slot */
    const done = e.id === 'empty-bottle' ? ANY_BOTTLE : anyOf([e.done, held(e.id)]);
    /* the card draws the summary, and `uses` is the same words a line each */
    const { uses: _uses, ...card } = e;
    /* the Master Sword and the Light Arrows share their quest's name, so its gate too: it's met before either is held */
    const revealWhen = missions.find(m => m.id === e.id)?.revealWhen;
    return { ...card, id: `found_${e.id}`, when: done, done, ...(revealWhen ? { revealWhen } : {}) };
}

/** What Link has, or had before an upgrade, in his slots' own words (TWW-75). The shards have the Triforce's grid. */
export const FOUND_ITEMS: ReferenceSection = {
    id: 'found_items',
    title: 'Items you’ve found',
    intro: 'What each thing you have is for.',
    /* a count would say how many are still to find */
    badge: '',
    entries: ITEM_GUIDE.filter(e => !isBottle(e.id) && !e.id.startsWith('triforce-shard-')).map(foundOf),
};

const quest = (id: string): readonly ReferenceEntry[] => {
    const section = QUEST.find(s => s.id === id);
    guardNotNull(section, `wind-waker: no Ref section ${id}`);
    return section.entries;
};

const TWW_PAGES: Manual['sections'] = [
    { id: 'story', title: 'Story', kind: 'story', ref: 'backstory', soFar: TWW_STORY_SECTION_ID },
    { id: 'characters', title: 'Characters', kind: 'people', ref: 'people' },
    { id: 'controls', title: 'Controls', kind: 'controls', ref: 'how_to_play' },
    { id: 'songs', title: 'Songs', kind: 'moves', ref: 'songs', revealWhen: anyNamed(quest('songs')) },
    { id: 'items', title: 'Items', kind: 'items', ref: FOUND_ITEMS.id, revealWhen: anyOf(FOUND_ITEMS.entries.map(e => e.done)) },
    { id: 'quest_status', title: 'Quest status', kind: 'items', ref: 'pearls', revealWhen: anyNamed(quest('pearls')) },
    { id: 'enemies', title: 'Enemies', kind: 'bestiary', ref: TWW_ENEMIES_REFERENCE.id, revealWhen: ANY_FOE_MET },
    { id: 'way_on', title: 'The way on', kind: 'obstacles', ref: 'way_on' },
    { id: 'secrets', title: 'Secrets', kind: 'items', ref: 'secrets' },
];

export const TWW_MANUAL_PAGES: NonNullable<Catalogue['manual']> = { logo: TWW_LOGO_ICON, sections: TWW_PAGES };
