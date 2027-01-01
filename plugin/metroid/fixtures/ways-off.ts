import { guard, isPinHidden, type GameState, type MapLandmark, type MapLayer, type NavGraph, type NavLink } from '@mabelguide/sdk';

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

/* a door's mark stands at most 5 units from its doorway's middle */
const DOOR_UNITS = 6;
/** A door's look, as its mark's label begins and as a way's lock names it. */
const lookOf = ({ label }: MapLandmark): string => `a ${label.replace(/, to .*$/, '').toLowerCase()}`;

/**
 * The doors between floors whose mark asks for another thing than the way through them does, with every room on the
 * game's map and nothing held. What else bars the way, a gate that stands elsewhere in either room, has a mark of its own.
 */
export function wrongLocks(graphs: Readonly<Record<string, NavGraph>>, layers: readonly MapLayer[], allSeen: GameState): { readonly wrong: string[]; readonly compared: number } {
    const wrong: string[] = [];
    let compared = 0;
    const doorsOn = (layer: MapLayer) => layer.landmarks.filter(p => ['doors', 'locked-doors'].includes(p.category ?? '') && !isPinHidden({ id: p.id, label: p.label, ...(p.hiddenWhen ? { hiddenWhen: p.hiddenWhen } : {}) }, [], allSeen));
    const all = layers.flatMap(doorsOn);
    const isNear = (p: MapLandmark, link: NavLink) => Math.hypot(p.world[0] - link.a[0], p.world[2] - link.a[1]) < DOOR_UNITS;
    for (const layer of layers) {
        const doors = doorsOn(layer);
        const links = graphs[layer.id]?.links ?? [];
        const off = links.filter(l => l.toLayer !== undefined);
        /* a mark of one of the floor's own rooms that names another floor is looked at below, or there is no such way */
        const own = new Set(links.map(l => l.cell));
        wrong.push(...doors.filter(p => p.label.includes(', to ') && own.has(p.cell) && !off.some(l => l.cell === p.cell && isNear(p, l))).map(p => `${layer.id}: ${p.label} (${p.id}) stands at no way off the floor`));
        for (const link of off) {
            const here = doors.filter(p => p.cell === link.cell && isNear(p, link));
            if (here.length === 0) continue;
            compared++;
            const bars = (link.requiresLabel ?? '').replace(/^what opens /, '').split(' and ').filter(l => l !== '');
            const asked = here.filter(p => p.category === 'locked-doors').map(lookOf);
            const beyond = graphs[link.toLayer ?? '']?.links.find(l => l.from === link.to)?.cell;
            const elsewhere = all.filter(p => (p.cell === link.cell || p.cell === beyond) && !isNear(p, link)).map(lookOf);
            if (asked.some(a => !bars.includes(a)) || bars.some(b => !asked.includes(b) && !elsewhere.includes(b)))
                wrong.push(`${layer.id}: ${here.map(p => `${p.label} (${p.id})`).join(' + ')} where the way asks for ${bars.join(' and ') || 'nothing'}`);
        }
    }
    return { wrong, compared };
}
