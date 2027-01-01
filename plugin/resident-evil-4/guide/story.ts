import type { Condition } from '@mabelguide/sdk';
import { allOf, anyOf, beenIn, chaptersBehind, doneIn, doorOpened, holds, told, took } from '../marks.js';
import { roomId } from '../rooms.js';

/*
 * The story as Next shows it, by the game's own chapters: where to go, and the one trick there. A
 * step's title is on the Next card before it is reached, so it names a place or a thing to find, never
 * who waits there. Each `mark` is one the game itself makes (marks.ts): a flag of its story, a door
 * opened, a thing taken, a room entered. A thing that is used up says it was used too, and `needs` names
 * nothing that is set in place one at a time: what is in place already would read as missing.
 */

export interface StoryStep {
    readonly id: string;
    readonly title: string;
    readonly text: string;
    readonly room: number;
    readonly mark: Condition;
    /** what comes after can be reached without it, so only its own mark ends it, or its chapter's end */
    readonly stands?: true;
    readonly needs?: readonly string[];
    /** of two steps for one place, which he is at */
    readonly when?: Condition;
    /** the thing's own pin on that room's map */
    readonly pin?: string;
}

export interface StoryChapter {
    /** the game's own number for it */
    readonly no: string;
    readonly title: string;
    readonly steps: readonly StoryStep[];
}

const ON_LEFT_PATH: Condition = { at: roomId(0x11d) };
/* he has been to its end: the key from there is in his case, or its door is open */
const LEFT_PATH_WON = allOf(beenIn(0x11d), anyOf(holds('camp-key'), doorOpened(11)));
/** Where he is. Off both paths, the right-hand one once he has been on it, unless he won the left-hand one: he can come back for the other. */
const RIGHT_PATH_TAKEN = anyOf({ at: roomId(0x11e) }, allOf(beenIn(0x11e), { not: ON_LEFT_PATH }, { not: LEFT_PATH_WON }));
const PATH_LEFT_BEHIND = anyOf(doorOpened(12), doorOpened(15), beenIn(0x10f));

const VILLAGE: readonly StoryChapter[] = [
    {
        no: '1-1',
        title: 'The road to the village',
        steps: [
            { id: 'forest-road', room: 0x100, title: 'Follow the forest road', text: 'From the car, take the path to the first house, look inside, and leave it by the window upstairs. A dog is caught in a trap further along: free it, for it remembers. The gate past the bridge leads on.', mark: beenIn(0x101), pin: 'way_0' },
            { id: 'village', room: 0x101, title: 'Get through the village', text: 'In the village square, being seen starts a fight that ends by itself if you last. Keep moving, or hold the house with an upper floor: a shotgun hangs there. Push the ladders off its windows. Then take the gate by the farm road.', mark: beenIn(0x103), pin: 'way_2' },
            { id: 'farm', room: 0x103, title: 'Cross the farm', text: 'At the farm, the way on is the big gate at the far end, past the barns. Read the note on the tree first: it starts a hunt for blue medallions that earns a gun.', mark: beenIn(0x106), pin: 'way_1' },
            { id: 'ravine', room: 0x106, title: 'Reach the house in the ravine', text: 'Past the farm gate a boulder comes down the path: run, and press what the screen asks. Beyond the tunnel, shoot the men with dynamite before they throw. Break the lock off the last house, push the bookcase aside and look in the wardrobe.', mark: chaptersBehind(1) },
        ],
    },
    {
        no: '1-2',
        title: 'The valley',
        steps: [
            { id: 'emblem', room: 0x104, title: 'Find the two halves of the emblem', text: 'In the valley, one half is on a house’s roof along the left path: climb its ladder to the chest. The other chest is up on the right-hand cliff. Fit them together on the Keys and Treasures screen.', mark: anyOf(holds('hexagonal-emblem'), allOf(holds('emblem-right-half'), holds('emblem-left-half')), doorOpened(9)), pin: 'item_15' },
            { id: 'valley-gate', room: 0x104, title: 'Open the iron gate in the valley', text: 'The iron gate stands under the tower on the far side of the valley’s bridge. The whole emblem fits the hollow beside it.', mark: doorOpened(9), needs: ['hexagonal-emblem'] },
            { id: 'house-path', room: 0x107, title: 'Go under the old house', text: 'Behind the iron gate, go through the house and out of a window, then down into the wet tunnel. A boarded window down there hides a treasure.', mark: beenIn(0x105), pin: 'way_1' },
            { id: 'chief-key', room: 0x105, title: 'Take the key from the chief’s house', text: 'At the big house, turn the ball in the door until its mark matches the one on the panels beside it. The key is in the bedroom.', mark: took(2), pin: 'item_14' },
            { id: 'chief-leave', room: 0x105, title: 'Leave the chief’s bedroom', text: 'In the chief’s house, read his note, then go out by the bedroom’s other door.', mark: chaptersBehind(2) },
        ],
    },
    {
        no: '1-3',
        title: 'The church and the lake',
        steps: [
            { id: 'chief-front', room: 0x105, title: 'Leave by the chief’s front door', text: 'Downstairs in the chief’s house, search the kitchen and unlock the front door. Have the shotgun ready for the path back to the village.', mark: anyOf(doorOpened(6), beenIn(0x102)) },
            { id: 'village-door', room: 0x101, title: 'Open the crested door in the village', text: 'Back in the village, the locked door with a crest is on the house near the tower. The chief’s key opens it, and a hatch inside leads down.', mark: anyOf(doorOpened(2), beenIn(0x102)), needs: ['insignia-key'], pin: 'way_3' },
            { id: 'church-tunnel', room: 0x102, title: 'Take the tunnel to the church', text: 'Under the village house, shoot what glitters on the tunnel’s roof. The far end comes up by the graveyard, where a merchant waits.', mark: beenIn(0x108), pin: 'way_1' },
            { id: 'church-door', room: 0x108, title: 'Try the church door', text: 'Walk up through the graveyard to the church and try its door. What opens it is somewhere else.', mark: anyOf(told(44), beenIn(0x109)), pin: 'way_1' },
            { id: 'to-the-lake', room: 0x109, title: 'Go round by the quarry and the swamp', text: 'From the church, the wooden walkway on the right leads down to the quarry. Another boulder rolls there. In the swamp, trip wires hang between the trees: shoot the mines from far off.', mark: beenIn(0x10b) },
            { id: 'lake', room: 0x10b, title: 'Cross the lake', text: 'Save at the lake’s hut, then take the boat. Its harpoons never run out: throw them at whatever comes up, and steer round the floating trees. In the water, swim for the boat at once. At the end, press fast to cut the rope.', mark: chaptersBehind(3) },
        ],
    },
    {
        no: '2-1',
        title: 'The lake by night',
        steps: [
            { id: 'to-waterfall', room: 0x11b, title: 'Take the boat to the waterfall', text: 'From the hut on the shore, take the boat to the far side of the lake. The two blue flames mark a merchant’s cave, worth a stop before the waterfall.', mark: beenIn(0x10c), pin: 'way_1' },
            { id: 'waterfall', room: 0x10c, title: 'Get behind the waterfall', text: 'At the waterfall, shoot the chains so the hanging crates drop and make a way over, then pull the lever above to stop the water. What opens the church is in the cave behind. Shoot what grows out of the men’s heads, not their bodies.', mark: anyOf(took(9), told(23), doorOpened(3)), stands: true, pin: 'item_0' },
            { id: 'quarry-night', room: 0x119, title: 'Go back through the quarry', text: 'From the waterfall, the boat takes you to a landing under the quarry. Up there, keep away from the giant and shoot until it bends over, then climb its back and cut at what comes out. It takes a few rounds.', mark: beenIn(0x118), pin: 'way_0' },
            { id: 'church-open', room: 0x118, title: 'Open the church', text: 'Back at the church, set the round insignia in its door. Dogs come through the graveyard first.', mark: anyOf(doorOpened(3), beenIn(0x117)), needs: ['round-insignia'] },
            { id: 'church-lights', room: 0x117, title: 'Match the church’s coloured lights', text: 'Inside the church, use the left ladder and swing over by the hanging lamp to the panel. Turn the red light twice, the green three times and the blue once, and the bars open.', mark: told(11) },
            { id: 'church-leave', room: 0x117, title: 'Leave the church', text: 'You are two from here on. Tell her to wait or follow, and heal her as you heal yourself. Go down from the gallery and out by the church’s front door.', mark: chaptersBehind(4) },
        ],
    },
    {
        no: '2-2',
        title: 'Back over the farm',
        steps: [
            { id: 'village-night', room: 0x112, title: 'Go back under the graveyard', text: 'Outside the church, shoot the cart of barrels among the crowd. The tunnel under the graveyard leads back to the village.', mark: beenIn(0x111), pin: 'way_0' },
            { id: 'farm-night', room: 0x111, title: 'Cross the village to the farm', text: 'In the village, clear the square before you bring Ashley in, or tell her to hide in a metal bin. The farm gate is the way on.', mark: beenIn(0x113), pin: 'way_0' },
            { id: 'farm-gate', room: 0x113, title: 'Open the farm’s barred gate', text: 'At the farm, the gate by the barns is barred from behind. Lift Ashley up beside it and she opens it from the other side.', mark: anyOf(doorOpened(4), beenIn(0x11c)), pin: 'way_1' },
            { id: 'cabin', room: 0x11c, title: 'Run for the cabin', text: 'Past the farm, cross the bridge and get into the cabin at its end.', mark: told(14) },
            { id: 'cabin-hold', room: 0x11c, title: 'Hold the cabin', text: 'In the cabin, push the cupboards in front of the windows and shoot through the gaps. Go upstairs when you are told to, push the ladders off, and keep grenades for the stairs.', mark: chaptersBehind(5) },
        ],
    },
    {
        no: '2-3',
        title: 'Two ways to the cable cars',
        steps: [
            { id: 'two-paths', room: 0x11c, title: 'Choose a path at the lever', text: 'Outside the cabin, a lever opens one of two gates at a time. Each path has a hard fight and a gem of its own, and you can come back for the other until you go through the gate past the cable cars.', mark: anyOf(beenIn(0x11d), beenIn(0x11e)) },
            { id: 'path-end-left', room: 0x11c, title: 'Get to the end of the path', text: 'The last door of the left-hand path needs a key. One of the pair with chainsaws carries it: get up high, and blow up the barrels beside them.', mark: anyOf(doorOpened(11), PATH_LEFT_BEHIND), when: { not: RIGHT_PATH_TAKEN }, needs: ['camp-key'] },
            { id: 'path-end-right', room: 0x11c, title: 'Get to the end of the path', text: 'The last door of the right-hand path needs a key. It is in the second hut, past a giant; a rock above the path can be shot down on him.', mark: PATH_LEFT_BEHIND, when: RIGHT_PATH_TAKEN, needs: ['old-key'] },
            { id: 'cable-car', room: 0x10f, title: 'Ride the cable car', text: 'At the cable cars, shoot the two on the ledges with the rifle before you get in. On the way, shoot at the cars that pass.', mark: beenIn(0x11f), pin: 'way_1' },
            { id: 'barn', room: 0x11f, title: 'Go into the barn', text: 'In the barn, press what the screen asks at once. Shoot the bent back, and the red barrel beside it. When only the upper half is left, bring it down from the beams and shoot close up. Take the eye it leaves.', mark: anyOf(holds('false-eye'), doorOpened(8), beenIn(0x200)), pin: 'item_0' },
            { id: 'eye-gate', room: 0x10f, title: 'Open the gate that reads an eye', text: 'Go back out of the barn to the gate up the hill and hold up the eye. There is no way back to the village after it, so finish its treasures first.', mark: anyOf(doorOpened(8), beenIn(0x200)), needs: ['false-eye'], pin: 'way_2' },
            { id: 'drawbridge', room: 0x200, title: 'Cross the drawbridge', text: 'On the road past the gate, shoot the driver of the lorry that comes at you, then run with Ashley over the bridge at the top.', mark: chaptersBehind(6) },
        ],
    },
];

const CASTLE: readonly StoryChapter[] = [
    {
        no: '3-1',
        title: 'Into the castle',
        steps: [
            { id: 'ramparts', room: 0x202, title: 'Break the ramparts’ red gate', text: 'On the ramparts, shoot each catapult’s crew, or the red barrels beside them, one at a time. Then wind up the cannon and fire it at the gate.', mark: anyOf(told(112), beenIn(0x207)), pin: 'way_1' },
            { id: 'swords', room: 0x207, title: 'Put the two swords in their places', text: 'In the house behind the ramparts, one sword hangs on each floor. Swap them: each goes in the plaque of its own colour, gold with gold.', mark: told(130) },
            { id: 'castle-key', room: 0x203, title: 'Open the audience hall’s gate', text: 'In the audience hall, the big gate’s key is in a chest in a side room. Look for a red barrel by the door before you open it: company comes. On Easy the gate asks for no key.', mark: anyOf(doorOpened(14), told(15), beenIn(0x208)), pin: 'item_10' },
            { id: 'dungeon', room: 0x201, title: 'Open the castle’s dungeon', text: 'In the castle hall, horse heads breathe fire over the way on. The dungeon’s key hangs by the picture near them; the dungeon is down the other way.', mark: doorOpened(16), pin: 'item_0', needs: ['prison-key'] },
            { id: 'horse-heads', room: 0x201, title: 'Put out the horse heads’ fire', text: 'The lever is in the dungeon’s far cell. What sleeps there is blind and hunts by sound: walk, shoot a bell to draw it off, then hit the growth on its back.', mark: beenIn(0x208), pin: 'way_1' },
            { id: 'hall-of-water', room: 0x208, title: 'Get across the hall of water', text: 'In the hall of water, stand on one floor plate and leave Ashley on the other: a crank comes up. Lift her to the two cranks above and shoot whoever grabs her in the legs. The blocks they raise lead over.', mark: beenIn(0x204), pin: 'way_1' },
            { id: 'past-the-merchant', room: 0x204, title: 'Go on past the merchant’s room', text: 'By the chandelier hall there is a merchant and a shooting range. Then go down the corridor behind the typewriter.', mark: chaptersBehind(7) },
        ],
    },
    {
        no: '3-2',
        title: 'The sewer and the gardens',
        steps: [
            { id: 'sewer', room: 0x205, title: 'Find a way through the sewer', text: 'Down in the sewer, insects you can hardly see come at you: look for their shimmer. A valve drains the water, and the swinging blades let you by one at a time. The ladder leads up to the chandelier hall, and its red door to the gallery.', mark: beenIn(0x209) },
            { id: 'gallery-key', room: 0x209, title: 'Take the gallery key', text: 'In the gallery, the one in red has the key. He runs for the fixed gun: hide while it fires, and shoot when it stops.', mark: took(18) },
            { id: 'gallery-upstairs', room: 0x209, title: 'Open the gallery’s upper door', text: 'The gallery key opens the door on the gallery’s upper floor.', mark: doneIn(0x209, 2), needs: ['gallery-key'] },
            { id: 'gallery-pictures', room: 0x209, title: 'Set the gallery’s pictures right', text: 'Behind the gallery’s upper door, press each of the four switches once, then confirm.', mark: doneIn(0x209, 6) },
            { id: 'goat', room: 0x209, title: 'Reach the chest in the hall beyond', text: 'Past the pictures, one button by the upper door brings up a chest, and one under a vase in the side room puts out a bridge to it. Take the goat from the chest and keep it.', mark: anyOf(holds('goat-ornament'), doneIn(0x201, 7)), stands: true, pin: 'item_2' },
            { id: 'moonstone', room: 0x20b, title: 'Find both halves of the moonstone', text: 'In the hedge maze each half is at a fountain, one up on the terrace. Dogs hunt between the hedges: keep the shotgun out.', mark: anyOf(holds('blue-moonstone'), allOf(holds('moonstone-right-half'), holds('moonstone-left-half')), told(117)), pin: 'item_0' },
            { id: 'maze-door', room: 0x20b, title: 'Open the door past the maze', text: 'Fit the two halves together and set the stone in the door at the far side of the hedge maze. On Easy it may already be open.', mark: chaptersBehind(8) },
        ],
    },
    {
        no: '3-3',
        title: 'The dining rooms',
        steps: [
            { id: 'dining', room: 0x20c, title: 'Go through the dining rooms', text: 'In the dining room, ring the bell and shoot the bottle in the picture that turns up: a grille opens on a chest. Taking it brings a cage down with something blind inside, so be ready to shoot the lock off.', mark: beenIn(0x20f), pin: 'way_2' },
            { id: 'red-halls', room: 0x20f, title: 'Cross the red halls', text: 'In the red halls, a lever on the lower floor lifts the way to the far door. Before you go through it, break the lock on the left: a rocket launcher stands in a glass case.', mark: beenIn(0x206), pin: 'way_1' },
            { id: 'wall-hall', room: 0x206, title: 'Go into the hall at the end', text: 'Save at the merchant’s past the red halls, then go through the next door.', mark: chaptersBehind(9) },
        ],
    },
    {
        no: '3-4',
        title: 'The library',
        steps: [
            { id: 'free-ashley', room: 0x206, title: 'Shoot Ashley free', text: 'In the wall hall, take the rifle up to the platform and shoot the three clamps that hold her, by their edges. Then keep the men off her. The one in red has the key she needs.', mark: anyOf(told(68), beenIn(0x20d)) },
            { id: 'library', room: 0x20d, title: 'Get through the library as Ashley', text: 'In the library she has no gun: crawl under the tables, or throw a lamp. Two cranks open the way on.', mark: beenIn(0x20e), pin: 'way_0' },
            { id: 'stone-tablet', room: 0x20e, title: 'Find the stone tablet', text: 'In the dark rooms behind the library, one button is under a low table and another behind a cupboard you can push.', mark: anyOf(holds('stone-tablet'), doneIn(0x20e, 4), told(124)), pin: 'item_9' },
            { id: 'tile-picture', room: 0x20e, title: 'Mend the picture of tiles', text: 'Further on behind the library, slide the tiles until the crest is whole but for one place. The stone tablet is the last piece.', mark: told(124), needs: ['stone-tablet'] },
            { id: 'family-insignia', room: 0x20e, title: 'Take the family insignia', text: 'Past the picture of tiles, the insignia is in the statue. A chest comes up when you take it: the serpent inside is needed too. Then the suits of armour wake, so run and press what the screen asks.', mark: anyOf(took(17), told(38)), pin: 'item_0' },
            { id: 'back-to-leon', room: 0x20d, title: 'Open the way behind the blue door', text: 'Back in the library, set the family insignia in the dial behind the blue door.', mark: anyOf(doneIn(0x20d, 3), chaptersBehind(10)), needs: ['salazar-family-insignia'] },
            { id: 'ladder-to-leon', room: 0x20d, title: 'Go down to Leon', text: 'Turn the dial behind the library’s blue door until both pictures are right. The wall lifts, and the ladder behind it leads to Leon.', mark: chaptersBehind(10) },
        ],
    },
    {
        no: '4-1',
        title: 'Three ornaments and a tower',
        steps: [
            { id: 'lion', room: 0x222, title: 'Fetch the lion ornament', text: 'From the wall hall, the castle railway leads to a hall of fire. Shoot the man who drives each stone dragon. The lion is in the chest at the end.', mark: anyOf(holds('lion-ornament'), doneIn(0x201, 6)), pin: 'item_0' },
            { id: 'ornaments', room: 0x201, title: 'Set three ornaments in the castle hall', text: 'Ride back to the castle hall. The lion, the goat and the serpent open the barrier at its altar.', mark: told(69) },
            { id: 'queens-grail', room: 0x212, title: 'Bring back the queen’s grail', text: 'Off the hall of two statues is a room with four plates: put a statue on two, Ashley on one, and stand on the last. When the ceiling comes down, shoot its four red lights. When the drill comes for Ashley, shoot the two men on it.', mark: anyOf(holds('queens-grail'), doneIn(0x211, 1), told(123)), stands: true, pin: 'item_1' },
            { id: 'kings-grail', room: 0x216, title: 'Bring back the king’s grail', text: 'It stands in the knights’ hall, the other way from the hall of two statues. Taking it wakes the armour: a flash grenade kills what crawls out. On Easy it isn’t asked for.', mark: anyOf(took(10), told(123)), pin: 'item_0' },
            { id: 'grails', room: 0x211, title: 'Give each statue its grail', text: 'In the hall of two statues, the king’s grail goes to the king and the queen’s to the queen. Shoot the glitter from the statues along the corridor.', mark: anyOf(told(123), beenIn(0x213)) },
            { id: 'drawbridge-hall', room: 0x213, title: 'Bring down the hall’s bridge', text: 'In the drawbridge hall, clear the insects with your back to a wall and shoot down their nest. Pull the lever at the end, then shoot the chains that hold the bridge.', mark: beenIn(0x214), pin: 'way_1' },
            { id: 'clock-tower', room: 0x217, title: 'Free the clock tower’s wheels', text: 'In the clock tower, three wooden wedges jam the wheels, one on each floor. Shoot them out, then pull the lever at the top.', mark: told(33) },
            { id: 'throne-room', room: 0x215, title: 'Cross to the throne room', text: 'Go down the clock tower and over its bridge: the man with the rocket launcher first. The blind ones in the corridor after it hunt by sound, so use the bells.', mark: beenIn(0x229) },
            { id: 'drains', room: 0x221, title: 'Get out of the drains', text: 'At the end of the drains, switch the power on and call the lift, then last until it comes. Knock over a tank of nitrogen when you’re hunted, and shoot what freezes. Beating it is up to you, and it pays.', mark: chaptersBehind(11) },
        ],
    },
    {
        no: '4-2',
        title: 'The mine',
        steps: [
            { id: 'mine-rock', room: 0x223, title: 'Clear the rock in the mine', text: 'In the mine, one lever is beside the rock and one high up on the other side, by the power switch. They bring the cart with the dynamite: set it at the rock and stand back.', mark: beenIn(0x224), pin: 'item_0' },
            { id: 'furnace', room: 0x224, title: 'Get out of the furnace', text: 'In the furnace, the trapdoor in the middle has a lever, and it works once: pull it while a giant stands there. Beat the other as before, by its back.', mark: beenIn(0x21d), pin: 'way_1' },
            { id: 'seal-caves', room: 0x21d, title: 'Press the switch in both caves', text: 'In the caves of the seals, each side cave has a switch, and insects come when you press it. Both together open the way on.', mark: told(135) },
            { id: 'crushers', room: 0x21d, title: 'Get past the crushers', text: 'Past the caves, time the first two crushers and stop the next with the lever on the wall. Take the jewel off the stone lift, then ride up.', mark: chaptersBehind(12) },
        ],
    },
    {
        no: '4-3',
        title: 'The ruins below',
        steps: [
            { id: 'ruins-hatch', room: 0x225, title: 'Find the way down to the ruins', text: 'By the camp above the mine, turn the crank in the building at the back, and go down the hatch it opens. A lone tree has a nest in it.', mark: beenIn(0x21a), pin: 'way_2' },
            { id: 'mine-key', room: 0x21a, title: 'Find the key to the mine', text: 'In the ruins, watch for wolf traps and go up the ladder. The key is on a stone there, and two with chainsaws come once you are near: keep your back to a wall.', mark: took(19), pin: 'item_0' },
            { id: 'mine-door', room: 0x21a, title: 'Open the back door of the ruins', text: 'The mine key opens the door at the back of the ruins. When the ceiling comes down in the next room, shoot its four red lights.', mark: told(134), needs: ['key-to-the-mine'] },
            { id: 'mine-carts', room: 0x21b, title: 'Ride the mine carts', text: 'On the mine railway, shoot the lever to set off. Duck when the screen says so, shoot whoever jumps on, and shoot the next lever when it stops. At the end, press to jump, then fast to climb. The stone is in the room after.', mark: anyOf(holds('stone-of-sacrifice'), doneIn(0x225, 1), told(133)), pin: 'item_0' },
            { id: 'lion-door', room: 0x225, title: 'Open the door with the lion', text: 'Back at the camp above the mine, fit the stone of sacrifice into the lion’s door.', mark: anyOf(doneIn(0x225, 1), chaptersBehind(13)), needs: ['stone-of-sacrifice'] },
            { id: 'lion-lift', room: 0x225, title: 'Take the lift behind the lion', text: 'Go through the lion’s door and take the lift up to the tower.', mark: chaptersBehind(13) },
        ],
    },
    {
        no: '4-4',
        title: 'The tower',
        steps: [
            { id: 'statue-bridge', room: 0x226, title: 'Raise the bridge past the statue', text: 'On the statue bridge, first shoot the lock off the door across it. A lever on each side raises half the way: ride the statue’s moving hands to them. Then run, and press what the screen asks.', mark: beenIn(0x227), pin: 'way_0' },
            { id: 'tower-lift', room: 0x227, title: 'Take the tower’s lift', text: 'In the tower, stop the man who rolls the barrels, then push the two crates off the lift and set it going. Before the second lift, look for a chest on the ledge below.', mark: beenIn(0x228), pin: 'way_0' },
            { id: 'tower-top', room: 0x228, title: 'Go through the hall at the top', text: 'Save by the merchant first. In the hall, stay on the upper floor and shoot the big eye until the shell opens, then what is inside. Run when the jaws open. The free rocket launcher ends it at once.', mark: told(131) },
            { id: 'harbour', room: 0x22a, title: 'Go down to the harbour', text: 'Behind the hall at the top, slide down the rope and take the lift. The boat at the bottom leaves the castle for good: sell or fit its treasures first.', mark: chaptersBehind(14) },
        ],
    },
];

const ISLAND: readonly StoryChapter[] = [
    {
        no: '5-1',
        title: 'The island',
        steps: [
            { id: 'laser-gate', room: 0x300, title: 'Open the gate with the laser', text: 'At the island’s gate, a laser starts when you try the door. Turn the first mirror towards the second, and the second at the box beside the door.', mark: doorOpened(24) },
            { id: 'cliffs', room: 0x301, title: 'Climb to the base', text: 'On the island’s cliffs, keep clear of the falling rocks. A red barrel in the right-hand tunnel hides a chest.', mark: beenIn(0x303), pin: 'way_1' },
            { id: 'to-laboratory', room: 0x305, title: 'Find the laboratory', text: 'Go through the kitchen, past the wall of screens, to the hall with the shutter. When it drops, step back and shoot the men with dynamite through it.', mark: beenIn(0x306), pin: 'way_1' },
            { id: 'colour-lock', room: 0x307, title: 'Match the colours in the laboratory', text: 'Follow the signs to the operating room. On its panel, press blue once, green twice and red three times, and the inner door opens.', mark: anyOf(doorOpened(30), doorOpened(18)) },
            { id: 'freezer-card', room: 0x307, title: 'Take the freezer’s card', text: 'It lies by the body in the operating room. What gets up then grows back whatever you shoot off: run past it.', mark: anyOf(holds('freezer-card-key'), doorOpened(18)), pin: 'item_0' },
            { id: 'freezer', room: 0x308, title: 'Have the card written anew', text: 'In the freezer, the machine writes the card anew for the next door.', mark: anyOf(holds('waste-disposal-card-key'), doorOpened(23)), stands: true, needs: ['freezer-card-key'] },
            { id: 'infrared-scope', room: 0x308, title: 'Take the infrared scope', text: 'Turn off the cold in the freezer and take the infrared scope: on the rifle, it shows the growths to shoot in the ones that heal.', mark: anyOf(took(26), doorOpened(23)), pin: 'item_0' },
            { id: 'waste-door', room: 0x306, title: 'Open waste disposal', text: 'The new card opens the door at the back of the laboratory corridors.', mark: anyOf(doorOpened(23), beenIn(0x30b)), needs: ['waste-disposal-card-key'] },
            { id: 'waste-disposal', room: 0x30b, title: 'Go through waste disposal', text: 'The crane in waste disposal can pick men up and drop them. The cells are past it.', mark: anyOf(told(76), beenIn(0x30e)) },
            { id: 'cell-key', room: 0x309, title: 'Find the key to Ashley’s cell', text: 'The one with spikes in the research room carries it. Never let it hold you: shoot each growth the infrared scope shows, the last one on its back.', mark: anyOf(took(25), told(77)), pin: 'item_0' },
            { id: 'open-cell', room: 0x30c, title: 'Open Ashley’s cell', text: 'Try the radio up in the tower, past the research room, then go back to the cells with the key.', mark: anyOf(doorOpened(19), chaptersBehind(15)), needs: ['storage-room-card-key'] },
            { id: 'out-of-cell', room: 0x30c, title: 'Take Ashley with you', text: 'Go into the cell for her, then leave the cells together.', mark: chaptersBehind(15) },
        ],
    },
    {
        no: '5-2',
        title: 'Out through the rubbish',
        steps: [
            { id: 'crate-halls', room: 0x30b, title: 'Go down the rubbish chute', text: 'With Ashley, go back to waste disposal and drop down where the crane works. In the halls under it, push the big crates together. The bodies there aren’t all dead.', mark: beenIn(0x311) },
            { id: 'wrecking-ball', room: 0x311, title: 'Break the wall in the wrecking hall', text: 'In the wrecking hall, take Ashley to the cabin and guard her while she works the ball. It takes three swings.', mark: anyOf(doorOpened(32), beenIn(0x30d)), pin: 'way_0' },
            { id: 'tunnel-levers', room: 0x30d, title: 'Pull the tunnels’ two levers', text: 'In the island’s tunnels, send Ashley under the stuck shutter to raise it. Then you each take a lever: let go when the count reaches the middle.', mark: beenIn(0x30f), pin: 'way_1' },
            { id: 'lorry', room: 0x30f, title: 'Guard the lorry', text: 'Ashley drives and you shoot. Aim at the front of the lorry that chases you. When yours stops, climb up, throw the switch and get back on.', mark: beenIn(0x315) },
            { id: 'furnace-rooms', room: 0x316, title: 'Go on past the furnace rooms', text: 'Search the house at the end of the tunnel and save. The furnace rooms are through its far door.', mark: chaptersBehind(16) },
        ],
    },
    {
        no: '5-3',
        title: 'To the ruins',
        steps: [
            { id: 'lift-shaft', room: 0x317, title: 'Take the lift from the furnaces', text: 'Clear the furnace rooms and take the lift. In the scene at the top, every button the screen asks for counts: keep your hands on the pad.', mark: beenIn(0x318), pin: 'way_1' },
            { id: 'lasers', room: 0x318, title: 'Get past the lasers', text: 'In the laser corridor, wait for the gap in the first two sets. For the last one, press what the screen asks. The big chair in the room behind is a lift.', mark: beenIn(0x31a) },
            { id: 'cages', room: 0x31b, title: 'Get out of the hanging cages', text: 'In the cages, a switch in each lets you into the next and drops the last one. Shoot what follows you to make it let go. On solid ground, lead it past the barrels and shoot it when it comes up.', mark: beenIn(0x31d), pin: 'way_1' },
            { id: 'to-ruins', room: 0x31d, title: 'Go through the camp to the ruins', text: 'Past the cages, shoot the red barrel in the camp. The tent hides the way under, and the right-hand end of that passage a treasure.', mark: beenIn(0x31c), pin: 'way_1' },
            { id: 'panther', room: 0x31c, title: 'Find the panther piece', text: 'The great door in the ruins asks for three pieces. The first is up high: push the statue onto the pale floor, pull the lever, then use the one in the hut. The knife works well on the man who hunts you.', mark: anyOf(took(30), told(83)), pin: 'item_0' },
            { id: 'eagle', room: 0x31c, title: 'Find the eagle piece', text: 'It is near the top of the ruins’ tower. Shoot the small machines before they reach you, for they blow up.', mark: anyOf(holds('piece-of-the-holy-beast-eagle'), doneIn(0x31c, 5), told(83)), pin: 'item_1' },
            { id: 'ruins-tower', room: 0x31c, title: 'Win the last piece on the tower', text: 'On top of the ruins’ tower you have only a few minutes. When he hides behind his arm, shoot his legs, then close in with the knife or the shotgun. He leaves the serpent piece.', mark: anyOf(holds('piece-of-the-holy-beast-serpent'), doneIn(0x31c, 4), told(83)) },
            { id: 'ruins-door', room: 0x31c, title: 'Set the three pieces in the door', text: 'Run down from the ruins’ tower and put the panther, the eagle and the serpent in the great door.', mark: chaptersBehind(17) },
        ],
    },
    {
        no: '5-4',
        title: 'The camp',
        steps: [
            { id: 'camp', room: 0x320, title: 'Open the gates of the camp', text: 'In the island camp you have help from the air: take cover when the pilot says so. Shoot the big man with the gun before you ride the cable down. Two levers open the last gate.', mark: beenIn(0x321), pin: 'way_1' },
            { id: 'inner-yard', room: 0x321, title: 'Get out of the camp’s inner yard', text: 'In the inner yard, hold out until the way is clear. Then climb over the wreck and down into the hole.', mark: beenIn(0x325), pin: 'way_1' },
            { id: 'prison', room: 0x326, title: 'Go through the chapel and the prison', text: 'Search the chapel’s side room, then go on through the prison. One of the cells opens as you pass, and what comes out heals: have the infrared scope ready.', mark: beenIn(0x327), pin: 'way_1' },
            { id: 'emergency-lock', room: 0x327, title: 'Open the prison yard’s last gate', text: 'One of the men in the prison yard has the card for the lock. Shoot the archers, then the big man with the gun. With the lock off, press both buttons.', mark: anyOf(doorOpened(41), beenIn(0x329)), needs: ['emergency-lock-card-key'], pin: 'way_1' },
            { id: 'laboratory-end', room: 0x329, title: 'Find Ashley in the laboratory', text: 'Past the prison yard, go up to her.', mark: told(65) },
            { id: 'last-tunnels', room: 0x330, title: 'Go down through the last tunnels', text: 'From the laboratory, fight through the tunnels with Ashley to the door at their end.', mark: chaptersBehind(18) },
        ],
    },
    {
        no: 'Final',
        title: 'The last climb',
        steps: [
            { id: 'last-shop', room: 0x331, title: 'Get ready at the shore', text: 'On the shore under the tower stands the last merchant. Sell every treasure, fill every gun and save: past the lift there is no shop.', mark: beenIn(0x332), pin: 'way_1' },
            { id: 'building-site', room: 0x332, title: 'Win on the building site', text: 'On the building site, shoot the eyes on its legs until it falls, then climb on and use the knife on the big one, or a magnum. Barrels and swinging beams help. When a special rocket is thrown to you, fire it.', mark: told(54) },
            { id: 'jet-ski-key', room: 0x332, title: 'Get off the building site', text: 'On the building site, the key to the way out is thrown to you. Take the money, then run for the lift before the clock runs out.', mark: anyOf(told(85), beenIn(0x333)) },
            { id: 'sea-cave', room: 0x333, title: 'Get down to the sea cave', text: 'From the lift, go on down to the cave under the island and start the jet-ski with its key.', mark: anyOf(doneIn(0x333, 0), doneIn(0x333, 1)), needs: ['jet-ski-key'] },
            { id: 'ride-out', room: 0x333, title: 'Ride out to sea', text: 'On the jet-ski, hold forward the whole way out of the cave, press what the screen asks, and steer early for the ramps.', mark: doneIn(0x333, 1) },
        ],
    },
];

export const STORY: readonly StoryChapter[] = [...VILLAGE, ...CASTLE, ...ISLAND];
