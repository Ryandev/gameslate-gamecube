import type { Hint } from '../../pikmin/guide/both-games.js';

/*
 * The chat's own hints, in our own words: for each thing Next can pick, a nudge and then the place or
 * the one trick. The third is what Next itself says (hint-graph.ts). No name of what he hasn't found.
 */

/** By the id of the treasure. */
export const TREASURE_HINTS: Readonly<Record<string, Hint>> = {
    'treasure-142': ['The way to it isn’t shut, only blocked by something light.', 'West of the ship lies a paper bag. Enough Pikmin on top press it flat.'],
    'treasure-87': ['Where one bag gave way, so will the next.', 'Go on west past the first bag. The one behind it takes more weight.'],
    'treasure-47': ['You can see it, but you can’t climb to it. You don’t have to.', 'Stand as high as you can on its north-east side, and throw over the edge.'],
    'treasure-73': ['Somebody is lying on what you want, and is hot to the touch.', 'Go to the north-west with red Pikmin only, and start from behind.'],
    'treasure-71': ['Two that live up there are in the way. Deal with them before anyone carries.', 'On the heights in the far north. When it is quiet, throw from the east side.'],
    'treasure-157': ['Not everything lies on top of the ground.', 'Walk the ones who smell what is buried to the north-east of the ship.'],
    'treasure-62': ['Not everything lies on top of the ground, and the way home is wet today.', 'It is on the ledge north of the ship. Let the pond run dry first.'],
    'treasure-42': ['The grass in the south is prettier than it is safe.', 'Look twice at the flowers: one of them is watching you.'],
    'treasure-155': ['It is only a little too high.', 'At the east edge, stand on the ground west of the ledge and throw.'],
    'treasure-173': ['It lies high, but the ground around it isn’t equally low.', 'Behind the black gate, throw from the east side.'],
    'treasure-185': ['There is more than one way up over the water’s edge.', 'In the south-west, find where the edge dips, or use the seesaw block and your partner.'],
    'treasure-44': ['Two gates stand before it, and they aren’t alike.', 'Any Pikmin take down the black one in the north. The one behind it crackles: that is for one colour.'],
    'treasure-130': ['Not everything lies on top of the ground, and this one is up high as well.', 'South of the ship, throw those who smell what is buried up from the north-east.'],
    'kit-11': ['This one opens a new place to land, and it is the heaviest here.', 'It is across the long bridge in the far west. Count strength, not heads.'],
    'treasure-72': ['Somebody in the lake is carrying it about.', 'Go in east of the ship with blue Pikmin, and stay behind it.'],
    'treasure-118': ['Too high to throw to. Something in the water there goes up and down.', 'In the far north, put yourself on one seesaw block and more Pikmin on the other.'],
    'treasure-172': ['One colour flies higher than the rest.', 'In the north-east, throw yellow Pikmin from the north side of the block.'],
    'treasure-140': ['One gate, one colour to open it, and another colour to carry.', 'Go to the north-west with yellow Pikmin for the gate and blue ones for the way back.'],
    'treasure-77': ['One colour flies higher than the rest.', 'It is on the tall stump in the middle of the north. Keep throwing until enough are up there.'],
    'treasure-152': ['The lake hides something, and those who can find it can’t swim.', 'Take the water away: a gate at the east side, and a clog behind it.'],
    'treasure-53': ['Those who find it aren’t those who bring it home.', 'Dig south-west of the ship, then change the carriers before they reach the water.'],
    'treasure-76': ['Nothing guards it but its weight.', 'Every one of the hundred you take out has to be of the strongest kind.'],
    'treasure-50': ['The path in the south goes farther than it looks.', 'A gate that crackles, a pond, and one that spits boulders at the end: bring yellow and blue Pikmin.'],
    'treasure-183': ['Let it sleep as long as you can.', 'In the east, come from behind and throw many at once.'],
    'treasure-45': ['It is half in the ground, and nobody minds you digging.', 'In the east, past the long bridge and the black gate beside the gas.'],
    'treasure-27': ['One of these flowers isn’t one.', 'In the south-east, send in a few to wake it, call them back, and then throw from behind.'],
};

/** By the id of the cave, before he goes in. */
export const CAVE_HINTS: Readonly<Record<string, Hint>> = {
    'emergence-cave': ['The west is where this day goes on.', 'Press both paper bags flat, and the white gate is behind them.'],
    'subterranean-complex': ['There is a hole across the water.', 'On the east side. Let blue Pikmin build the bridge, and everyone can come.'],
    'frontier-cavern': ['Somebody left a ramp half built.', 'In the far north, build it up to the top of the rock.'],
    'hole-of-beasts': ['A gate stands before the north-west corner.', 'It is a black one: any Pikmin knock it down, but it takes a while.'],
    'white-flower-garden': ['That bag won’t move for a hundred of the ordinary kind.', 'In the north. Put your heaviest on it.'],
    'bulblax-kingdom': ['It crackles, so send those who don’t mind.', 'Yellow Pikmin open the gate up north-west of the ship.'],
    'snagret-hole': ['The ground before it isn’t empty.', 'At the south end, walk ahead alone and see what comes up.'],
    'citadel-of-spiders': ['The nearest way down is open already.', 'In the west, in a hollow.'],
    'gluttons-kitchen': ['It crackles, so send those who don’t mind.', 'Yellow Pikmin open the gate in the north-west.'],
    'shower-room': ['The lake is hiding a door.', 'A gate at the east side for yellow Pikmin, the clog behind it for blue ones, and the water is gone.'],
    'submerged-castle': ['Nobody but the swimmers is coming on this trip.', 'In the far north, under the water. Take blue Pikmin, and as many as you can.'],
    'cavern-of-chaos': ['It is close by, and it goes deep.', 'South of the ship, with nothing in the way.'],
    'hole-of-heroes': ['Grow everyone you have before this one.', 'Up on the high ground in the south-east, past the bridge and both black gates.'],
    'dream-den': ['Leave no colour at home for this one.', 'In the far east, past the bridge and the black gate beside the gas.'],
};

/** By the colour of the Onion. */
export const ONION_HINTS: Readonly<Record<'red' | 'yellow' | 'blue', Hint>> = {
    red: ['You are not the only one here who stands on three legs.', 'It is not far from the ship. The Map has its place.'],
    yellow: ['There is another Onion in this area.', 'The Map has its place. Walk up to it.'],
    blue: ['There is another Onion in this area, behind a gate that crackles.', 'Bring yellow Pikmin: they knock the gate down.'],
};

/** While he is down a cave: the place is another each time, so only what holds everywhere. */
export const DOWN_HINT: Hint = ['Look before you lead: leave the group by the pod and walk ahead alone.', 'Fetch what is near first, and know where the hole down is before you fight what is big.'];
export const GROW_HINT: Hint = ['You are short of hands today.', 'Pellets near the Onions are the quickest seeds, and one of the Onion’s own colour gives the most.'];
export const FLOWER_HINT: Hint = ['No Onion helps you with this one.', 'Some flowers down a cave change the Pikmin you throw in. A cave you have finished grows them again.'];
export const ELSEWHERE_HINT: Hint = ['This place can wait.', 'Another area has more for the Pikmin you have now. Next says which.'];
