import type { Condition, ReferenceEntry } from '@mabelguide/sdk';
import { flagSet } from '../flags.js';
import { BADGES, BOOTS, CRYSTAL_STARS, HAMMERS, ITEMS, KEY_ITEMS, PARTNERS, RANKS, rankId, TRICKS, wornId, type Named } from '../items.js';
import { KEY_USES, partnerUse, type KeyUse } from './key-uses.js';
import { badgeEntry } from './reference.js';
import { past } from './story.js';
import { DROPPED, sourcesOf, type Source } from './thing-places.js';
import { useOf } from './thing-uses.js';

/*
 * What a thing does and where there are more, told where it is tapped under Items. A place is told once
 * the story has come to it, so a thing has an entry for each step at which another place can be told.
 */

const MOST_ROOMS = 4;
const DROPS = 'Some foes drop it: their cards in Ref say which, once you have met them.';

const joined = (all: readonly string[]): string => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);
const some = <T>(of: readonly T[], pick: (one: T) => string | undefined): string[] => of.flatMap(one => pick(one) ?? []);

/** All the places the story has come to, in a sentence for each kind; the newest rooms when there are many. */
export function whereText(reached: readonly Source[]): string {
    const sold = some(reached, s => s.sold);
    const rooms = [...new Set(some(reached, s => s.lies))];
    /* a room's name has a comma of its own */
    const lies = `${rooms.slice(-MOST_ROOMS).join('; ')}${rooms.length > MOST_ROOMS ? '; and elsewhere' : ''}`;
    return [sold.length > 0 ? `Sold ${joined(sold)}.` : '', rooms.length > 0 ? `Lies in ${lies}.` : '', ...new Set(some(reached, s => s.told))].filter(Boolean).join(' ');
}

/** What opens on the Map: the newest counter that sells it, or each place it still lies in, by turns. */
export function pinsOf(reached: readonly Source[]): NonNullable<ReferenceEntry['pins']> {
    const counter = reached.filter(s => s.sold !== undefined && s.pin).at(-1)?.pin;
    if (counter) return [{ locationId: counter.locationId, pinId: counter.pinId }];
    const lying = reached.flatMap(s => s.pin ?? []);
    return lying.map(({ locationId, pinId, flag }, i) => ({ locationId, pinId, ...(flag === undefined || i === lying.length - 1 ? {} : { when: { not: flagSet(flag) } }) }));
}

/** The entry of a thing once for each step that tells of another place, the first with none. */
export function staged(entry: ReferenceEntry, sources: readonly Source[]): ReferenceEntry[] {
    const steps = [...new Set(sources.map(s => s.at))];
    if (steps.length === 0) return [entry];
    return [undefined, ...steps].map((at, i): ReferenceEntry => {
        const next = steps[i];
        const bounds: Condition[] = [...(at === undefined ? [] : [past(at)]), ...(next === undefined ? [] : [{ not: past(next) }])];
        const reached = at === undefined ? [] : sources.filter(s => s.at <= at);
        const pins = pinsOf(reached);
        return { ...entry, id: `${entry.id}-${i}`, when: { all: bounds }, ...(reached.length > 0 ? { where: whereText(reached) } : {}), ...(pins.length > 0 ? { pins } : {}) };
    });
}

const things = ITEMS.flatMap(item => {
    const summary = useOf(item.id);
    return staged({ id: `thing-${item.id}`, title: item.name, item: item.id, ...(summary === undefined ? {} : { summary }), ...(DROPPED.has(item.no) ? { droppedBy: DROPS } : {}) }, sourcesOf(item.no));
});

const badges = BADGES.flatMap(badge => {
    const places = sourcesOf(badge.no);
    const entry = { ...badgeEntry('guide-')(badge), ...(DROPPED.has(badge.no) ? { droppedBy: DROPS } : {}) };
    return [...staged(entry, places), ...staged({ ...entry, id: `worn-${entry.id}`, item: wornId(badge) }, places)];
});

const kept = (id: string, title: string, { does, from, at }: KeyUse, pins: ReferenceEntry['pins']): ReferenceEntry => ({
    id: `kept-${id}`,
    title,
    item: id,
    summary: does,
    when: at === undefined ? { has: id } : { any: [{ has: id }, past(at)] },
    ...(from === undefined ? {} : { where: from }),
    ...(pins && pins.length > 0 ? { pins } : {}),
});

/* a door's key is one thing, however many of them there are: each opens the place of one not yet taken */
const keyKinds = new Map<string, Named[]>();
for (const key of KEY_ITEMS) keyKinds.set(key.id, [...(keyKinds.get(key.id) ?? []), key]);
const keys = [...[...TRICKS, ...BOOTS, ...HAMMERS, ...CRYSTAL_STARS].map(one => [one]), ...keyKinds.values()].flatMap(([first, ...more]) => {
    const use = first && Object.hasOwn(KEY_USES, first.id) ? KEY_USES[first.id] : undefined;
    if (!first || !use) return [];
    return [kept(first.id, first.name, use, pinsOf([first, ...more].flatMap(k => sourcesOf(k.no))))];
});

const partners = PARTNERS.flatMap(p => RANKS.map((_, rank) => kept(rankId(p, rank), p.name, partnerUse(p.id, rank), undefined)));

export const ITEM_GUIDE: readonly ReferenceEntry[] = [...things, ...badges, ...keys, ...partners];
