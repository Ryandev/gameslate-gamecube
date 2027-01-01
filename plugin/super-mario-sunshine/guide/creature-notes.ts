import { ActorNotesFileSchema, actorLabelToSlug, guard, type ActorFacts, type ActorNotesReference, type AssetOutput, type Condition } from '@mabelguide/sdk';
import { CREATURES } from '../creatures.js';
import { EPISODE_COUNTER } from '../flags.js';
import { AREA, PLACES, SUNSHINE_MENUS_ID } from '../stages.js';
import { episodeOpen, sinceEverySeventh, sinceIn, sinceSquare } from './conditions.js';
import { COURSES } from './courses.js';

/*
 * How each creature is beaten, in our own words: what a tap on it on the Map says, and the Manual's
 * list. It is named once an episode it lives in is open, so nobody is told of one still to come; the
 * episodes are compared with the disc (tools/creatures.test.ts).
 */

/** Where it lives: a course, and the first of its episodes that has it. */
export type Lives = Partial<Record<Exclude<keyof typeof AREA, 'airstrip' | 'plaza' | 'corona'>, number>>;

export interface CreaturePage {
    readonly name: string;
    readonly tip: string;
    readonly where: string;
    readonly lives: Lives;
    /** it isn't a course's to tell */
    readonly met?: Condition;
    /** where it stands outside the episodes above, which may be before any of them: who is there has met it */
    readonly sighted?: readonly string[];
    /** outside the courses too */
    readonly also?: 'plaza' | 'corona';
    readonly boss?: true;
}

const page = (name: string, where: string, lives: Lives, tip: string, more: Pick<CreaturePage, 'met' | 'sighted' | 'also' | 'boss'> = {}): CreaturePage => ({ name, tip, where, lives, ...more });
const boss = (name: string, where: string, lives: Lives, tip: string, more: Pick<CreaturePage, 'met' | 'also'> = {}): CreaturePage => page(name, where, lives, tip, { ...more, boss: true });

const PLAZA = 'delfino-plaza';
const CORONA = 'corona-mountain';
const placesOf = (...areas: readonly number[]): string[] => PLACES.filter(p => areas.includes(p.area)).map(p => p.id);

/* to stand in a place is to have been there: when the game sets its own mark for that isn't known */
const inOneOf = (ids: readonly string[]): Condition[] => ids.map(at => ({ at }));
/* the first heap of slime is on the airstrip */
const FROM_THE_START: Condition = { not: { at: SUNSHINE_MENUS_ID } };
const ON_THE_MOUNTAIN: Condition = { any: [...inOneOf(placesOf(AREA.corona)), { all: [sinceEverySeventh, sinceIn(AREA.corona)] }] };
/* the plaza's first scene is the one before he shows himself */
const AFTER_THE_FIRST_SCENE: Condition = { all: [{ at: PLAZA }, { counter: EPISODE_COUNTER, gte: 1 }] };
const HE_RUNS: Condition = { any: [AFTER_THE_FIRST_SCENE, { at: 'delfino-plaza-flooded' }, sinceSquare] };

export const PAGES: readonly CreaturePage[] = [
    page('Piranha made of slime', 'Wherever a heap of slime sits', { bianco: 1 }, 'It rises from a heap of slime as you wash it. Wait for its mouth to open and spray right in. Three times, and it is gone.', { met: FROM_THE_START, also: 'plaza' }),
    page('Swoopin’ Stu', 'Wherever there is slime', { bianco: 1, ricco: 1, noki: 1, pianta: 3 }, 'A blob that jumps out of slime at you. One squirt ends it. Wash the slime away and no more come.', { met: FROM_THE_START, also: 'plaza' }),
    page('Strollin’ Stu', 'Bianco Hills, and farther on', { bianco: 1, pinna: 1, sirena: 5 }, 'Jump on it. Water tips it over, but doesn’t finish it. Where they stand in a tower, jump on the top one and go down through the rest.', { sighted: ['airstrip-secret-1', 'pianta-secret-1', 'sirena-secret-1'] }),
    page('Soarin’ Stu', 'Pinna Beach and secret courses', { pinna: 3 }, 'It flies round and round on one way, and comes down on you from above. Jump on it, or spray it to the ground first.', { sighted: ['airstrip-secret-1', 'sirena-secret-1'] }),
    page('Swipin’ Stu', 'Pinna Beach, from episode 5', { pinna: 5 }, 'It swoops down for Mario’s cap. Spray it to the ground and stomp it, and the cap comes back. Get it quickly: the sun hurts him without it.'),
    page('Smolderin’ Stu', 'Pinna Beach, episode 1', { pinna: 1 }, 'It is on fire: don’t touch it. Spray it until the flames are out, then jump on it before they come back.'),
    page('Piranha Plant', 'Bianco Hills', { bianco: 1 }, 'It spits slime. Keep the water on its belly: it swells until it bursts.'),
    page('Piranhabon', 'Bianco Hills, episodes 1 and 2', { bianco: 1 }, 'A great ball that rolls down the slope and over you, and leaves slime behind. Step aside. A jump on it ends it in a puddle, and so does any pond.'),
    page('Pokey', 'Bianco Hills, and courses after it', { bianco: 3, pinna: 4, pianta: 3 }, 'It passes for a flower until you come near. Let it fall at you, then jump on it as it lies there.'),
    page('Pokey head', 'Bianco Hills, and courses after it', { bianco: 1, pinna: 4, pianta: 3 }, 'Stomp it for one coin, or spray it so that it rolls into a wall for three.', { sighted: ['plaza-secret-3'] }),
    page('Seedy Pod', 'Bianco Hills, and a secret course', { bianco: 3 }, 'It spits seeds and ducks into the ground when you get close. Stun it with water from a distance, then jump on it.', { sighted: ['plaza-secret-3'] }),
    page('Poink', 'Bianco Hills, episodes 4 and 5, and farther on', { bianco: 4, sirena: 5 }, 'It sticks to the nozzle. Hold the spray button to fill it and let go to fire it: a full one hits far and hard.'),
    page('Wind Duppy', 'High up, on ropes and roofs', { bianco: 4, ricco: 1, pianta: 3 }, 'A gust that blows you off ropes and roofs. Listen for it and jump as it strikes, or spray it away.'),
    page('Bees', 'Where a hive hangs, by a tree or a roof', { bianco: 8, gelato: 6, pianta: 1 }, 'Keep away from the hive, or knock it down with water and jump into the nearest pond.'),
    page('Blooper', 'Ricco Harbor, and farther on', { ricco: 1, noki: 2, sirena: 5 }, 'Stomp it, and it leaves a coin. A few squirts first and it only staggers about.'),
    page('Bloopad', 'Ricco Harbor, episodes 1 and 2', { ricco: 1 }, 'A small one that leaps out of the water. Sprayed, it lies flat and floats: a step to stand on.'),
    page('Klamber', 'Ricco Harbor, and farther on', { ricco: 3, pianta: 3 }, 'It crawls on wire and on walls, and knocks you off the wire. On the wire, hit the grate under it from the other side. Water only holds it still, and on a wall it is out of reach: keep away.'),
    page('Pondskater', 'The lake in Bianco Hills', { bianco: 1 }, 'It can’t be beaten, and needn’t be: land on its back and it throws you as high as a rocket. Water holds it still for that.'),
    page('Plurp', 'Bianco Hills, and farther on', { bianco: 3, pianta: 3 }, 'A fat bird that drops slime on you. Spray it until it falls, then jump on it. Every spray shakes coins out of it.'),
    page('Wire Trap', 'On the ropes of Bianco Hills, and farther on', { bianco: 3, noki: 1 }, 'It runs along the rope and shocks you. Nothing ends it: jump over it, or slow it with water first.'),
    page('Cheep-Cheep', 'In and over water, in many places', { ricco: 3, gelato: 1, noki: 1 }, 'The one that leaps out of the water leaves you alone. The one that swims below comes after you, holds on and pulls you down: keep out of its way.', { sighted: ['airstrip-secret-1'] }),
    page('Lava Cheep-Cheep', 'Corona Mountain', {}, 'It leaps out of the lava in an arc, always at the same spot. Watch one leap, then go.', { met: ON_THE_MOUNTAIN, also: 'corona' }),
    page('Bob-omb', 'Pinna Beach, and farther on', { pinna: 2, noki: 1, sirena: 5 }, 'It is thrown at you and ticks. Spray it and it stops: then pick it up and throw it back.'),
    page('Bullet Bill', 'Pinna Beach and Pinna Park', { pinna: 1 }, 'It flies at you. Spray it in the air and it turns into coins.'),
    page('Snooza Koopa', 'Pinna Beach, episode 4', { pinna: 4 }, 'It looks like an egg in the sand. Wake it with water, dodge its leap and ground pound its belly while it is stuck.'),
    page('Electro-Koopa', 'Pinna Park, and wire grates farther on', { pinna: 1, pianta: 3 }, 'Never touch the shell. On wire, hit it from the other side. On the ground, jump on it after it throws its shell.'),
    page('Cataquack', 'Gelato Beach', { gelato: 1 }, 'It flips you high up; a red one hurts you too. Spray it to stun it and stomp, or lead it onto a sand bud and water that.'),
    page('Plungelo', 'Gelato Beach, episode 2', { gelato: 2 }, 'They weigh the mirrors down. Spray one to the edge, then ground pound the far side to fling it off.'),
    page('Boo', 'Hotel Delfino and its casino', { sirena: 2 }, 'Jump on a white one. A pink one becomes a block when sprayed.'),
    page('Sleepy Boo', 'Hotel Delfino, episode 3', { sirena: 3 }, 'A great one asleep in the way, and nothing wakes it. Only Yoshi shifts it: he eats it.'),
    page('Glorpedo', 'Noki Bay, episode 1', { noki: 1 }, 'A lump of slime shot down the cliff at you. Spray it until it bursts, or step aside: where it lands it leaves a great puddle.'),
    page('Chain Chomplet', 'Pianta Village, episode 1', { pianta: 1 }, 'It is red hot. Spray it until it is blue, then grab its tail and fling it into the pond.'),
    boss('Petey Piranha', 'Bianco Hills', { bianco: 2 }, 'Spray into his mouth when he opens it wide: full of water he topples over, and his belly is yours to ground pound. Three times. When he flies, bring him down first with a Poink filled with water.'),
    boss('Gooper Blooper', 'Ricco Harbor, and farther on', { ricco: 1, noki: 2 }, 'When a tentacle slaps down, grab its end and pull it off. Then pull the cork from his mouth. Spray his face when he winds up to spin.'),
    boss('Wiggler', 'Gelato Beach, episode 3', { gelato: 3 }, 'Water a sand bud just as he walks over it. While he is on his back, ground pound the part the arrow shows. Three times.'),
    boss('Mecha Bowser', 'Pinna Park, episode 1', { pinna: 1 }, 'From the coaster, take the water rockets off the track and hit him with four. Water puts out his flames and stops the bullets.'),
    boss('Monty Mole', 'Pinna Beach, and farther on', { pinna: 2, noki: 1 }, 'He throws Bob-ombs from a cannon. Spray them so they stop ticking, pick them up and throw them back. Three hits.'),
    boss('Great Electro-Koopa', 'Pinna Park, episode 5', { pinna: 5 }, 'It sits on the grate of the Ferris wheel. Climb round behind it and hit the grate under it.'),
    boss('Phantamanta', 'Sirena Beach, episode 1', { sirena: 1 }, 'Keep spraying: it splits into smaller ones until they are too small to split. The tiny ones all come at you at the end; spin as you spray.'),
    boss('King Boo', 'Under the casino, episode 5', { sirena: 5 }, 'Spray him to spin the reels. Of the fruit that comes, throw a hot pepper first, then any other while he gasps. Three times.'),
    boss('Eely-Mouth', 'Noki Bay, episode 4', { noki: 4 }, 'Clean, don’t fight: hover over each black tooth until it is white. Eight teeth. When he hides, gather coins for air.'),
    boss('Chain Chomp', 'Pianta Village, episode 4', { pianta: 4 }, 'Cool him with water, or a water barrel, and drag him by the tail into the hot spring.'),
    boss('Shadow Mario', 'The plaza, and wherever he wants to be chased', {}, 'Spray him as he runs. He waits when you fall behind and goes nowhere you can’t. After enough water he drops: touch him.', { met: HE_RUNS, also: 'plaza' }),
    boss('Bowser', 'The top of Corona Mountain', {}, 'Leave Bowser be. Blast off from each of the five marks round the tub with the Rocket Nozzle and ground pound as you fall.', { met: ON_THE_MOUNTAIN, also: 'corona' }),
    boss('Bowser Jr.', 'The top of Corona Mountain', {}, 'He shoots bullets at you from his boat in the tub. Spray them out of the air.', { met: ON_THE_MOUNTAIN, also: 'corona' }),
];

const courseOf = (area: number) => {
    const course = COURSES.find(c => c.area === area);
    guard(course !== undefined, () => `super-mario-sunshine: no course in area ${area}`);
    return course;
};
export const openings = (lives: Lives): { area: number; episode: number }[] => Object.entries(AREA).flatMap(([id, area]) => {
    const episode = Object.entries(lives).find(([at]) => at === id)?.[1];
    return episode === undefined ? [] : [{ area, episode }];
});

/** When a player can have met it. Every page has one: the app takes a creature without for one not met, and holds its place back. */
export const metWhen = ({ met, lives, sighted = [] }: CreaturePage): Condition =>
    met ?? { any: openings(lives).flatMap(({ area, episode }) => [episodeOpen(courseOf(area).course, area, episode), ...(episode === 1 ? inOneOf(placesOf(area)) : [])]).concat(inOneOf(sighted)) };

const alsoIn = (also: CreaturePage['also']): string[] => (also === undefined ? [] : [also === 'plaza' ? PLAZA : CORONA]);

/** The file of cards a tapped creature opens, and the Manual's list, made with the maps. */
export const CREATURE_NOTES = 'creatures';
export const CREATURE_LIST: ActorNotesReference = {
    id: CREATURE_NOTES,
    title: 'Enemies',
    intro: 'How each one is beaten. More appear as you get to where they live.',
    filters: [
        {
            id: 'place',
            label: 'Place',
            startsOnHere: true,
            choices: [
                { id: PLAZA, label: 'Delfino Plaza', locationIds: placesOf(AREA.airstrip, AREA.plaza) },
                ...COURSES.map(c => ({ id: c.id, label: c.name, locationIds: placesOf(c.area), revealWhen: sinceIn(c.area) })),
                { id: CORONA, label: 'Corona Mountain', locationIds: placesOf(AREA.corona), revealWhen: sinceIn(AREA.corona) },
            ],
        },
        { id: 'kind', label: 'Kind', choices: [{ id: 'boss', label: 'Bosses' }] },
    ],
};

/** Its model is only bones: the game draws it as a shade on the floor. */
export const NO_PICTURE: readonly string[] = ['Phantamanta'];

/**
 * Whether a creature's picture also stands on the Map, in place of the plain mark. The Map takes the
 * picture that has the creature's own id, so this one word is the switch: the cards and the Manual have it either way.
 */
export const ON_THE_MAP: boolean = false;
export const pictureId = (name: string): string => (ON_THE_MAP ? actorLabelToSlug(name) : `card_${actorLabelToSlug(name)}`);

export const creatureFacts = (): Record<string, ActorFacts> =>
    Object.fromEntries(
        PAGES.map((p): [string, ActorFacts] => [actorLabelToSlug(p.name), {
            name: p.name,
            ...(NO_PICTURE.includes(p.name) ? {} : { picture: pictureId(p.name) }),
            seenWhen: metWhen(p),
            where: [p.where],
            tip: p.tip,
            filters: { place: [...alsoIn(p.also), ...openings(p.lives).map(o => courseOf(o.area).id)], ...(p.boss ? { kind: ['boss'] } : {}) },
        }]),
    );

/** The creatures the Map names and the pages that tell of them are one list, but for two that the game keeps as parts of the scenery, in none of the lists read. */
export const NO_MARK: readonly string[] = ['Bees', 'Great Electro-Koopa'];
export const creatureNames = (): string[] => CREATURES.map(c => c.name);

export const buildCreatureNotes = (): AssetOutput => ({ kind: 'notes', id: CREATURE_NOTES, json: JSON.stringify(ActorNotesFileSchema.parse({ actors: creatureFacts() })) });
