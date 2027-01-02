import { expect, it } from 'vitest';
import { item, pellet, placesText } from '../fixtures/fake-files-2.js';
import { sprayFlag, workFlag } from '../flags.js';
import { THINGS } from '../guide/things.js';
import { catalogue } from '../pack.js';
import { AREAS } from '../stages.js';
import { areaPins } from './pins.js';
import { readPlaces } from './places.js';
import { thingsIn } from './things.js';

const placed = (...things: readonly string[]) => readPlaces(placesText(things.map((thing, i) => ({ thing, at: [i * 100, 0, 7] }))));

it('PIKTWO-88: the chat is told of what there is to use, each by its kind and where it is; what has a mark to go to is left to that', () => {
    const made = thingsIn('valley-of-repose', placed(item('gate', 500, 1), item('gate', 500, 0), item('dgat', 500), item('brdg', 2), item('dwfl', 30, 1, 0), item('dwfl', 1, 1, 1), item('barl', 0), item('plnt', 0), item('rock'), item('weed', 5, 0), item('weed', 5, 1), item('onyn', 1, 1), pellet(3, 142)));
    expect(made.map(t => t.id)).toEqual(['black-gate-0', 'white-gate-0', 'electric-gate-0', 'bridge-0', 'bag-0', 'seesaw-0', 'clog-0', 'berries-0', 'mould-0', 'pebbles-0', 'grass-0']);
    expect(new Set(made.map(t => t.kind))).toEqual(new Set(THINGS.map(t => t.id)));
    expect(made[3]).toMatchObject({ room: 0, world: [300, 0, 7] });
    expect(catalogue.roomThings).toEqual(THINGS);
});

it('PIKTWO-88: what the game keeps says whether it is down, built, flat or out; a seesaw, which goes back, says nothing', () => {
    const all = placed(item('gate', 500, 0), item('dwfl', 1, 1, 1)).map(p => ({ ...p, kept: [3, 4] as const }));
    expect(thingsIn('valley-of-repose', all).map(t => t.usedWhen)).toEqual([{ flag: workFlag('valley-of-repose', [3, 4]) }, undefined]);
});

it('PIKTWO-89: a plant with berries has its mark, and which spray they make waits until the ship makes it', () => {
    const [area] = AREAS;
    if (!area) throw new Error('no areas');
    const [spicy, either] = areaPins(area, placed(item('plnt', 0), item('plnt', 2)), { treasure: [], kit: [] });
    expect(spicy).toMatchObject({ label: 'Plant with berries', category: 'berries', contextRevealWhen: { flag: sprayFlag('spicy') } });
    expect(either?.contextRevealWhen).toEqual({ all: [{ flag: sprayFlag('spicy') }, { flag: sprayFlag('bitter') }] });
    expect(`${spicy?.label}`).not.toMatch(/spicy|spray/i);
});
