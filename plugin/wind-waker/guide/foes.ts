import type { EnemyPlace } from './enemy-filters.js';

/*
 * Every enemy of The Wind Waker by the name the Map draws it under (actors.ts), with how to beat it in a line or two to
 * read mid-fight, in our own words. A card shows its tip at every spoiler level, so an ordinary enemy's names no place,
 * no person and no turn of the story. What each rests on is in FOE_EVIDENCE (foes.test.ts).
 */

export interface TwwFoe {
    readonly tip: string;
    /** where it is met, on any visit, in the story's order: two sources agree on each (the commit names them). None:
     * the card has its tip and the list leaves it out, for the reason in `leftOut` */
    readonly places: readonly EnemyPlace[];
    /** places it is only met in on a later visit: being there says nothing of having met it */
    readonly later?: readonly EnemyPlace[];
    readonly boss?: true;
    readonly leftOut?: string;
}

export const TWW_FOES: Readonly<Record<string, TwwFoe>> = {
    Bokoblin: {
        tip: 'A few sword hits finish one, and a boomerang stuns it. If a group closes in, use a spin attack.',
        places: ['outset', 'great-sea', 'forsaken-fortress', 'dragon-roost-cavern', 'wind-temple', 'ganons-tower'],
    },
    Moblin: {
        tip: 'Its spear reaches far and blocks your sword. Let it attack and parry, or stun it with a boomerang first.',
        places: ['outset', 'forsaken-fortress', 'dragon-roost-cavern', 'forbidden-woods', 'earth-temple', 'wind-temple', 'ganons-tower'],
        later: ['outset'],
    },
    Miniblin: {
        tip: 'One hit finishes each, but they come in a crowd and may never stop coming. Spin to clear them, then move on.',
        places: ['forsaken-fortress', 'ganons-tower'],
    },
    Rat: {
        tip: 'One hit from any weapon is enough. It steals Rupees when it bumps you, and it’s quick: a boomerang catches it best.',
        places: ['forsaken-fortress', 'dragon-roost-cavern', 'tower-of-the-gods'],
    },
    Keese: {
        tip: 'Any weapon will do; a boomerang follows it as it flits. One on fire sets you alight, so hit it from a distance.',
        places: ['dragon-roost-cavern', 'tower-of-the-gods', 'earth-temple', 'ganons-tower'],
    },
    Kargaroc: {
        tip: 'It swoops, then climbs out of reach. Shoot it or throw a boomerang, or strike as it comes down.',
        places: ['dragon-roost-cavern', 'tower-of-the-gods'],
    },
    ChuChu: {
        tip: 'Wait till it pops up, then slash. Stun one that crackles before you touch it. A black one only light can hurt: it turns to stone, so throw it.',
        places: ['dragon-roost-cavern', 'forest-haven', 'forbidden-woods', 'tower-of-the-gods', 'earth-temple', 'wind-temple', 'ganons-tower'],
    },
    Magtail: {
        tip: 'Wait for it to rear up and parry: one blow finishes it. A plain hit only makes it roll into a ball, which you can lift.',
        places: ['dragon-roost-cavern'],
    },
    'Boko Baba': {
        tip: 'It swallows you if you stand close. A boomerang beats it in one throw; or stun it with a jump attack, then cut the stem.',
        places: ['forest-haven', 'forbidden-woods'],
    },
    Octorok: {
        tip: 'Hold up your shield and its own rock knocks it out. From the boat, use a boomerang, arrows or the cannon.',
        places: ['great-sea', 'forest-haven', 'forbidden-woods'],
    },
    Peahat: {
        tip: 'Your sword bounces off while it flies. Knock it down with a boomerang or the Deku Leaf’s gust, then strike. The big ones at sea fall the same way.',
        places: ['great-sea', 'forest-haven', 'forbidden-woods', 'wind-temple'],
        /* the big ones, which the sea's first crossing may not meet */
        later: ['great-sea'],
    },
    Gyorg: {
        tip: 'It rams the boat when you turn or slow down. Hop the boat over it, or stop and hit it with a boomerang, arrows or the cannon.',
        places: ['great-sea'],
    },
    'Big Octo': {
        tip: 'Hit every one of its eyes before it pulls you under. A boomerang can mark five at once; arrows and the cannon work too.',
        places: ['great-sea'],
    },
    Mothula: {
        tip: 'If it flies, a boomerang, an arrow or the Deku Leaf’s gust takes its wings off. Then chase it with your sword, and spin off what it throws.',
        places: ['forbidden-woods'],
    },
    Morth: {
        tip: 'They do no harm, but each one that clings slows you down. Roll or spin to shake them off; a boomerang clears several at once.',
        places: ['forbidden-woods'],
    },
    Dexivine: {
        tip: 'It grabs you if you come near. Any hit makes it let go and curl up, so throw a boomerang from outside its reach.',
        places: ['forbidden-woods', 'wind-temple'],
    },
    Armos: {
        tip: 'Its back is the soft spot. Shoot the eye to stun it, run round and strike the gem, then stand clear: it spins and blows up.',
        places: ['tower-of-the-gods', 'wind-temple'],
    },
    'Armos Knight': {
        tip: 'No blade hurts it. Toss a bomb in when its mouth opens, then run: it spins wildly before it blows up.',
        places: ['tower-of-the-gods', 'wind-temple'],
    },
    Beamos: {
        tip: 'Hit the eye with an arrow while it’s out. One that turns all the way round is easier with a bomb thrown at its head.',
        places: ['tower-of-the-gods'],
    },
    Bubble: {
        tip: 'Blow its flames out with the Deku Leaf and it drops: then smash it. Arrows work too. A blue one’s smoke stops you using your sword for a while.',
        places: ['tower-of-the-gods', 'earth-temple', 'wind-temple', 'ganons-tower'],
    },
    Wizzrobe: {
        tip: 'Listen for it to appear, then shoot before it casts. A boomerang stuns it long enough to use your sword.',
        places: ['tower-of-the-gods', 'wind-temple', 'ganons-tower'],
    },
    Darknut: {
        tip: 'Parry its swing to knock its armour off, or slip behind and cut the straps. A cape has to go first: burn or slash it. Bare, any weapon hurts it.',
        places: ['tower-of-the-gods', 'wind-temple', 'ganons-tower'],
    },
    Floormaster: {
        tip: 'Its grab takes you back to another room. Stay out of reach and shoot it with arrows; a boomerang stuns it.',
        places: ['forsaken-fortress', 'earth-temple', 'wind-temple'],
        later: ['forsaken-fortress'],
    },
    Poe: {
        tip: 'Weapons go straight through it. Shine light on it until it turns solid, then strike. If it gets inside you, every direction is reversed for a while.',
        places: ['earth-temple', 'ganons-tower'],
    },
    ReDead: {
        tip: 'Its scream freezes you. Come from behind, or stun it with light off the Mirror Shield, then use your sword.',
        places: ['earth-temple'],
    },
    Stalfos: {
        tip: 'A bomb scatters its bones. Go for the skull at once with your sword or a hammer, or it puts itself together again.',
        places: ['earth-temple', 'wind-temple', 'ganons-tower'],
    },
    Gohma: {
        tip: 'Swing from the tail that hangs through the roof, and the rock above drops on it. Three break the armour: then hook its eye, pull it in and slash.',
        places: ['dragon-roost-cavern', 'ganons-tower'],
        boss: true,
    },
    'Kalle Demos': {
        tip: 'Cut the vines it hangs from with the Boomerang. It drops and opens: slash the flower inside, then run before it shuts on you.',
        places: ['forbidden-woods', 'ganons-tower'],
        boss: true,
    },
    Gohdan: {
        tip: 'Shoot the eye in each palm, then both eyes of the head. When it drops, feed it a bomb.',
        places: ['tower-of-the-gods'],
        boss: true,
    },
    'Phantom Ganon': {
        tip: 'Knock his ball of light back with your sword until it hits him, then rush in and slash. If he appears beside you, parry.',
        places: ['forsaken-fortress', 'ganons-tower'],
        boss: true,
    },
    'Helmaroc King': {
        tip: 'Step aside when it pecks. While its beak is stuck, hit the mask with the Skull Hammer; once that breaks, use your sword on the head.',
        places: ['forsaken-fortress'],
        boss: true,
    },
    Jalhalla: {
        tip: 'Turn light on it with the Mirror Shield until it falls, lift it and throw it on the spikes. It bursts into Poes: beat all you can before they join up.',
        places: ['earth-temple', 'ganons-tower'],
        boss: true,
    },
    Molgera: {
        tip: 'Pull in its tongue with the Hookshot and slash. When it lets its young loose, hook each one and cut it down.',
        places: ['wind-temple', 'ganons-tower'],
        boss: true,
    },
    'Puppet Ganon': {
        tip: 'Cut the puppet’s blue strings with the Boomerang, then put a Light Arrow in the ball at the tip of its tail. It changes shape twice; the tail stays the weak spot.',
        places: ['ganons-tower'],
        boss: true,
    },
    Ganondorf: {
        tip: 'Guard, and parry as he swings to open him up. When your ally shoots at you, raise the Mirror Shield and send the arrow into him.',
        places: ['ganons-tower'],
        boss: true,
    },
    'Molgera Larva': {
        tip: 'Hook it out of the sand with the Hookshot, then slash. It may leave a heart.',
        places: [],
        leftOut: 'part of a boss’s fight, told on his card',
    },
    'Rat Hole': {
        tip: 'More keep coming out of it. Sprinkle All-Purpose Bait in front and they stop to trade with you instead.',
        places: [],
        leftOut: 'a hole in a wall',
    },
    'Blade Trap': {
        tip: 'Nothing beats it. Watch how it runs, wait for it to slide back, then go past.',
        places: [],
        leftOut: 'a trap, not a foe',
    },
    'Moblin Statue': {
        tip: 'It breathes fire at anyone in front of it, and nothing breaks it. Go round, or wait until the fire stops.',
        places: [],
        leftOut: 'a trap, not a foe',
    },
    Warship: {
        tip: 'Its shots land ahead of a boat on a straight line, so keep turning. Only your own cannon hurts it.',
        places: [],
        leftOut: 'one guide alone says where they sail',
    },
};
