import { COLOUR_NAMES } from '../flags.js';
import type { Colour } from '../stages.js';

/*
 * How each ship part is fetched, in our own words: where it is without naming it, who can bring it
 * and what stands in the way. Nothing says on which day: that is the player's own plan. The fewest
 * who can lift it is the disc's own number (tools/disc.test.ts compares them).
 */

export interface PartNotes {
    readonly id: string;
    /** the id of the area it is in */
    readonly area: string;
    /** said while he hasn't seen it, so it names neither the part nor what holds it */
    readonly where: string;
    /** the fewest who can lift it */
    readonly least: number;
    /** all who carry must be of this colour */
    readonly carriers?: Colour;
    /** a few of each of these too, for what is on the way */
    readonly helpers?: readonly Colour[];
    readonly how: string;
}

export const PART_NOTES: readonly PartNotes[] = [
    { id: 'ust5', area: 'impact-site', where: 'In the hollow behind the box', least: 20, how: 'Set 10 Pikmin on the box to push it aside. Then throw 20 at the engine: they carry it to the ship on their own.' },
    { id: 'un12', area: 'impact-site', where: 'In a shell in the pond, past the big stump', least: 20, carriers: 'blue', helpers: ['yellow'], how: 'The way is over the stump and through its stone wall: the bomb rocks for it are in the box by the hollow. Throw a few blue Pikmin into the shell while it is open and call them out before it shuts, again and again, until it gives up. Knock down the white wall by the beach, or nobody can carry it home.' },

    { id: 'ust4', area: 'forest-of-hope', where: 'Behind the soft wall by the ship', least: 40, how: 'Nothing guards it but its weight. The flowers near the ship and the small creatures behind the wall give enough Pikmin to lift it.' },
    { id: 'uf01', area: 'forest-of-hope', where: 'On a rise behind a stone wall, near where the yellow Onion waits', least: 20, helpers: ['yellow'], how: 'Yellow Pikmin with bomb rocks open the wall; there are some lying by it and more in the tin can. Beat the sheargrubs behind it before anyone lifts the part.' },
    { id: 'un07', area: 'forest-of-hope', where: 'Behind the thick stone wall, past the first stone wall', least: 30, helpers: ['yellow'], how: 'A thick stone wall takes more bomb rocks than the plain one, so bring all you can find. The sheargrubs in front of it eat Pikmin: beat them first.' },
    { id: 'un04', area: 'forest-of-hope', where: 'On the open ground behind the stone walls', least: 30, helpers: ['yellow'], how: 'Yellow Pikmin open the stone wall on the way. Spotted sleepers lie about: go round, or beat them one at a time from behind.' },
    { id: 'un01', area: 'forest-of-hope', where: 'On a ledge over the shallow water', least: 30, how: 'Throw 30 Pikmin up onto the ledge from below. Then walk through the water yourself, come up behind them and call them to the part. A spotted sleeper lies near.' },
    { id: 'uf05', area: 'forest-of-hope', where: 'Behind two walls, the first of them under water', least: 30, helpers: ['blue', 'yellow'], how: 'Blue Pikmin take down the wall in the water and then the next. The beetle inside spits boulders: keep everyone to its sides, and beat it before you carry.' },
    { id: 'uf06', area: 'forest-of-hope', where: 'On the far ledge past the box by the water', least: 15, helpers: ['blue', 'yellow'], how: 'Yellow Pikmin blow up the stone wall, and blue ones push the box from the water. What comes out of the ground on the ledge holds the part: throw Pikmin at its head while it is up, and call them all away when it dives.' },
    { id: 'uf07', area: 'forest-of-hope', where: 'On the island in the big pond', least: 20, helpers: ['blue'], how: 'Two bridges lead to it. One can only be begun from the water, so blue Pikmin build it. With both up, any colour can carry it back.' },

    { id: 'uf10', area: 'forest-navel', where: 'At the bottom of the stepped pools', least: 15, carriers: 'blue', how: 'It lies under water all the way, so only blue Pikmin can fetch it. The path beside the pools has jets of fire: keep them in the water.' },
    { id: 'un02', area: 'forest-navel', where: 'On the rock between two ramps, at the end of the beach', least: 25, helpers: ['red'], how: 'The creatures on the beach breathe fire, so go with red Pikmin. Throw some up to build the ramp, and it can be carried down.' },
    { id: 'un05', area: 'forest-navel', where: 'On a high ledge near where the blue Onion waits', least: 15, how: 'The ledge is too high to throw to. Send the Pikmin up the climbing stick across from it: they walk over to the part from there.' },
    { id: 'un09', area: 'forest-navel', where: 'Inside a thief that lives by the beach', least: 25, how: 'The creature that drags your finds to its hole has swallowed it. Let it take hold of something and have more Pikmin pull the other way: being dragged to the ship hurts it. Do it until it drops the part.' },
    { id: 'ust3', area: 'forest-navel', where: 'Deep in the lake beside the beach', least: 40, carriers: 'blue', how: 'It takes 40 blue Pikmin, for it lies in deep water. Two big frogs live there: spread out when their shadow falls on you, and beat both before you lift it.' },
    { id: 'uf08', area: 'forest-navel', where: 'On the rock across the drop, past the jets of fire', least: 15, carriers: 'yellow', helpers: ['red', 'blue'], how: 'Behind the hard wall by the lake, build the bridge over the drop. Throw 15 yellow Pikmin up the first step, have blue ones open the spring in the water, and ride it up to throw the yellow ones again. Let red ones carry it past the fire.' },
    { id: 'un13', area: 'forest-navel', where: 'In a pool at the very end of the path of fire', least: 20, carriers: 'blue', helpers: ['red'], how: 'Blue Pikmin bring it out of the pool. Then call them off and let as many red ones carry it: the path back is lined with jets of fire.' },
    { id: 'uf09', area: 'forest-navel', where: 'Inside a walking mushroom, in the dark place full of glowing caps', least: 30, carriers: 'red', how: 'Swarm it until it falls over, throw everyone on it, and call them back as soon as it gets up: its dust turns Pikmin against you. There is fire on the way out, so red ones should carry.' },
    { id: 'uf03', area: 'forest-navel', where: 'In the round place behind a thick stone wall and a plain one', least: 20, helpers: ['yellow'], how: 'Yellow Pikmin blow up both stone walls, with a hard wall between them. What comes down inside stamps: stay under its body, throw yellow ones up at it, and call everyone off when it shakes.' },

    { id: 'un08', area: 'distant-spring', where: 'On the ledge beside the ship', least: 20, how: 'Lead the Pikmin along the ledge, a few at a time so that none fall in the water. Nothing guards it.' },
    { id: 'un10', area: 'distant-spring', where: 'On the beach beyond the bridge', least: 30, how: 'Build the bridge to get there. A big spotted sleeper lies near it: beat it from behind, or it wakes when you carry past.' },
    { id: 'uf02', area: 'distant-spring', where: 'Inside a floating creature, far out over the water', least: 20, carriers: 'blue', how: 'Go with blue Pikmin. Beat what swims there first; then throw Pikmin up at the floating one until it comes down, and stay out from in front of it, for it blows them away.' },
    { id: 'ust2', area: 'distant-spring', where: 'In the great stump across two bridges', least: 50, helpers: ['blue'], how: 'The heaviest of them all. The second bridge can only be reached through water, so blue Pikmin build it. Clear the sleepers from the way home before 50 of them set off.' },
    { id: 'un14', area: 'distant-spring', where: 'At the top of the ledges past the thick stone wall', least: 10, helpers: ['yellow'], how: 'Yellow Pikmin open the stone wall by the ship. From there the ledges climb one after another to the part. Mind the sleepers on the ground below.' },
    { id: 'un06', area: 'distant-spring', where: 'In the stump with a soft wall across it', least: 30, carriers: 'blue', how: 'Two yellow frogs guard the wall: lead them away or beat them, then knock it down. Blue Pikmin can carry it home through the water.' },
    { id: 'un03', area: 'distant-spring', where: 'In one of the three stumps by the pool', least: 25, how: 'Flying creatures pick up Pikmin here: beat them as they swoop low. Blue ones can carry it straight through the water, past the sleepers.' },
    { id: 'ust1', area: 'distant-spring', where: 'In the great stump nearest the ship, entered from its far side', least: 30, how: 'A beetle that spits boulders has swallowed it. Keep everyone to its sides, stop up the hole it breathes in by with a thrown Pikmin, and strike its soft back while it chokes.' },
    { id: 'uf04', area: 'distant-spring', where: 'On a high rock in the far pond', least: 20, carriers: 'blue', helpers: ['yellow'], how: 'Only yellow Pikmin can be thrown that high, and there is water all round. A golden flower on a rock near it turns what you throw in yellow: ride the spring up to it with 20 blue ones. They fetch the part down, and blue ones carry it home.' },
    { id: 'uf11', area: 'distant-spring', where: 'On a stone in the far pond', least: 15, carriers: 'blue', how: 'It stands in water, so bring blue Pikmin, and beat what swims there before they carry it.' },

    { id: 'un11', area: 'final-trial', where: 'At the far end of the area', least: 40, helpers: ['red', 'yellow', 'blue'], how: 'It takes all three colours to open the way: red past the fire to push the box, yellow with bomb rocks for the stone wall, blue for the bridges in the water. Then go in with as many as you have.' },
];

export const notesOf = (id: string): PartNotes | undefined => PART_NOTES.find(p => p.id === id);

/** What stands for a part's name until he has seen it: where it is, which also tells one from another. */
export const unseenTitle = (where: string): string => `Ship part ${where.charAt(0).toLowerCase()}${where.slice(1)}`;

/** What to bring, in a line: "20 blue Pikmin, and some yellow". */
export function bringLine({ least, carriers, helpers = [] }: PartNotes): string {
    const lower = (c: Colour): string => COLOUR_NAMES[c].toLowerCase();
    const more = helpers.map(lower);
    const some = more.length > 1 ? `${more.slice(0, -1).join(', ')} and ${more.at(-1)}` : more[0];
    const who = carriers ? `${least} ${lower(carriers)} Pikmin` : `${least} Pikmin of any colour`;
    return some === undefined ? who : `${who}, ${carriers ? 'and some' : 'some of them'} ${some}${carriers ? ' ones' : ''}`;
}
