/*! Derived from doldecomp/sms (CC0-1.0): the class and the name each kind of thing is placed under (src/System/MarNameRefGen_MapObj.cpp, src/MoveBG/MapObjInit.cpp) */
import type { Condition, MapLayer } from '@mabelguide/sdk';
import type { ThingKind } from '../guide/things.js';
import { nozzleMet, sinceYoshi } from '../guide/conditions.js';
import { inEpisode } from './pins.js';
import type { PlacedThing } from './scenery.js';

/* What there is to use in a place, by kind, for the chat: nothing here is drawn. */

type Thing = NonNullable<MapLayer['things']>[number];

const KINDS: readonly (readonly [RegExp, ThingKind])[] = [
    [/^RedCoinSwitch\//, 'red-switch'],
    [/^MapObjNail\//, 'nail'],
    [/^TurboNozzleDoor\//, 'turbo-door'],
    [/^FenceRevolve\//, 'trapdoor'],
    [/^IceBlock\//, 'ice'],
    [/^OrangeSeal\//, 'orange-slime'],
    [/^SurfGeso/, 'blooper'],
    [/^LeafBoat/, 'lily-pad'],
    [/^MuddyBoat\//, 'mud-boat'],
    [/^SandBombBase\//, 'bud'],
    [/^LeanMirror\//, 'mirror'],
    [/^BeeHive\//, 'hive'],
    [/^JumpMushroom\//, 'mushroom'],
    [/^MiniWindmill\//, 'mill'],
    [/^(BellDolpic|BiaBell)/, 'bell'],
    [/^FruitsBoat/, 'fruit-boat'],
    [/^FruitBasketEvent\//, 'fruit-basket'],
    [/^(Item)?SlotDrum\//, 'slot'],
    [/^WoodBarrel\//, 'barrel'],
    [/^WaterMelon\//, 'melon'],
    [/^SandBlock\//, 'sand-block'],
    [/\/FruitBanana$/, 'banana'],
    [/\/FruitCoconut$/, 'coconut'],
    [/\/FruitDurian$/, 'durian'],
    [/\/FruitPapaya$/, 'papaya'],
    [/\/FruitPine$/, 'pineapple'],
    [/\/RedPepper$/, 'pepper'],
];
/* a secret course's floor of sand is said by a few of its blocks, not by all of them */
const MOST_OF_A_KIND = 40;

/* their words name what the story gives later */
const TOLD: Readonly<Partial<Record<ThingKind, Condition>>> = { 'turbo-door': nozzleMet('turbo'), 'orange-slime': sinceYoshi, banana: sinceYoshi, coconut: sinceYoshi, durian: sinceYoshi, papaya: sinceYoshi, pineapple: sinceYoshi };

const kindOf = ({ node, name }: PlacedThing): ThingKind | undefined => KINDS.find(([is]) => is.test(`${node.type}/${name ?? ''}`))?.[1];

/** One in the same spot in several episodes is one thing, there in those. */
export function thingsIn(episodes: ReadonlyMap<number, readonly PlacedThing[]>): Thing[] {
    const found = new Map<string, { kind: ThingKind; world: [number, number, number]; scenes: number[] }>();
    for (const [scene, placed] of episodes) {
        for (const thing of placed) {
            const kind = kindOf(thing);
            if (!kind) continue;
            const [x, y, z] = thing.at.at;
            const world: [number, number, number] = [Math.round(x), Math.round(y), Math.round(z)];
            const key = `${kind} ${world.join(' ')}`;
            const known = found.get(key);
            if (!known) found.set(key, { kind, world, scenes: [scene] });
            else if (!known.scenes.includes(scene)) known.scenes.push(scene);
        }
    }
    const many = new Map<ThingKind, number>();
    return [...found.values()].flatMap(({ kind, world, scenes }) => {
        const no = many.get(kind) ?? 0;
        many.set(kind, no + 1);
        if (no >= MOST_OF_A_KIND) return [];
        return [{ id: `${kind}-${no}`, kind, room: 0, world, ...(scenes.length === episodes.size ? {} : { when: inEpisode(scenes) }), ...(TOLD[kind] ? { revealWhen: TOLD[kind] } : {}) }];
    });
}
