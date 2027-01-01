/* What each thing is for, in our own words, by the pack's own id. */

/** Food and drink: the Heart Points and the Flower Points it gives back. */
const FOOD: Readonly<Record<string, readonly [number, number]>> = {
    cake: [10, 0], mushroom: [5, 0], 'super-shroom': [10, 0], 'ultra-shroom': [50, 0], 'dried-shroom': [1, 0], 'honey-syrup': [0, 5], 'maple-syrup': [0, 10], 'jammin-jelly': [0, 50],
    'hot-dog': [5, 5], 'whacka-bump': [25, 25], 'dried-bouquet': [1, 0], 'mystic-egg': [5, 0], 'golden-leaf': [0, 10], 'keel-mango': [5, 0], coconut: [5, 0], 'cake-mix': [0, 1], 'fresh-pasta': [10, 5],
    'turtley-leaf': [0, 3], horsetail: [3, 0], 'peachy-peach': [1, 2], 'zess-dinner': [10, 10], 'zess-special': [20, 20], 'zess-deluxe': [40, 40], 'zess-tea': [0, 20],
    'space-food': [5, 0], 'icicle-pop': [0, 15], 'zess-frappe': [0, 20], 'shroom-cake': [10, 10], 'shroom-crepe': [30, 20], 'mousse-cake': [0, 15], 'fried-egg': [10, 0],
    'fruit-parfait': [10, 2], 'ink-pasta': [10, 30], spaghetti: [6, 4], 'choco-cake': [5, 15], 'mango-delight': [10, 3], 'inky-sauce': [0, 30], 'omelette-meal': [5, 5],
    'koopa-tea': [0, 7], koopasta: [7, 7], 'spicy-pasta': [10, 10], 'electro-pop': [0, 15], 'fire-pop': [0, 20], 'honey-candy': [0, 20], 'coco-candy': [3, 15],
    'jelly-candy': [0, 64], 'zess-cookie': [15, 15], 'koopa-bun': [0, 15],
};
/** What food does beside that. */
const ALSO: Readonly<Record<string, string>> = {
    'dried-bouquet': 'Better kept for a dish.',
    'cake-mix': 'Better in a dish.',
    'golden-leaf': 'Better in a dish.',
    'mystic-egg': 'Better in a dish.',
};

/** All the rest. */
const USES: Readonly<Record<string, string>> = {
    'thunder-bolt': 'Lightning on one foe, which may be stunned.',
    'thunder-rage': 'Lightning on every foe, wherever they are. Some are stunned.',
    'shooting-star': 'Stars rain on every foe, and may leave them confused.',
    'ice-storm': 'Cold on every foe, which may freeze. Best against what burns.',
    'fire-flower': 'Fire on every foe, which may go on burning.',
    'earth-quake': 'Shakes every foe on the ground or the ceiling. It tips shells over.',
    'boos-sheet': 'You can’t be hit for a few turns.',
    'volt-shroom': 'Whoever touches you takes a shock, for a few turns.',
    'repel-cape': 'Foes miss you more often for a few turns.',
    'ruin-powder': 'May confuse every foe, so that they hit one another.',
    'sleepy-sheep': 'May put every foe to sleep.',
    'pow-block': 'Shakes every foe on the ground or the ceiling a little. It tips shells over.',
    stopwatch: 'May stop every foe for a few turns.',
    'dizzy-dial': 'May make every foe dizzy, so that they miss.',
    'power-punch': 'The one you give it to hits harder for a few turns.',
    'courage-shell': 'The one you give it to takes less from each blow for a few turns.',
    'hp-drain-item': 'Takes Heart Points from a foe and gives them to you.',
    'trade-off': 'The foes grow stronger, and so does what you learn from the fight.',
    'mini-mr-mini': 'May shrink every foe, whose blows then do less.',
    'mr-softener': 'May make every foe soft, so that your blows do more.',
    'life-shroom': 'Gets you up again with 10 HP when you fall, by itself. Keep one for a boss.',
    'tasty-tonic': 'Cures poison and whatever else ails you.',
    'slow-shroom': 'Gives back some Heart Points each turn for a while.',
    'gradual-syrup': 'Gives back some Flower Points each turn for a while.',
    'point-swap': 'Heart Points and Flower Points change places. Use it when one is high and the other low.',
    'fright-mask': 'Scares some foes out of the fight. They leave nothing to learn from.',
    mystery: 'Anything can happen: it turns into one thing or another as you use it.',
    'inn-coupon': 'A night at an inn for nothing.',
    'hot-sauce': 'For cooking. Eaten as it is, it charges up the next blow.',
    'spite-pouch': 'Gives back half of each blow you take, for a few turns.',
    'shroom-fry': 'Gives back 6 HP and 2 FP.',
    'shroom-roast': 'Gives back 15 HP and 5 FP.',
    'shroom-steak': 'Gives back 30 HP and 10 FP.',
    mistake: 'What comes out when two things don’t go together. Gives back 1 HP and 1 FP.',
    'honey-shroom': 'Gives back 5 HP and 5 FP.',
    'maple-shroom': 'Gives back 5 HP and 10 FP.',
    'jelly-shroom': 'Gives back 5 HP and 50 FP.',
    'honey-super': 'Gives back 10 HP and 5 FP.',
    'maple-super': 'Gives back 10 HP and 10 FP.',
    'jelly-super': 'Gives back 10 HP and 50 FP.',
    'honey-ultra': 'Gives back 50 HP and 5 FP.',
    'maple-ultra': 'Gives back 50 HP and 10 FP.',
    'jelly-ultra': 'Gives back 50 HP and 50 FP.',
    'spicy-soup': 'Gives back 4 HP and 4 FP.',
    'zess-dynamite': 'A blast for every foe.',
    'snow-bunny': 'Gives back 15 HP, and freezes whoever eats it.',
    'coconut-bomb': 'A blast for one foe.',
    'courage-meal': 'So hard that it is thrown at a foe.',
    'egg-bomb': 'A blast for one foe.',
    'shroom-broth': 'Gives back a good deal, a little each turn.',
    'poison-shroom': 'Mostly takes half your Heart Points and poisons you. Now and then it gives them all back.',
    'love-pudding': 'You can’t be hit, give shocks or fall asleep: one of the three.',
    'meteor-meal': 'Gives back 7 HP at once and more each turn.',
    'trial-stew': 'Takes you down to 1 HP and no FP, and fills your Star Power.',
    'couples-cake': 'Gives both of you Heart Points each turn. Nobody can eat it alone.',
    'heartful-cake': 'Gives back 20 FP, and makes you soft for a while.',
    'peach-tart': 'You give shocks, are missed more often or fall asleep: one of the three.',
    'healthy-salad': 'Gives back 15 FP and cures poison.',
    'fresh-juice': 'Gives back 5 FP and cures poison.',
};

const points = ([hp, fp]: readonly [number, number]): string => [hp > 0 ? `${hp} HP` : '', fp > 0 ? `${fp} FP` : ''].filter(Boolean).join(' and ');

/** What a thing to use does; undefined for one nothing is written of. */
export function useOf(id: string): string | undefined {
    const food = Object.hasOwn(FOOD, id) ? FOOD[id] : undefined;
    if (!food) return Object.hasOwn(USES, id) ? USES[id] : undefined;
    const also = Object.hasOwn(ALSO, id) ? ALSO[id] : undefined;
    return [`Gives back ${points(food)}.`, also].filter(Boolean).join(' ');
}
