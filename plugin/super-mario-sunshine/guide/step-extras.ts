import { actorLabelToSlug, type StepShow } from '@mabelguide/sdk';
import { ICON, YOSHI_ITEM } from '../icons.js';

/*
 * What each step of the story has beside its words: the picture of what it is about, from the
 * player's own disc, what he must have with him, and two hints of our own. The third hint is the
 * step's own text (hint-graph.ts). No hint names what comes later.
 */

export interface StepExtra {
    readonly shows?: [StepShow, ...StepShow[]];
    readonly needs?: readonly string[];
    readonly nudge: string;
    readonly more: string;
}

const who = (name: string): StepShow => ({ actor: actorLabelToSlug(name) });
const item = (id: string): StepShow => ({ item: id });
const icon = (id: string): StepShow => ({ icon: id });
const YOSHI = [YOSHI_ITEM];
const ROCKET = [ICON.rocket];
const SHADOW = who('Shadow Mario');

export const STEP_EXTRAS: Readonly<Record<string, StepExtra>> = {
    airstrip: { shows: [who('Piranha made of slime')], nudge: 'What FLUDD can do to a wall it can do to a mouth.', more: 'The heap of slime is in the middle of the runway. Wait until what rises there gapes at you.' },
    'clean-square': { shows: [who('Piranha made of slime')], nudge: 'You have done this once already, on the runway.', more: 'Work in from the edge of the slime to the heap in the middle of the square.' },
    'first-chase': { shows: [SHADOW], nudge: 'He is quick, but he doesn’t like getting wet.', more: 'Spray as you run: a light press lets you do both.' },
    'enter-bianco': { shows: [icon(ICON.shine)], nudge: 'The scribble in the square is a door.', more: 'It is at the foot of the big statue. Spray it, then jump at it.' },
    'bianco-hills-1': { shows: [who('Piranha made of slime')], nudge: 'The village wall has a mill wheel in it.', more: 'Let the water wheel lift you over the wall. The heap is by the lake on the other side.' },
    'bianco-hills-2': { shows: [who('Petey Piranha')], nudge: 'He is waiting at the highest point around here.', more: 'The sails of the big windmill go up to its roof. Once there, think of what a full belly does.' },
    'bianco-hills-3': { shows: [icon(ICON.shine)], nudge: 'The bridge has an underside.', more: 'Go along the platforms under it to the far cliff. The cave is above you there.' },
    'bianco-hills-4': { shows: [icon(ICON.redCoin)], nudge: 'Nobody has lost anything on the ground today.', more: 'Stay on the roofs and ropes of the village, and look between the two large mills.' },
    'bianco-hills-5': { shows: [who('Petey Piranha'), who('Poink')], nudge: 'Something in the village sticks to FLUDD, and that is useful.', more: 'He sleeps on the cliff behind the village. One big shot wakes him and brings him down.' },
    'bianco-hills-6': { shows: [icon(ICON.shine)], nudge: 'Dirty water has to come from somewhere.', more: 'Look at the back of the big windmill, across the lake.' },
    'bianco-hills-7': { shows: [SHADOW], nudge: 'He runs the same round again and again.', more: 'He goes round the village. Cut a corner instead of running behind him.' },
    'clean-boathouse': { shows: [who('Piranha made of slime')], nudge: 'Something by the water has gone under.', more: 'Head for the harbor side of the plaza, and deal with the plant as you did before.' },
    'enter-ricco': { shows: [icon(ICON.shine)], nudge: 'There is another scribble now.', more: 'Look at the wall of what came up out of the water.' },
    'ricco-harbor-1': { shows: [who('Gooper Blooper')], nudge: 'A cork holds a lot back, and so do arms.', more: 'He is up on the square above the harbor. Arms first, then his mouth.' },
    'ricco-harbor-2': { shows: [who('Blooper')], nudge: 'Not every squid here is against you.', more: 'The pier on the right has some to ride. Follow the coins on the water.' },
    'ricco-harbor-3': { shows: [item(ICON.rocket)], needs: ROCKET, nudge: 'Look for arrows, and for a box that isn’t blue.', more: 'Change nozzles on the way up through the cranes, then stand right under the cage.' },
    'ricco-harbor-4': { shows: [icon(ICON.shine)], nudge: 'The tower has a way in, only not at the bottom.', more: 'Climb beside it until you are level with the opening near its top, and hover over.' },
    'ricco-harbor-5': { shows: [who('Gooper Blooper'), item(ICON.rocket)], needs: ROCKET, nudge: 'He is back, and he has gone up in the world.', more: 'He is on the helipad. The box on the platform below it takes you to the grate.' },
    'ricco-harbor-6': { shows: [who('Blooper'), icon(ICON.redCoin)], nudge: 'You will want to be fast on the water.', more: 'Press the switch on the pier, then ride, and let the gold coins show the way.' },
    'ricco-harbor-7': { shows: [SHADOW], nudge: 'You needn’t be as high as he is.', more: 'He goes up from the ships into the girders. Water reaches him from below.' },
    'clean-lighthouse': { shows: [who('Piranha made of slime')], nudge: 'One more corner of the plaza is dirty.', more: 'It is the lighthouse. Make a clean path in from the edge first.' },
    'enter-gelato': { shows: [icon(ICON.shine)], nudge: 'By now you know what a scribble is.', more: 'This one is on the wall of the lighthouse.' },
    'gelato-beach-1': { shows: [icon(ICON.shine)], nudge: 'Some things on this beach grow when you water them.', more: 'The bud you want is halfway down the beach, by the round spit. What grows doesn’t last, so go in at once.' },
    'gelato-beach-2': { shows: [who('Plungelo')], nudge: 'A mirror on one foot is a seesaw.', more: 'Get the ones on top to one side, then come down hard on the other.' },
    'gelato-beach-3': { shows: [who('Wiggler')], nudge: 'He can’t be stopped, but he can be tripped.', more: 'Use the buds in the sand on his path, just as he walks over them.' },
    'gelato-beach-4': { shows: [icon(ICON.redCoin)], nudge: 'The tower has a hole in its top, and you can get above it.', more: 'Start from the hill behind it and slide. On the bird, see to the wings and tail first.' },
    'gelato-beach-5': { shows: [icon(ICON.shine)], nudge: 'Running isn’t the fastest way to move.', more: 'Dive on wet ground to slide, and take the gap in the cliff by wall kicks instead of the path.' },
    'gelato-beach-6': { shows: [icon(ICON.redCoin)], nudge: 'Get your feet wet.', more: 'The coral is off the far end of the beach. Look into its cracks, and watch the fish.' },
    'gelato-beach-7': { shows: [SHADOW], nudge: 'He takes the path. You don’t have to.', more: 'Be on the high ground before him and spray down.' },
    'enter-pinna': { shows: [icon(ICON.shine)], nudge: 'This time nobody has painted you a door.', more: 'Look on the west side of the plaza for something that fires.' },
    'pinna-beach-1': { shows: [who('Mecha Bowser')], nudge: 'Water alone won’t do for something this size.', more: 'Ride the roller coaster. What you need lies on its track.' },
    'pinna-beach-2': { shows: [who('Monty Mole'), who('Bob-omb')], nudge: 'He is very free with his bombs.', more: 'Wet one and it stops ticking. Then it is yours to throw.' },
    'pinna-beach-3': { shows: [icon(ICON.redCoin), who('Electro-Koopa')], nudge: 'Go aboard, and look at the cages too.', more: 'In the park, get on a pirate ship as it slows, and jump at the top of its swing.' },
    'pinna-beach-4': { shows: [who('Snooza Koopa')], nudge: 'Some of those eggs in the sand aren’t eggs.', more: 'Wake each with water, dodge, and strike while it is stuck.' },
    'egg-thief': { shows: [SHADOW], nudge: 'The plaza has something new today.', more: 'He is running round with it under his arm. You know what he doesn’t like.' },
    'pinna-beach-5': { shows: [who('Great Electro-Koopa')], nudge: 'Something on the back of the wheel keeps it going.', more: 'Climb the wire behind it. At the top, keep the grate between you and him.' },
    'pinna-beach-6': { shows: [icon(ICON.shine)], needs: YOSHI, nudge: 'One place on the carousel is free.', more: 'The egg is in the park. His colour comes from what he ate last, and the carousel wants an orange one.' },
    'pinna-beach-7': { shows: [SHADOW], nudge: 'He hardly climbs in here.', more: 'Stay on the paths inside the park and close behind him.' },
    'enter-sirena': { shows: [icon(ICON.shine)], needs: YOSHI, nudge: 'Something big and sweet is stuck in a pipe.', more: 'It is up on a roof in the plaza. You need somebody who eats fruit.' },
    'sirena-beach-1': { shows: [icon(ICON.shine)], nudge: 'The more you hit it, the more there are, and that is right.', more: 'Keep your back under the roof of a hut, where it can’t come, and spray until only tiny ones are left.' },
    'sirena-beach-2': { shows: [who('Boo')], nudge: 'The ghosts here are good for something.', more: 'In the lobby, water the pink ones and climb. The way on is a mouth.' },
    'sirena-beach-3': { shows: [icon(ICON.shine)], needs: YOSHI, nudge: 'You can see it from the lobby, but the way is over your head.', more: 'Fetch Yoshi’s fruit from upstairs first: start in the men’s washroom. Then find a bed that bounces.' },
    'sirena-beach-4': { shows: [icon(ICON.shine)], nudge: 'This house doesn’t mind if you help your luck along.', more: 'Spray the two big machines, then the board of question marks.' },
    'sirena-beach-5': { shows: [who('King Boo')], nudge: 'The wheel isn’t only a wheel.', more: 'One of its spaces gives way. Down there, something hot comes before something sweet.' },
    'sirena-beach-6': { shows: [icon(ICON.shine)], nudge: 'Three minutes: don’t aim for every spot.', more: 'Run with the water on, throw the barrels where it is thickest, and fill up in the sea.' },
    'sirena-beach-7': { shows: [SHADOW, who('Boo')], nudge: 'Not every one of them is him.', more: 'Listen: there is music when the real one is near. He also holds the brush.' },
    'enter-noki': { shows: [icon(ICON.shine)], nudge: 'Nobody looks at it directly, as a rule.', more: 'Stand where the light falls near the Shine Gate, and look up.' },
    'noki-bay-1': { shows: [who('Monty Mole'), who('Bob-omb')], nudge: 'Somebody up there has dammed it.', more: 'The marks on the rock push out ledges when they are wet. Climb by them to the top of the falls.' },
    'noki-bay-2': { shows: [who('Gooper Blooper')], nudge: 'An old Noki on the shore stands in the right place.', more: 'High on the rock behind him is a square of another colour. The ways it opens close again soon.' },
    'noki-bay-3': { shows: [icon(ICON.redCoin), icon(ICON.coin)], nudge: 'A coin is a breath of air in here.', more: 'The Hover Nozzle steers you. Let the rushing water carry you up once.' },
    'noki-bay-4': { shows: [who('Eely-Mouth')], nudge: 'He isn’t angry. He has toothache.', more: 'Dive into the pool under the falls, stay over each black tooth and let the water run.' },
    'noki-bay-5': { shows: [icon(ICON.shine)], nudge: 'He swims, and you needn’t.', more: 'Go left along the shore over what floats.' },
    'noki-bay-6': { shows: [icon(ICON.shine)], nudge: 'The great shell is open, if you get that high.', more: 'Go by the ropes from one shell to the next, and bounce.' },
    'noki-bay-7': { shows: [SHADOW], nudge: 'What goes up that cliff comes down again.', more: 'Hit him near the top of the falls, and be at the bottom when he lands.' },
    'turbo-nozzle': { shows: [SHADOW], nudge: 'He is in the plaza again, and he carries something.', more: 'Look by the boathouse.' },
    'rocket-nozzle': { shows: [SHADOW, item(ICON.rocket)], nudge: 'He is in the plaza once more.', more: 'Look up, at the roofs near the lighthouse.' },
    'enter-pianta': { shows: [item(ICON.rocket)], needs: ROCKET, nudge: 'The gate has a top, and now you can reach it.', more: 'Go round to the grass on the hill behind it before you blast off.' },
    'pianta-village-1': { shows: [who('Chain Chomplet')], nudge: 'They are as hot as they look.', more: 'Cool one down first, then take it by the tail. The pond in the middle does the rest.' },
    'pianta-village-2': { shows: [icon(ICON.shine)], nudge: 'The path down is good for sliding.', more: 'Take the left side of the village and hop the fence where it ends.' },
    'pianta-village-3': { shows: [item(ICON.squirt)], nudge: 'The village has an underside too.', more: 'Turn right after the bridge. Somebody in a big hat stands by the hole you want.' },
    'pianta-village-4': { shows: [who('Chain Chomp')], nudge: 'He needs a bath, and he won’t go by himself.', more: 'Pull up what holds him. He goes away from you, so stand on the side the hot spring isn’t.' },
    'pianta-village-5': { shows: [icon(ICON.shine)], needs: YOSHI, nudge: 'Water won’t move orange slime.', more: 'Somebody by the bridge can. Take him down to the mushrooms under it.' },
    'pianta-village-6': { shows: [icon(ICON.shine)], nudge: 'The slime moves where somebody is in it.', more: 'They are all on the ground, none on a roof. Go to the mayor when the tenth is clean.' },
    'pianta-village-7': { shows: [SHADOW], nudge: 'Don’t walk where he walked.', more: 'Spray him from the side of his trail.' },
    'enter-corona': { shows: [icon(ICON.shine)], nudge: 'The water has changed what you can reach.', more: 'Swim to the Shine Gate and look behind it.' },
    finish: { shows: [item(ICON.hover), item(ICON.rocket)], needs: ROCKET, nudge: 'The last part is all about coming down hard.', more: 'There are five marks round the tub. Each wants a blast and a ground pound.' },
};
