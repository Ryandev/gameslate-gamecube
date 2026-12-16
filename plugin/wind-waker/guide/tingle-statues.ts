import type { RewardTier } from '@gameslate/sdk';

/*
 * The five Tingle Statues, one per main dungeon: which dungeon, where in it, and how to make the
 * chest appear. Our own words, cut from the git-ignored private/wind-waker/master-tingle-statues.md
 * and checked with `gameslate-plugin overlap`. GameCube game only: the HD remake dropped the Tingle
 * Tuner and lets plain bombs do the job. Numbered 1-5 in dungeon order, as the game's item numbers
 * (TINGLE_STATUE_1..5) run.
 */

export interface TingleStatueGuide {
    /** a stable kebab id, by dungeon: 'tingle-statue-dragon' */
    readonly id: string;
    /** the statue's number, 1-5 */
    readonly no: number;
    /** the statue's name as the game shows it, e.g. "Dragon Tingle Statue" */
    readonly name: string;
    /** the dungeon it lies in */
    readonly dungeon: string;
    /** where in the dungeon and how to get it, one to three sentences, second person */
    readonly where: string;
    /** catalogue item ids it takes: the Tingle Tuner and what reaching the spot needs */
    readonly needItems: readonly string[];
    /** true for a statue a save can lose for good (none the sources name) */
    readonly missable?: boolean;
}

/** what every statue shares: the Tuner, the link cable and the bomb's price, said once */
export const TINGLE_STATUE_RULE =
    'Each statue needs a Game Boy Advance linked to the GameCube with the Tingle Tuner in your pack. Steer Tingle’s aim to the red question mark on the small screen and drop one of his bombs (10 Rupees) on it to raise the chest.';

/* the amounts are the ones the game's Tingle hands over (README, Caveats: not yet seen on screen) */
/* counted by the statues brought to Tingle Island: 50 Rupees each, and a bonus with the fifth */
export const TINGLE_STATUE_REWARD: readonly RewardTier[] = [
    { count: 1, text: '50 Rupees on Tingle Island, and 50 for each statue after' },
    { count: 5, text: 'A 500-Rupee bonus' },
];

const s = (
    no: number,
    key: string,
    name: string,
    dungeon: string,
    where: string,
    ...needItems: string[]
): TingleStatueGuide => ({
    id: `tingle-statue-${key}`,
    no,
    name,
    dungeon,
    where,
    needItems: ['tingle-tuner', ...needItems],
});

export const TINGLE_STATUES: readonly TingleStatueGuide[] = [
    s(1, 'dragon', 'Dragon Tingle Statue', 'Dragon Roost Cavern', 'In the room behind the door you open by pulling a hook with the Grappling Hook. Aim the bomb at the question mark in the small nook, then swing over with the Grappling Hook to open the chest.', 'grappling-hook'),
    s(2, 'forbidden', 'Forbidden Tingle Statue', 'Forbidden Woods', 'One room holds this and the chest with Treasure Chart 1. Bomb the question mark and open what appears.', 'boomerang', 'deku-leaf'),
    s(3, 'goddess', 'Goddess Tingle Statue', 'Tower of the Gods', 'On the north passage of the first floor: after you ride the elevators up twice, hop onto the lone platform mid-room and bomb the mark.'),
    s(4, 'earth', 'Earth Tingle Statue', 'Earth Temple', 'On B1, in the north room with the hanging chain bridge: float round the corner to a platform with the Deku Leaf and bomb the question mark.', 'deku-leaf', 'command-melody'),
    s(5, 'wind', 'Wind Tingle Statue', 'Wind Temple', 'In the room where Floormasters carry Makar off: after planting the trees, drop down to the pit floor and let Tingle bomb the question mark.', 'command-melody'),
];
