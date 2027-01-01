/*! Derived from projectPiki/pikmin2 (CC0-1.0): what the last creature carries, which no list on the disc says (BigTreasure::Mgr), and that what a creature holds stands behind its name (TekiInfo::read) */
import { guard, type Condition } from '@mabelguide/sdk';
import { treasureId, type Treasure, type TreasureList } from './treasures.js';

/*
 * The treasures down the caves: the game's number of each, its name, its cave and its sublevel, as the
 * disc's lists have them (guide-disc.test.ts compares every one). What it is worth and how many
 * it takes aren't here, and it has no place: a sublevel is put together anew each time.
 */
export interface CaveTreasure extends Treasure {
    /** the id of its cave */
    readonly cave: string;
    readonly sublevels: readonly number[];
    /** a creature has it, and it lies nowhere until that one gives it up */
    readonly held: boolean;
}

/* a sublevel or more, the game's number, the name; `held` for one a creature has, `kit` for one of the ship's kit */
type Row = readonly [sublevel: number | readonly number[], index: number, name: string, ...how: ('held' | 'kit')[]];

const ROWS: Readonly<Record<string, readonly Row[]>> = {
    'emergence-cave': [
        [1, 94, 'Citrus Lump'],
        [1, 133, 'Quenching Emblem'],
        [2, 10, 'Spherical Atlas', 'kit'],
    ],
    'subterranean-complex': [
        [1, 61, 'Nouveau Table'],
        [1, 108, 'Exhausted Superstick'],
        [2, 106, 'Network Mainbrain'],
        [2, 158, 'Spirit Flogger'],
        [3, 3, 'Coiled Launcher'],
        [3, 37, 'Omega Flywheel'],
        [3, 11, 'Superstrong Stabilizer', 'held'],
        [5, 55, 'Adamantine Girdle'],
        [5, 83, 'Mystical Disc'],
        [6, 12, 'Space Wave Receiver'],
        [6, 59, 'Vacuum Processor'],
        [6, 107, 'Repair Juggernaut'],
        [7, 132, 'Furious Adhesive'],
        [7, 143, 'Thirst Activator'],
        [7, 105, 'Indomitable CPU', 'held'],
        [9, 4, 'Stellar Orb', 'held', 'kit'],
    ],
    'frontier-cavern': [
        [1, 74, 'Essential Furnishing'],
        [1, 90, 'Essence of Rage'],
        [2, 13, 'Joy Receptacle'],
        [2, 70, 'Icon of Progress'],
        [3, 64, 'Gemstar Husband'],
        [3, 68, 'Fleeting Art Form'],
        [3, 125, 'Danger Chime', 'held'],
        [4, 5, 'Omniscient Sphere'],
        [4, 69, 'Innocence Lost'],
        [5, 0, 'Brute Knuckles', 'held', 'kit'],
        [6, 14, 'Worthless Statue'],
        [6, 15, 'Priceless Statue'],
        [7, 75, 'Flame Tiller'],
        [7, 127, 'Spouse Alert'],
        [8, 7, 'Repugnant Appendage', 'held', 'kit'],
    ],
    'hole-of-beasts': [
        [1, 131, 'Stone of Glory'],
        [3, 30, 'Cosmic Archive'],
        [3, 101, 'Strife Monolith'],
        [4, 98, 'Luck Wafer'],
        [4, 156, 'Dream Architect', 'held'],
        [5, 8, 'Prototype Detector', 'held', 'kit'],
    ],
    'white-flower-garden': [
        [1, 117, 'Alien Billboard'],
        [2, 23, 'Petrified Heart'],
        [2, 161, 'Drought Ender'],
        [3, 39, 'Superstick Textile'],
        [4, 103, 'Toxic Toadstool'],
        [4, 167, 'Survival Ointment'],
        [5, 9, 'Five-man Napsack', 'held', 'kit'],
    ],
    'bulblax-kingdom': [
        [1, 124, 'Crystal Clover', 'held'],
        [2, 123, 'Tear Stone'],
        [3, 49, 'Olimarnite Shell'],
        [4, 46, 'Crystal King', 'held'],
        [4, 182, 'Unknown Merit', 'held'],
        [5, 96, 'Anxious Sprout'],
        [6, 57, 'Colossal Fossil'],
        [6, 122, 'Eternal Emerald Eye', 'held'],
        [7, 41, 'Gyroid Bust'],
        [7, 6, 'Forged Courage', 'held', 'kit'],
    ],
    'snagret-hole': [
        [1, 10, 'Leviathan Feather'],
        [1, 120, 'Crystallized Telekinesis', 'held'],
        [2, 85, 'Taste Sensation'],
        [2, 110, 'Combustion Berry'],
        [3, 2, 'Meat Satchel', 'held'],
        [4, 31, 'Cupid’s Grenade'],
        [4, 119, 'Crystallized Telepathy'],
        [4, 184, 'Heavy-duty Magnetizer', 'held'],
        [5, 121, 'Crystallized Clairvoyance', 'held'],
        [5, 187, 'Emperor Whistle', 'held'],
        [6, 32, 'Science Project'],
        [6, 163, 'Salivatrix'],
        [6, 9, 'Stupendous Lens', 'held'],
        [6, 16, 'Triple Sugar Threat', 'held'],
        [7, 5, 'Justice Alloy', 'held', 'kit'],
    ],
    'citadel-of-spiders': [
        [1, 135, 'Love Nugget'],
        [2, 86, 'Lip Service'],
        [2, 88, 'Paradoxical Enigma'],
        [2, 164, 'Creative Inspiration', 'held'],
        [3, 154, 'Memorial Shell'],
        [3, 177, 'Patience Tester'],
        [4, 48, 'Time Capsule'],
        [4, 134, 'Flame of Tomorrow'],
        [4, 17, 'King of Sweets', 'held'],
        [5, 24, 'Regal Diamond'],
        [5, 12, 'The Key', 'held', 'kit'],
    ],
    'gluttons-kitchen': [
        [1, 128, 'Master’s Instrument'],
        [2, 111, 'Imperative Cookie'],
        [2, 165, 'Massive Lid'],
        [3, 56, 'Director of Destiny'],
        [3, 144, 'Harmonic Synthesizer'],
        [4, 58, 'Invigorator'],
        [4, 162, 'White Goodness'],
        [4, 166, 'Happiness Emblem', 'held'],
        [5, 20, 'Boom Cone'],
        [5, 126, 'Sulking Antenna'],
        [6, 29, 'Sweet Dreamer'],
        [6, 99, 'Meat of Champions'],
        [6, 186, 'Hideous Victual'],
        [6, 1, 'Dream Material', 'held', 'kit'],
    ],
    'shower-room': [
        [1, 145, 'Merciless Extractor'],
        [2, 35, 'Sud Generator'],
        [2, 141, 'Durable Energy Cell'],
        [3, 84, 'Vorpal Platter'],
        [3, 153, 'Scrumptious Shell'],
        [3, 159, 'Mirrored Stage', 'held'],
        [4, 52, 'Arboreal Frippery'],
        [5, 34, 'Broken Food Master'],
        [5, 174, 'Pondering Emblem'],
        [5, 178, 'Endless Repository'],
        [6, 0, 'Rubber Ugly'],
        [6, 51, 'Abstract Masterpiece'],
        [6, 95, 'Behemoth Jaw'],
        [7, 2, 'Amplified Amplifier', 'held', 'kit'],
    ],
    'submerged-castle': [
        [1, 18, 'Diet Doomer'],
        [1, 109, 'Pastry Wheel'],
        [1, 21, 'Bug Bait', 'held'],
        [2, 4, 'Confection Hoop'],
        [2, 28, 'Chocolate Cushion'],
        [2, 114, 'Comfort Cookie', 'held'],
        [3, 112, 'Compelling Cookie'],
        [3, 115, 'Succulent Mattress'],
        [3, 175, 'Activity Arouser', 'held'],
        [4, 138, 'Proton AA'],
        [4, 181, 'Drone Supplies'],
        [4, 19, 'Pale Passion', 'held'],
        [[1, 2, 3, 4, 5], 3, 'Professional Noisemaker', 'held', 'kit'],
    ],
    'cavern-of-chaos': [
        [1, 7, 'Mirth Sphere'],
        [1, 160, 'Enamel Buster'],
        [2, 63, 'Frosty Bauble', 'held'],
        [2, 65, 'Gemstar Wife', 'held'],
        [2, 91, 'Essence of Despair', 'held'],
        [3, 54, 'Infernal Vegetable'],
        [3, 136, 'Child of the Earth'],
        [4, 22, 'Milk Tub'],
        [4, 168, 'Mysterious Remains', 'held'],
        [6, 104, 'Growshroom'],
        [6, 25, 'Princess Pearl', 'held'],
        [7, 139, 'Fuel Reservoir'],
        [7, 113, 'Impenetrable Cookie', 'held'],
        [8, 179, 'Fruit Guard'],
        [9, 8, 'Maternal Sculpture'],
        [9, 36, 'Wiggle Noggin'],
        [10, 26, 'Silencer', 'held'],
    ],
    'hole-of-heroes': [
        [1, 116, 'Corpulent Nut'],
        [2, 92, 'Essence of True Love'],
        [3, 6, 'Love Sphere'],
        [4, 38, 'Lustrous Element', 'held'],
        [6, 180, 'Nutrient Silo'],
        [7, 67, 'Joyless Jewel', 'held'],
        [9, 169, 'Dimensional Slicer', 'held'],
        [10, 151, 'Treasured Gyro Block', 'held'],
        [11, 150, 'Favorite Gyro Block', 'held'],
        [12, 149, 'Lost Gyro Block', 'held'],
        [13, 148, 'Memorable Gyro Block', 'held'],
        [14, 147, 'Fond Gyro Block', 'held'],
        [15, 146, 'Remembered Old Buddy', 'held'],
    ],
    'dream-den': [
        [1, 137, 'Disguised Delicacy'],
        [2, 97, 'Implement of Toil'],
        [2, 33, 'Manual Honer', 'held'],
        [3, 43, 'Glee Spinner', 'held'],
        [4, 60, 'Mirrored Element'],
        [5, 1, 'Insect Condo', 'held'],
        [6, 78, 'Future Orb', 'held'],
        [7, 93, 'Essence of Desire', 'held'],
        [8, 40, 'Possessed Squash'],
        [8, 129, 'Extreme Perspirator'],
        [10, 100, 'Talisman of Life', 'held'],
        [11, 102, 'Boss Stone'],
        [11, 170, 'Yellow Taste Tyrant'],
        [12, 66, 'Universal Com'],
        [12, 176, 'Stringent Container', 'held'],
        [13, 171, 'Hypnotic Platter', 'held'],
        [14, 79, 'Shock Therapist', 'held'],
        [14, 80, 'Flare Cannon', 'held'],
        [14, 81, 'Comedy Bomb', 'held'],
        [14, 82, 'Monster Pump', 'held'],
        [14, 89, 'King of Bugs', 'held'],
    ],
};

export const CAVE_TREASURES: readonly CaveTreasure[] = Object.entries(ROWS).flatMap(([cave, rows]) =>
    rows.map(([sublevel, index, name, ...how]) => {
        const list: TreasureList = how.includes('kit') ? 'kit' : 'treasure';
        return { id: treasureId(list, index), name, list, index, cave, sublevels: typeof sublevel === 'number' ? [sublevel] : sublevel, held: how.includes('held') };
    }),
);

/** Which of them the ship or the pod has, a bit each in the order above: a flag for each would fill what the chat is told. */
export const CAVE_SET = 'cave-treasures';
const BITS = 8;

export const hasCaveTreasure = (id: string): Condition => {
    const at = CAVE_TREASURES.findIndex(t => t.id === id);
    guard(at >= 0, () => `${id} lies down no cave`);
    return { bit: { set: CAVE_SET, index: Math.floor(at / BITS), mask: 1 << (at % BITS) } };
};

export function caveMarks(found: ReadonlySet<string>): number[] {
    const marks = Array.from({ length: Math.ceil(CAVE_TREASURES.length / BITS) }, () => 0);
    CAVE_TREASURES.forEach(({ id }, at) => {
        const byte = Math.floor(at / BITS);
        if (found.has(id)) marks[byte] = (marks[byte] ?? 0) | (1 << (at % BITS));
    });
    return marks;
}
