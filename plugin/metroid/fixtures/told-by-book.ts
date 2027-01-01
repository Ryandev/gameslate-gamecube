import { evaluate, namesMatcher, type ActorFacts, type CollectibleEntry, type Condition, type GameState } from '@mabelguide/sdk';
import { areaBit } from '../area-bits.js';
import { LOG_SET } from '../log-book.js';

/*
 * What Ref's pages and the log book's rows tell a player who has been in one room and holds nothing. Both are drawn
 * whole once they are named, so a page that names a later world tells of it there. The story's own
 * sweep can't see this: it goes by few of the rooms, and most creatures live in the others.
 */
export interface Book {
    readonly pages: readonly ActorFacts[];
    readonly rows: readonly CollectibleEntry[];
}
export interface BookWorld {
    /** its set of the rooms visited */
    readonly visited: string;
    readonly name: string;
    /** of its other half */
    readonly darkName?: string;
    readonly rooms: readonly { readonly index: number; readonly name: string; readonly dark?: boolean }[];
}

const BYTES = 32;
const stateWith = (worlds: readonly BookWorld[], set: string, room: number): GameState => {
    const { index, mask } = areaBit(room);
    const bytes = (on: boolean) => Array.from({ length: BYTES }, (_, i) => (on && i === index ? mask : 0));
    const flagSets = { [LOG_SET]: bytes(false), ...Object.fromEntries(worlds.map(w => [w.visited, bytes(w.visited === set)])) };
    return { locationId: '', position: null, objectives: {}, phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, flags: {}, flagSets, inventory: [] };
};

/** Whether a text has one of the names it may not. The longest is looked for first, and what may be said is taken out: "Transport to Agon Wastes", once she is there, is no word of Agon Wastes. */
function says(text: string, early: ReadonlySet<string>, known: ReadonlySet<string>): boolean {
    let left = text;
    for (const name of [...early, ...known].sort((x, y) => y.length - x.length)) {
        if (!left.includes(name)) continue;
        if (early.has(name)) return true;
        left = left.replaceAll(name, '...');
    }
    return false;
}

/** A line for each text that names what comes after the room she is in: `worlds` in the story's order, `items` by their names. */
export function toldByBook({ pages, rows }: Book, worlds: readonly BookWorld[], items: readonly string[]): string[] {
    const told = [
        ...pages.map(p => ({ id: p.name ?? '', names: [], when: p.seenWhen, texts: [...(p.where ?? []), p.tip ?? ''] })),
        ...rows.map(r => ({ id: `row ${r.name}`, names: [r.name], when: r.revealWhen, texts: [r.where ?? ''] })),
    ];
    const bosses = pages.filter(p => p.filters?.['kind']?.includes('boss'));
    const found = new Set<string>();
    for (const [i, world] of worlds.entries()) {
        for (const room of world.rooms) {
            const state = stateWith(worlds, world.visited, room.index);
            const met = (c: Condition | undefined) => c !== undefined && evaluate(c, state) === 'met';
            const seen = new Set(worlds.slice(0, i + 1).flatMap(w => w.rooms.filter(r => room.dark || !r.dark).map(r => r.name)));
            const later = worlds.flatMap((w, j) => [...(j > i ? [w.name] : []), ...(room.dark || !w.darkName ? [] : [w.darkName]), ...w.rooms.map(r => r.name).filter(name => !seen.has(name))]);
            const bossesMet = (yes: boolean) => bosses.filter(b => met(b.seenWhen) === yes).flatMap(b => b.name ?? []);
            const known = new Set([...seen, ...bossesMet(true)]);
            const unmet = new Set(bossesMet(false));
            const early = new Set([...later, ...unmet]);
            for (const t of told) {
                if (!met(t.when)) continue;
                /* a creature may be called by what it carries, and tells of that itself */
                const held = namesMatcher(items.filter(item => !t.id.includes(item)));
                for (const text of t.texts) if (says(text, early, known) || held(text)) found.add(`${t.id}: ${text} (in ${room.name})`);
                for (const name of t.names) if (says(name, unmet, known)) found.add(`${t.id} (in ${room.name})`);
            }
        }
    }
    return [...found];
}
