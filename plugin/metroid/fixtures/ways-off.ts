import { guard, type MapLandmark, type MapLayer, type NavGraph, type NavLink } from '@mabelguide/sdk';

const spot = (at: readonly [number, number]): string => at.map(Math.round).join();
const TAGGED: ReadonlySet<string> = new Set(['doors', 'locked-doors', 'portals']);

/**
 * What the Map would say wrongly of the ways off each floor. The core takes the tag off every way from a cell to a
 * floor that a mark with that cell names, so a room with a second way there keeps its tags; and a mark that is a way
 * out leads somewhere, as one that isn't leads nowhere.
 */
export function wrongWaysOff(graphs: Readonly<Record<string, NavGraph>>, layers: readonly MapLayer[]): { readonly wrong: string[]; readonly opened: number } {
    const wrong: string[] = [];
    let opened = 0;
    for (const layer of layers) {
        const links = graphs[layer.id]?.links ?? [];
        guard(links.length > 0, `no ways on ${layer.id}`);
        const marks = layer.landmarks.filter(p => TAGGED.has(p.category ?? ''));
        const off = links.filter(l => l.toLayer !== undefined);
        for (const key of new Set(off.map(wayOf))) {
            const ways = off.filter(l => wayOf(l) === key);
            const naming = marks.filter(p => `${p.cell ?? ''} > ${p.opensFloor ?? ''}` === key);
            opened += naming.length > 0 ? 1 : 0;
            const [spots, marked] = [new Set(ways.map(w => spot(w.a))), new Set(naming.map(placeOf))];
            if (naming.length > 0 && marked.size < spots.size) wrong.push(`${layer.id}: ${key} has ${spots.size} ways and ${marked.size} marks`);
        }
        /* a tap on it would go nowhere, and the floor she looks at is no way off it */
        for (const p of layer.landmarks) if (p.kind === 'exit' && (p.opensFloor === layer.id || p.label.endsWith(` to ${layer.name}`) || p.label === `To ${layer.name}`)) wrong.push(`${layer.id}: ${p.label} (${p.id}) leads to its own floor`);
        for (const p of marks) {
            const leads = layers.some(l => graphs[l.id]?.links.some(k => k.cell === p.cell && k.toLayer !== undefined && (p.opensFloor === undefined || k.toLayer === p.opensFloor)));
            /* one pair of portals is joined by no way */
            if (p.kind === 'exit' && p.category !== 'portals' && !leads) wrong.push(`${layer.id}: ${p.label} (${p.id}) leads nowhere`);
            if (p.kind !== 'exit' && p.opensFloor !== undefined) wrong.push(`${layer.id}: ${p.id} opens a floor and is no way out`);
        }
    }
    return { wrong, opened };
}
const wayOf = (l: NavLink): string => `${l.cell ?? ''} > ${l.toLayer ?? ''}`;
const placeOf = (p: MapLandmark): string => spot([p.world[0], p.world[2]]);
