import { SceneReader } from '../tools/scene.js';
import type { PlacedThing } from '../tools/scenery.js';

/* Made-up things as a scene places them: a class, a name, a spot. */
export function thingAt(type: string, name: string, at: [number, number, number]): PlacedThing {
    const data = new Uint8Array(4);
    return { node: { type, name, data }, name, at: { at, turn: [0, 0, 0], scale: [1, 1, 1], character: '', rest: new SceneReader(data) } };
}

/** A bell, a fruit, doors, and a wall nobody uses. */
export const TOLD_THINGS: readonly PlacedThing[] = [thingAt('BellDolpicTV', 'bell', [10.2, 20, 30]), thingAt('ResetFruit', 'FruitBanana', [1, 2, 3]), thingAt('TurboNozzleDoor', 'door', [4, 5, 6]), thingAt('MapStaticObj', 'wall', [7, 8, 9])];
