import type { Hint } from './both-games.js';
import type { Colour } from '../stages.js';

/*
 * The chat's own hints, in our own words: for each thing Next can pick, a nudge and then the place or
 * the one trick. The third is what Next itself says (hint-graph.ts). None names a part, or what holds one.
 */

/** By the id of the ship part. */
export const PART_HINTS: Readonly<Record<string, Hint>> = {
    ust5: ['A box can be moved, if enough push.', 'Ten Pikmin shove it aside. What you want lies in the hollow behind it.'],
    un12: ['Something in the pond opens and shuts its mouth.', 'Throw a few blue Pikmin in while it is open, and whistle them out before it shuts.'],
    ust4: ['Nothing guards it. You only need many hands.', 'It is behind the soft wall by the ship. Take 40 along.'],
    uf01: ['Stone doesn’t give way to fists.', 'Yellow Pikmin with bomb rocks open the wall; some of the rocks lie right beside it.'],
    un07: ['One bang won’t be enough for this wall.', 'The thick stone wall takes more bomb rocks than the plain one. The tin can holds more of them.'],
    un04: ['Let the big ones sleep.', 'It lies out in the open among the sleepers. Lead the group round them.'],
    un01: ['You can see it from the water, and not climb to it. Your Pikmin can fly.', 'Throw them up onto the ledge from below, then go round and call them to it from behind.'],
    uf05: ['The way in begins under water.', 'Blue Pikmin take down the first wall; then all of them can work at the second.'],
    uf06: ['What you look for isn’t lying on the ledge. Wait, and keep your distance.', 'Throw at its head while it is up, and call everyone away as it dives.'],
    uf07: ['An island needs a bridge, and this one starts from the wrong side.', 'Blue Pikmin swim over and build it from there.'],
    uf10: ['It is the coolest place in there.', 'Go down through the pools with blue Pikmin, and stay in the water: the path beside it burns.'],
    un02: ['Red ones first, here.', 'It is up on a rock at the end of the beach. Throw some up, and they build the ramp down.'],
    un05: ['Too high to throw. Look for a way to climb.', 'Across from the ledge stands a climbing stick. Send the Pikmin up that.'],
    un09: ['Something here steals what you carry. Let it.', 'Have more Pikmin pull the other way than it can, all the way to the ship.'],
    ust3: ['It is at the bottom of the lake.', 'Only blue Pikmin get there. See to the two big jumpers before anyone lifts a thing.'],
    uf08: ['There is a drop in the way, and then a height. Each wants its own colour.', 'Bridge the drop first. Then the spring in the water takes you high enough to throw yellow ones up.'],
    un13: ['Fire on the way, water at the end.', 'Red ones clear the path and carry it home. Blue ones only bring it out of the pool.'],
    uf09: ['Not every mushroom stands still.', 'Strike its foot until it falls over, and be gone before it gets up.'],
    uf03: ['It is quiet in the round place, until you walk into the middle.', 'Yellow Pikmin open the stone walls, and reach high enough for what comes down.'],
    un08: ['Look around beside the ship.', 'A ledge runs all the way to it. Get blue Pikmin up there, and they follow you along.'],
    un10: ['That bridge is built from the far side.', 'Blue Pikmin go through the water and build it towards you.'],
    uf02: ['Look up, out over the water.', 'Throw blue Pikmin at it from the side until it comes down.'],
    ust2: ['It is the heaviest of all. Plan the way home first.', 'Two bridges lead to the great stump. Build both, and clear the sleepers from the way.'],
    un14: ['Go up, and up again.', 'Behind the thick stone wall the ledges climb one after another. Only yellow Pikmin reach the last.'],
    un06: ['A soft wall with two guards.', 'It is inside the stump. Lead the two yellow jumpers away, then knock the wall down.'],
    un03: ['Mind your Pikmin: something takes them from above.', 'It is in one of the three stumps by the pool. Beat what flies there as it swoops low.'],
    ust1: ['Something in the great stump has swallowed it.', 'It breathes in through a hole. Throw a Pikmin in there, and its soft back shows.'],
    uf04: ['Only yellow ones reach it, and yellow ones drown. So let them change colour.', 'The golden flower on a rock near by turns blue Pikmin yellow. Another one turns them back.'],
    uf11: ['It stands in water, in plain sight.', 'Blue Pikmin carry it, once what swims there is beaten.'],
    un11: ['No one colour gets you there.', 'Red for the box behind the fire, yellow for the stone wall, blue for the bridges in the water.'],
};

/** One that was put down on the way, whichever it is. */
export const MOVED_HINT: Hint = ['You have had it out of its place already.', 'It lies where it was dropped. The Map marks that spot while you are in the area.'];
export const ONION_HINTS: Readonly<Record<Colour, Hint>> = {
    red: ['You are not alone here. Look for something on three legs.', 'It stands near where you came down. Walk right up to it.'],
    yellow: ['Something like your first Onion stands in this wood.', 'The Map marks where it waits. Walk up to it, and it wakes.'],
    blue: ['There is a third kind of Pikmin, and it isn’t far.', 'The Map marks where its Onion waits. Walk up to it, and it wakes.'],
};
export const ELSEWHERE_HINT: Hint = ['Here you have done what you can for now.', 'Another area has something for the Pikmin you have.'];
/** He may be short of hands, or of one colour only, however many others he has. */
export const GROW_HINT: Hint = ['What is left takes more Pikmin, or a colour you have too few of.', 'Carry pellets to an Onion: each gives the most seeds at the Onion of its own colour. Creatures you beat give seeds at any.'];
