import { AREA } from '../stages.js';

/*
 * The seven courses, told in our own words: each episode's place and its one trick, the two Shine
 * Sprites no episode is about, and where 100 coins come easiest. The commit names the sources.
 */

/** Where something is, as a pin the player's own disc gives: the place and the pin's id. */
export type Spot = readonly [place: string, pin: string];

export interface Telling {
    readonly title: string;
    readonly how: string;
    readonly spot?: Spot;
    /** no egg hatches before the plaza has given Yoshi */
    readonly yoshi?: true;
    /** what he must have, or have done, first */
    readonly needs?: string;
    /** the place where its eight red coins are, counted as they are taken */
    readonly redsIn?: string;
}

export interface Extra extends Telling {
    /** the episode it is had in, or from */
    readonly episode: number;
    /** it is there from that episode's start, not once its own Shine Sprite is held */
    readonly fromTheStart?: boolean;
}

export interface Course {
    readonly id: string;
    readonly name: string;
    /** its first ten Shine Sprites are ten times this, and on */
    readonly course: number;
    readonly area: number;
    readonly episodes: readonly Telling[];
    readonly extras: readonly Extra[];
    readonly hundred: Telling;
}

const at = (place: string, pin: string): { spot: Spot } => ({ spot: [place, pin] });
const switchFirst = (time: string): string => `Go back into its secret course: this time you keep FLUDD. A ground pound on the red switch brings out eight red coins, for ${time}.`;

export const COURSES: readonly Course[] = [
    {
        id: 'bianco-hills',
        name: 'Bianco Hills',
        course: 0,
        area: AREA.bianco,
        episodes: [
            { title: 'clear the way to the windmill', how: 'Past the village, ride the water wheel’s paddles over the wall. Wash a way up to the heap of slime by the lake, then spray into the plant’s open mouth.', ...at('bianco-hills', 'shine_0_0') },
            { title: 'the plant on the big windmill', how: 'Cross the bridge, circle up the windmill and ride a sail to its roof. Fill Petey Piranha’s open mouth with water, then ground pound his belly. Three times.', ...at('bianco-hills', 'way_bianco_arena_0') },
            { title: 'the cave across the lake', how: 'Drop to the platforms under the bridge and hover from one to the next to the far cliff, then climb to the cave. FLUDD is taken as you go in: wait and watch each moving block before you jump.', ...at('bianco-hills', 'way_bianco_secret_2_0') },
            { title: 'red coins in the village', how: 'All eight are up high round the white houses. Bounce on the ropes from roof to roof; the last floats between the two large mills, whose platforms turn when you spray the blades.', ...at('bianco-hills', 'shine_3_0') },
            { title: 'the plant wakes up', how: 'Petey sleeps on the cliff behind the village. Let a Poink stick to FLUDD’s nozzle, fill it and fire it at him. In the air he is brought down the same way; on the ground, fill his mouth and pound his belly.', ...at('bianco-hills', 'shine_4_0') },
            { title: 'the hole behind the windmill', how: 'Behind the windmill, across the lake, dirty water runs out of an opening. Inside, stay on the rising side of every turning block.', ...at('bianco-hills', 'way_bianco_secret_1_0') },
            { title: 'chase Shadow Mario round the village', how: 'He runs circles round the village. Keep him in sight and keep spraying: once he has had enough he falls over. Touch him then.', ...at('bianco-hills', 'shine_6_0') },
            { title: 'red coins over the lake', redsIn: 'bianco-hills', needs: 'The Rocket Nozzle, from the red box here.', how: 'Most hang from the web of ropes above the water. The red box, once it is solid, gives you the blast to reach them; the last two are low, by the platforms to the cave and near a lily pad.', ...at('bianco-hills', 'shine_7_0') },
        ],
        extras: [
            { title: 'Red coins in the cliff cave', redsIn: 'bianco-secret-2', episode: 3, how: switchFirst('a minute'), ...at('bianco-hills', 'way_bianco_secret_2_0') },
            { title: 'Red coins behind the windmill', redsIn: 'bianco-secret-1', episode: 6, how: switchFirst('a minute and a half'), ...at('bianco-hills', 'way_bianco_secret_1_0') },
        ],
        hundred: { title: '100 coins in Bianco Hills', how: 'Try episode 8. Water the rings of flowers, spray the small mills and the treetops, and drive the rolling Pokeys into walls.', ...at('bianco-hills', 'shine_100_0') },
    },
    {
        id: 'ricco-harbor',
        name: 'Ricco Harbor',
        course: 1,
        area: AREA.ricco,
        episodes: [
            { title: 'the squid on the quay', how: 'Cross the ships and the swinging grates to the square above the harbor. When Gooper Blooper slaps a tentacle down, grab the end and pull it off. With the way clear, pull the cork from his mouth.', ...at('ricco-harbor', 'shine_10_0') },
            { title: 'the Blooper race', how: 'Mount a Blooper at the right-hand pier: gold coins lead you to the tunnel. Finish the course inside in under 45 seconds: touch a wall head on and you lose a life.', ...at('ricco-harbor', 'way_ricco_secret_1_0') },
            { title: 'the cage above the harbor', how: 'Follow the arrows up through the cranes and grates. The red box on the way has the Rocket Nozzle: from right under the cage, one blast takes you to the Shine Sprite.', ...at('ricco-harbor', 'shine_12_0') },
            { title: 'into the tall tower', how: 'The way in is near the top of the tower. Hover across from the beam beside it. Inside, walk against the turn of each log and jump from its high side.', ...at('ricco-harbor', 'way_ricco_secret_2_0') },
            { title: 'the squid on the helipad', how: 'The red box is on the platform under the helipad. Blast up to the grate and flip through its trapdoor. It is the same fight as before, but he now spins his arms: jump over them.', ...at('ricco-harbor', 'shine_14_0') },
            { title: 'red coins by Blooper', how: 'The red switch on the pier starts it. Mount a Blooper and ride along the trail of gold coins; all eight lie on or near it. Two minutes is plenty for two rounds. Jump as you come back in to land on the pier.', ...at('ricco-harbor', 'shine_15_0') },
            { title: 'chase Shadow Mario over the harbor', how: 'He climbs from the ships to the girders. You needn’t follow him all the way: he waits when you fall behind, and you can hit him from below.', ...at('ricco-harbor', 'shine_16_0') },
            { title: 'Yoshi and the leaping fish', needs: 'Yoshi: his egg here wants a durian.', yoshi: true, how: 'Yoshi’s egg by the market wants a durian: ground pound the raised button on the fruit tanks until one drops. With purple juice, turn a leaping fish into a raft; eat a coconut on the way and pink juice makes the next ones rise. Spray the orange slime off the cage.', ...at('ricco-harbor', 'shine_17_0') },
        ],
        extras: [
            { title: 'Red coins in the tower', redsIn: 'ricco-secret-2', episode: 4, how: switchFirst('a minute and a half'), ...at('ricco-harbor', 'way_ricco_secret_2_0') },
            { title: 'The Blooper race again, faster', episode: 2, how: 'Choose episode 2 again and finish the same race in under 40 seconds. Keep off the edges, and hop the low walls near the end.', ...at('ricco-harbor', 'way_ricco_secret_1_0') },
        ],
        hundred: { title: '100 coins in Ricco Harbor', how: 'Try episode 3 or 8. The manholes and their tunnels hold dozens, more float over the water and along the girders, and Bloopers drop some when stomped.', ...at('ricco-harbor', 'shine_101_0') },
    },
    {
        id: 'gelato-beach',
        name: 'Gelato Beach',
        course: 2,
        area: AREA.gelato,
        episodes: [
            { title: 'a castle out of the sand', how: 'Halfway down the beach, spray the bud by the round spit of land and go in at the arch before the castle crumbles. Inside, sand blocks give way under you: keep moving, and rest on the orange ones.', ...at('gelato-beach', 'way_gelato_secret_1_0') },
            { title: 'tip the three mirrors', how: 'Climb onto each mirror from a palm tree. Spray a Plungelo to the edge until it teeters, then ground pound the opposite side to throw it off. One mirror has one, the next two, the last three.', ...at('gelato-beach', 'shine_21_0') },
            { title: 'stop the raging Wiggler', how: 'Wait by a bud on his path and water it as he comes: the sand trips him up. Ground pound the part of him the arrow points to. Three times.', ...at('gelato-beach', 'shine_22_0') },
            { title: 'the bird made of sand', how: 'From the hilltop behind the tower, slide down the coins and bounce into the hole in the top. On the bird, take the wing tips and tail first, stand on its side when it banks, and hop to the tower’s top for the eighth red coin.', ...at('gelato-beach', 'way_gelato_secret_2_0') },
            { title: 'race Il Piantissimo to the hilltop', how: 'Talk to the man in the Pianta suit on the beach. The flag is on the hilltop behind the tower: dive onto wet ground to slide, then wall kick up the gap in the cliff.', ...at('gelato-beach', 'shine_24_0') },
            { title: 'red coins in the reef', how: 'The coral grows off the beach’s far end, by the cabana with the café tables. Six coins sit in its cracks and two swim with the orange fish: let those come away from the coral before you chase.', ...at('gelato-beach', 'shine_25_0') },
            { title: 'chase Shadow Mario up the hill', how: 'He goes round by the path up the hill. Cut across the high ground and spray him as he passes below.', ...at('gelato-beach', 'shine_26_0') },
            { title: 'bring the biggest watermelon', how: 'It lies on the hilltop. Clear the Cataquacks off the beach first, then push the melon down slowly, close to the cliff, and over the boards to the smoothie hut. A knock bursts it.', ...at('gelato-beach', 'shine_27_1') },
        ],
        extras: [
            { title: 'Red coins in the castle of sand', redsIn: 'gelato-secret-1', episode: 1, how: switchFirst('a minute'), ...at('gelato-beach', 'way_gelato_secret_1_0') },
            { title: 'A picture under the sand', episode: 1, how: 'A bud grows in a dent of the cliff behind the tower. Water it for a flight of sand steps, then go on spraying the wall behind them until a picture shows.', ...at('gelato-beach', 'shine_29_0') },
        ],
        hundred: { title: '100 coins in Gelato Beach', how: 'Try episode 8. Push the melons into a wall: each gives three coins and grows back, ten times over. Stunned Cataquacks give more.', ...at('gelato-beach', 'shine_102_0') },
    },
    {
        id: 'pinna-beach',
        name: 'Pinna Park',
        course: 3,
        area: AREA.pinna,
        episodes: [
            { title: 'the giant in the park', how: 'Follow Shadow Mario through the gate to the pool. From the roller coaster, pick up the water rockets on the track and fire them at the giant: four hits. Spray its bullets and flames in between.', ...at('pinna-beach', 'way_pinna_park_0') },
            { title: 'the cannon on the beach', how: 'Spray the mole’s bombs to put them out, then throw them back at him. Three hits open his cannon. Inside, blocks come and go in turn: run on as the next ones appear.', ...at('pinna-beach', 'way_pinna_secret_1_0') },
            { title: 'red coins on the pirate ships', how: 'In the park, board a ship as it slows and take the coins at the top of its swing. The rest are on and under the green cages: knock the Electro-Koopas off the wire from the other side.', ...at('pinna-park', 'shine_32_0') },
            { title: 'the wilting sunflowers', how: 'The shells asleep on the beach are Snooza Koopas. Spray one awake, step aside as it leaps, and ground pound it while it is stuck in the sand. Clear them all.', ...at('pinna-beach', 'shine_33_0') },
            { title: 'the Ferris wheel that won’t stop', how: 'Climb the wire behind the wheel, spraying the green panels to flip them. At the top, hit the big Koopa through the grate, from the side it isn’t on.', ...at('pinna-park', 'shine_34_0') },
            { title: 'a Yoshi for the carousel', yoshi: true, how: 'Hatch the egg in the park with the fruit it asks for, then feed him pineapple or papaya to turn him orange. Ride him to the empty place on the carousel.', ...at('pinna-park', 'egg_0') },
            { title: 'chase Shadow Mario round the park', how: 'He keeps to the paths inside the park and hardly climbs. Stay behind him with the water on.', ...at('pinna-beach', 'way_pinna_park_0') },
            { title: 'balloons from the coaster', how: 'Burst twenty balloons from the car: you get three laps. Aim ahead of them when the car is fast, and save bunches for the slow climbs.', ...at('pinna-park', 'shine_37_0') },
        ],
        extras: [
            { title: 'Red coins in the beach cannon', redsIn: 'pinna-secret-1', episode: 2, how: switchFirst('a minute'), ...at('pinna-beach', 'way_pinna_secret_1_0') },
            { title: 'Red coins under the carousel', redsIn: 'pinna-secret-2', needs: 'An orange Yoshi, and the Shine Sprite of episode 6 first.', episode: 6, how: 'Take an orange Yoshi to the carousel again. This time you keep FLUDD: a ground pound on the red switch brings out eight red coins, for two minutes.', ...at('pinna-park', 'egg_0') },
        ],
        hundred: { title: '100 coins in Pinna Park', how: 'Try episode 2. The mole’s cannon on the beach goes on firing bullets, and each one you spray gives a coin.', ...at('pinna-beach', 'shine_103_0') },
    },
    {
        id: 'sirena-beach',
        name: 'Sirena Beach',
        course: 4,
        area: AREA.sirena,
        episodes: [
            { title: 'the shadow that ate the hotel', how: 'Talk to the hotel’s manager at the top of the beach. Spray the great shadow and it splits, again and again, down to tiny ones. Keep under a hut’s roof, where they can’t reach, and spin as you spray.', ...at('sirena-beach', 'shine_40_0') },
            { title: 'ghosts in the lobby', how: 'Spray the pink Boos: each turns into a block to stand on. Climb them to the top floor and into the statue’s mouth. In the course beyond, bounce from one Stu to the next over the gaps.', ...at('hotel-delfino', 'way_sirena_secret_1_0') },
            { title: 'the Shine Sprite in the pool', how: 'The lobby’s Yoshi wants a pineapple. From the men’s washroom, jump up through the leak and work from room to room by what you can spray or pound, to the crates. Then ride him to the open room upstairs, let the bed there bounce you to the attic, and drop in over the pool.', ...at('hotel-delfino', 'shine_42_0') },
            { title: 'win at the casino', how: 'Spray both big slot machines until they show three sevens. Then spray the board of question marks, top row first, until it makes a Shine Sprite: a pipe is behind it.', ...at('casino-delfino', 'way_sirena_secret_2_0') },
            { title: 'the king under the roulette wheel', how: 'Ground pound the purple space on the wheel to go down. Spray King Boo to spin his reels. When fruit comes, throw a hot pepper at him first and any other fruit while his mouth burns. Three times.', ...at('casino-delfino', 'way_sirena_arena_0') },
            { title: 'wash the whole beach', how: 'You have three minutes. Run with the water on, throw the barrels at the thickest slime and refill in the sea. The clock stops when it is clean enough; the manager has your Shine Sprite.', ...at('sirena-beach', 'shine_45_0') },
            { title: 'chase Shadow Mario in the hotel', how: 'Some of the Shadow Marios here are Boos. The real one has the paintbrush, and his music plays when he is near.', ...at('hotel-delfino', 'shine_46_0') },
            { title: 'red coins in the hotel', redsIn: 'hotel-delfino', how: 'Ground pound the switch in the lobby: you have five minutes. They are on every floor, both washrooms and the pool included; the last two are in rooms you drop into from the attic.', ...at('hotel-delfino', 'shine_47_0') },
        ],
        extras: [
            { title: 'Red coins past the statue', redsIn: 'sirena-secret-1', episode: 2, how: switchFirst('a minute and a half'), ...at('hotel-delfino', 'way_sirena_secret_1_0') },
            { title: 'Red coins behind the casino board', redsIn: 'sirena-secret-2', episode: 4, how: switchFirst('a minute'), ...at('casino-delfino', 'way_sirena_secret_2_0') },
        ],
        hundred: { title: '100 coins in Sirena Beach', how: 'Try episode 3. Put out the torches outside, then look in lamps and furniture on each floor. Once Yoshi is with you, let him eat the Boos.', ...at('sirena-beach', 'shine_104_0') },
    },
    {
        id: 'noki-bay',
        name: 'Noki Bay',
        course: 5,
        area: AREA.noki,
        episodes: [
            { title: 'unblock the waterfall', how: 'The water here burns. Climb the shell steps, ride the hanging baskets by filling the jar at the other end, and spray painted marks to push out ledges. At the top, throw the mole’s own bombs back at him.', ...at('noki-bay', 'shine_50_0') },
            { title: 'the squid in the ruins', how: 'Cross to the old Noki on the shore. High on the rock behind him is a brown square: spray it and paths open in the wall for a short time. Another one higher up leads to Gooper Blooper.', ...at('noki-bay', 'shine_51_0') },
            { title: 'red coins in a bottle', how: 'You start inside the bottle. Steer with the Hover Nozzle: gold coins give you air. The rushing column takes you to one red coin, and the last two are on and in the little castle.', ...at('noki-secret-2', 'shine_52_0') },
            { title: 'the eel with bad teeth', how: 'Go up the cliff by the rope and dive into the waterfall’s pool. Over each black tooth, keep the Hover Nozzle running until it is white. Pick up coins for air while he hides.', ...at('noki-bay', 'way_noki_arena_0') },
            { title: 'race Il Piantissimo along the shore', how: 'He waits at the top of the rope. The flag stands on the shore, all the way left. He swims: beat him by hopping across the floating platforms.', ...at('noki-bay', 'shine_54_0') },
            { title: 'into the high shell', how: 'Follow the ropes from one shell stair to the next, bouncing on each to reach the one above, up to the big shell. The course inside is all wall kicks: run at the wall on a slant.', ...at('noki-bay', 'way_noki_secret_1_0') },
            { title: 'chase Shadow Mario down the waterfall', how: 'He climbs the cliff by the waterfall, then dives back to the bottom. Get your hits in near the top, and wait for him below.', ...at('noki-bay', 'shine_56_0') },
            { title: 'the fish made of coins', redsIn: 'noki-depths', how: 'Dive where the eel was. The coins swim as one fish that comes apart and forms again. Go through it for the red ones and leave the gold, or there is too little fish left to see.', ...at('noki-bay', 'way_noki_depths_0') },
        ],
        extras: [
            { title: 'Red coins in the high shell', redsIn: 'noki-secret-1', episode: 6, how: switchFirst('a minute and a half'), ...at('noki-bay', 'way_noki_secret_1_0') },
            { title: 'The golden bird on the cliff', episode: 4, how: 'All the way left on the shore, behind the sandy strip, is a narrow crack. Wall kick up to a doorway in it, follow the tunnel to a big hole and let it shoot you up. Spray the golden bird there.', ...at('noki-bay', 'shine_59_0') },
        ],
        hundred: { title: '100 coins in Noki Bay', how: 'Try episode 6. About fifty lie on the water behind the start, and the tunnels in the left cliff are full of them.', ...at('noki-bay', 'shine_105_0') },
    },
    {
        id: 'pianta-village',
        name: 'Pianta Village',
        course: 6,
        area: AREA.pianta,
        episodes: [
            { title: 'three hot-headed pups', how: 'Wait by the pond in the middle. Spray a Chain Chomplet until it turns blue, take it by the tail and fling it into the water. Keep off the burning trail they leave.', ...at('pianta-village', 'shine_60_0') },
            { title: 'race Il Piantissimo up the giant palm', how: 'The flag is up the giant palm at the far side. Dive and slide down the path on the left of the village, hop the fence at the end and run up the trunk.', ...at('pianta-village', 'shine_65_0') },
            { title: 'get FLUDD back from the fire', how: 'FLUDD is taken at the start. Turn right after the bridge and go round to the hole by the Pianta in the big hat: it leads under the village and up beside FLUDD. Then wash the mayor, on the golden mushroom.', ...at('pianta-village', 'shine_62_0') },
            { title: 'a bath for the big Chain Chomp', how: 'Pull his chain to free him. He turns away from where you stand, so steer him to the hot spring. Spray him blue, then drag him by the tail round the pool until he falls in.', ...at('pianta-village', 'shine_61_0') },
            { title: 'the way in under the village', how: 'Hatch the Yoshi by the bridge with fruit from the tree at the back. Jump down to the mushrooms under the bridge and spray the orange slime off the flat one. In the course, face where you want to go before a Pianta throws you.', ...at('pianta-village', 'way_pianta_secret_1_0') },
            { title: 'ten Piantas under the slime', how: 'You have three minutes. All ten are at ground level: look for the slime that stirs, and wash each one until he shines. Then talk to the mayor.', ...at('pianta-village', 'shine_63_0') },
            { title: 'chase Shadow Mario past his burning trail', how: 'His trail burns this time. Keep to one side of it and spray from there.', ...at('pianta-village', 'shine_66_0') },
            { title: 'red coins at the festival', redsIn: 'pianta-village', how: 'The coins are in the grass, the trees, the hot spring, the boxes and under the village; the last waits high in the great tree. Ride a drifting tuft of fluff to the cloud with the Shine Sprite.', ...at('pianta-village', 'shine_67_0') },
        ],
        extras: [
            { title: 'Red coins under the village', redsIn: 'pianta-secret-1', episode: 5, how: switchFirst('a minute and a half'), ...at('pianta-village', 'way_pianta_secret_1_0') },
            { title: 'Water the sun', episode: 8, fromTheStart: true, how: 'From the giant palm at the back, cross its leaf to the tower with a sun on it. Look up and spray the sun in the sky.', ...at('pianta-village', 'shine_69_0') },
        ],
        hundred: { title: '100 coins in Pianta Village', how: 'Try episode 5. Knock down the beehives and let Yoshi eat the bees, pound the nose of the statue in the hot spring, and follow the mushrooms under the village.', ...at('pianta-village', 'shine_106_0') },
    },
];
