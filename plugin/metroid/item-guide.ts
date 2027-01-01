import { guard, type CatalogueItem, type ReferenceEntry } from '@mabelguide/sdk';

/* The page a tapped item opens, in both games: what it is for, where it is, and its pin on the Map. */

/** An item's page in our own words: what it does, a use a sentence, then where it lies or who gives it. */
export type ItemPages = Readonly<Record<string, readonly [does: string, where: string]>>;

/** Where the item lies, for Show on map. */
export interface ItemPin {
    readonly pinId: string;
    readonly locationId: string;
}

const sentences = (text: string): string[] => text.split(/(?<=\.)\s+/).map(s => s.replace(/\.$/, ''));

/** A page for every item, in the items' order; one without words, or words for no item, is a mistake. */
export function itemGuideOf(items: readonly CatalogueItem[], pages: ItemPages, pins: ReadonlyMap<string, ItemPin>): ReferenceEntry[] {
    const strays = Object.keys(pages).filter(id => !items.some(i => i.id === id));
    guard(strays.length === 0, () => `pages for no item: ${strays.join(', ')}`);
    return items.map(({ id, label }) => {
        const page = pages[id];
        guard(page !== undefined, () => `${id} has no page`);
        const [summary, where] = page;
        return { id, title: label, item: id, summary, uses: sentences(summary), where, done: { has: id }, ...pins.get(id) };
    });
}
