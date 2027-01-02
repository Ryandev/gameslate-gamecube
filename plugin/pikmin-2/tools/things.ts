import type { MapLayer } from '@mabelguide/sdk';
import { workFlag } from '../flags.js';
import type { ThingKind } from '../guide/things.js';
import { ONLY_ROOM } from '../stages.js';
import type { Placed, Thing } from './places.js';

/* how far these have come is read */
const WORKS: ReadonlySet<ThingKind> = new Set(['white-gate', 'black-gate', 'electric-gate', 'bridge', 'bag', 'clog']);

/* What there is to use in an area, for the chat: nothing here is drawn. */

type Used = NonNullable<MapLayer['things']>[number];

function kindOf(thing: Thing): ThingKind | undefined {
    switch (thing.kind) {
        case 'gate':
            return thing.electric ? 'electric-gate' : thing.black ? 'black-gate' : 'white-gate';
        case 'bridge':
            return 'bridge';
        case 'weight':
            return thing.seesaw ? 'seesaw' : 'bag';
        case 'clog':
            return 'clog';
        case 'plant':
            return 'berries';
        case 'mould':
            return 'mould';
        case 'patch':
            return thing.of;
        case 'treasure':
        case 'creature':
        case 'onion':
        case 'cave':
            /* each has a mark, and the chat is told of those */
            return undefined;
    }
}

export function thingsIn(area: string, placed: readonly Placed[]): Used[] {
    const many = new Map<ThingKind, number>();
    return placed.flatMap(({ thing, at: [x, y, z], kept }) => {
        const kind = kindOf(thing);
        if (!kind) return [];
        const no = many.get(kind) ?? 0;
        many.set(kind, no + 1);
        return [{ id: `${kind}-${no}`, kind, room: ONLY_ROOM, world: [Math.round(x), Math.round(y), Math.round(z)], ...(kept && WORKS.has(kind) ? { usedWhen: { flag: workFlag(area, kept) } } : {}) }];
    });
}
