import type { Condition, NavGraph } from '@mabelguide/sdk';

/** The items a way waits for; one that is open until she has been past it waits for none (`any`). */
export const itemsIn = (condition: Condition | undefined): string[] =>
    condition && 'any' in condition ? [] : [...new Set([...JSON.stringify(condition ?? null).matchAll(/"has":"([^"]+)"/g)].map(m => m[1] ?? ''))].sort();

/* a doorway stands at the edge of its room's ground, and in a shaft some way off it */
const OFF_GROUND_UNITS = 30;

/** How many of every hundred ways leave from far outside their own room's ground: a few do, high over a shaft. */
export function strayShare(graphs: readonly NavGraph[]): number {
    const ends = graphs.flatMap(g => g.links.map(link => ({ link, areas: g.areas })));
    return (100 * ends.filter(isStray).length) / ends.length;
}

function isStray({ link, areas }: { readonly link: NavGraph['links'][number]; readonly areas: NavGraph['areas'] }): boolean {
    const points = areas[link.from]?.loops.flat() ?? [];
    const off = ([n, axis]: readonly [number, number]) => {
        const of = points.filter((_, i) => i % 2 === axis);
        return Math.max(of.reduce((m, v) => Math.min(m, v), Infinity) - n, n - of.reduce((m, v) => Math.max(m, v), -Infinity), 0);
    };
    return Math.hypot(off([link.a[0], 0]), off([link.a[1], 1])) > OFF_GROUND_UNITS;
}
