/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the troubles' numbers, their flags (include/evt/evt_cmd.h) and when the board shows each (rels/gor/src/gor_irai.c) */
import type { CatalogueMission, Condition } from '@mabelguide/sdk';
import { flagSet, JOB_FLAGS, JOB_WORK } from '../flags.js';
import { getRoom } from '../rooms.js';
import { BIRTHDAY_BOY, BUSINESSMAN, COOK, GOLDBOB, KROOP, PUNI_ELDER, type Spot, who, ZESS } from './step-spots.js';
import { past } from './story.js';

/*
 * The Trouble Center's jobs, in our own words. The game sets a flag as each is solved, and puts them
 * on the board as the story goes on; none can be failed.
 */
export const TROUBLES_SECTION = 'Troubles';
/** That a job is done: this flag, and its own number more. */
export const SOLVED = 5374;

/* the story steps at which the board gets more: the first are there once the first chapter has begun */
const BOARD = { start: 23, one: 56, two: 112, three: 164, four: 215, five: 261, train: 281, six: 339, seven: 373, eight: 401 } as const;

/** The counter that says which job he has taken; 0 is none. */
export const JOB = 'job';
/** One of the flags the job in hand keeps its steps in. */
const job = (n: number): Condition => flagSet(JOB_FLAGS.first + n);
/** What the cook on the train has been given so far, a bit each. */
const handed = (mask: number): Condition => ({ bit: { set: JOB_WORK, index: 0, mask } });

export interface Trouble {
    readonly no: number;
    readonly from: keyof typeof BOARD;
    readonly room: string;
    readonly title: string;
    readonly detail: string;
    readonly reward: string;
    readonly needs?: string;
    /** the pin of the thing it takes, where the game keeps one flag for it, and the thing: one only the job keeps track of has none */
    readonly pin?: { readonly room: string; readonly id: string; readonly item: string };
    /** whom to talk to, in that room */
    readonly client: Spot;
    /** how far the story is when he can first get to the place, if the board is sooner: told from then, or once he has the job */
    readonly reachedAt?: number;
    /** how far the story is when the scripts stand them there, if not when the board first has the job */
    readonly placedAt?: number;
    /** what it takes, one after another, where the game keeps what is behind; the last is the job itself */
    readonly parts?: readonly (readonly [label: string, kept?: Condition])[];
}

export const TROUBLES: readonly Trouble[] = [
    { no: 1, from: 'start', room: 'gor_02', title: 'Garf’s lost key', detail: 'He is locked out of his house at the far right of the east side. The House Key lies on a roof ledge by the badge shop in the main square.', reward: '20 coins', client: who('939091af92638251'), parts: [['Find his key', job(0)], ['Give it to him']] },
    { no: 2, from: 'start', room: 'gor_01', title: 'McGoomba’s parcel', detail: 'He stands behind the cook’s house in the main square. Take his box to Goomfrey on the east side, then come back.', reward: '20 coins', client: who('834e838a837b815b8252'), parts: [['Take the box', job(0)], ['Give it to Goomfrey', job(1)], ['Tell him it got there']] },
    { no: 3, from: 'start', room: 'gor_02', title: 'Arfur’s survey', detail: 'His stall is outside the Trouble Center. Answer his three questions: any answer will do.', reward: '20 coins', client: who('838d836583938252') },
    { no: 4, from: 'start', room: 'gor_01', title: 'Goomther’s runaway', detail: 'He waits in the main square. The one he looks for is in the alley on the east side, then on the harbor, then in the alley behind the main square. Talk to him in all three.', reward: '20 coins', client: who('834e838a837b815b8250'), parts: [['Hear him out', job(0)], ['Find the runaway', job(1)], ['Find him again', job(2)], ['Find him a third time']] },
    { no: 5, from: 'start', room: 'gor_01', title: 'Knock some sense into Mousimilian', detail: 'He stands outside the shop in the main square. Keep hitting him with the hammer; when he says he remembers, stop at once. One more hit and he forgets again.', reward: 'A tip: Petalburg pays two coins more for a Sleepy Sheep than one costs in Rogueport', client: who('83608385815b82b382f18250') },
    { no: 6, from: 'start', room: 'gor_00', title: 'Bomberto is hungry', detail: 'He is at the harbor. Give him any food; a plain Mushroom is enough.', reward: '11 coins', client: who('90859576837b838095ba8260'), parts: [['Hear him out', job(0)], ['Give him something to eat']] },
    { no: 7, from: 'one', room: 'gon_08', title: 'Hide and seek with Koopook', detail: 'He hides in Hooktail Castle, on the high ledge of the tall room next to the great hall. Talk to him with Koops out.', reward: 'A Special Card, which opens the plane game in the Pianta Parlor', client: who('836d836283528358') },
    { no: 8, from: 'one', room: 'nok_01', title: 'Listen to the mayor of Petalburg', detail: 'Go to the pink house and let him tell his story to the end.', reward: 'A Turtley Leaf', client: KROOP },
    { no: 9, from: 'one', room: 'gor_01', title: 'Stock for the main square’s shop', detail: 'The shopkeeper wants five Courage Shells. He takes them one at a time, so you needn’t have them all at once.', needs: 'five Courage Shells', reward: 'An Ultra Shroom', client: who('935892b7'), parts: [['Hear what he is short of', job(0)], ['Bring all five shells']] },
    { no: 10, from: 'two', room: 'mri_01', title: 'A Life Shroom for the Puni elder', detail: 'Bring one to the entrance hall of the Great Tree.', needs: 'a Life Shroom', reward: '60 coins', client: PUNI_ELDER, placedAt: 96 },
    { no: 11, from: 'two', room: 'gor_03', title: 'Visit Lahla', detail: 'She works in the Pianta Parlor on the west side. Talk to her at the tables.', reward: '10 Pianta tokens', client: who('836f836a815b8365838c8354'), reachedAt: 122 },
    { no: 12, from: 'two', room: 'tik_06', title: 'A father lost in the pit', detail: 'His child waits by the way into the pit under Rogueport. He is on floor 18: beat what is there, talk to him and leave by the pipe on floor 20.', reward: 'A Silver Card, which opens the paper game in the Pianta Parlor', client: who('834c815b836d'), parts: [['Hear the child out', job(0)], ['Find the father', job(1)], ['Go back to the child']] },
    { no: 13, from: 'three', room: 'tou_05', title: 'Clean up for Jolene', detail: 'She is in the office of the arena in Glitzville. Pick up twenty Battle Trunks in the storage room, up the stairs too, show her, take them to Goomfrey on Rogueport’s east side and report back.', reward: '30 coins', client: who('834c836d83568352838f'), parts: [['Hear her out', job(0)], ['Show her all twenty', job(1)], ['Take them to Goomfrey', job(2)], ['Report back']] },
    { no: 14, from: 'three', room: 'tik_12', title: 'Merlee’s cake', detail: 'She has the charm shop in the sewers under the east side. Ask Toce T. in Petalburg how it is made, and bring her Cake Mix.', needs: 'Cake Mix, which the shop on the train and others sell', reward: '30 coins', client: who('82dc82b682c882a28e74'), parts: [['Hear how the cake is made', job(0)], ['Hear what she is short of', job(1)], ['Bring her Cake Mix']] },
    { no: 15, from: 'three', room: 'nok_00', title: 'What Bub-ulber wants to eat', detail: 'He is planted on the west side of Petalburg. He eats two Hot Dogs, which the stand in Glitzville sells, and then a Mousse Cake: have the cook make one from Cake Mix.', needs: 'a Mousse Cake and two Hot Dogs', reward: 'A Dried Bouquet', client: who('836d8352836d835246'), parts: [['Hear what he would like', job(0)], ['Give him what he wants', job(1)], ['Give him another', job(2)], ['Give him something sweet']] },
    { no: 16, from: 'four', room: 'gor_01', title: 'The trouble with no name on it', detail: 'Someone waits on the roof of the cook’s house in the main square. What she wants is at the top of the tower in Hooktail Castle: have Flurrie blow at the back wall until a chest shows.', needs: 'Flurrie', reward: 'The badge you find, and company', client: who('8360838583608385838a815b8369'), parts: [['Hear her out', job(0)], ['Find what she wants', job(1)], ['Bring it to her']] },
    { no: 17, from: 'four', room: 'usu_00', title: 'The Silver Club’s newsletter', detail: 'Fetch the slip from the mayor of Twilight Town, take it to the Puni elder in the Great Tree, then to the mayor of Petalburg, then back.', needs: 'the Routing Slip, which the mayor of Twilight Town gives you', reward: '30 coins', client: KROOP, parts: [['Take the slip', job(0)], ['Show it to the elder in the tree', job(1)], ['Show it to the mayor of Petalburg', job(2)], ['Bring it back']] },
    { no: 18, from: 'four', room: 'gor_01', title: 'The cook’s book', detail: 'The Cookbook is in the treasure room of Creepy Steeple. Roll through the low hole behind the first room to get in. With it she can cook two things together.', needs: 'Tube Mode', reward: 'A Honey Shroom, and dishes made of two things', pin: { room: 'jin_05', id: 'chest_0', item: 'cookbook' }, client: ZESS, parts: [['Hear her out', job(0)], ['Give her the book']] },
    { no: 19, from: 'train', room: 'gor_03', title: 'Frankie has lost it again', detail: 'He stands on the west side. This time the Wedding Ring lies at the far right of Rogueport’s east side.', reward: 'A Gold Card, which opens the tube game in the Pianta Parlor', client: who('8373815b83678393'), placedAt: 282, parts: [['Hear him out', job(0)], ['Pick up the ring', job(1)], ['Give it back']] },
    { no: 20, from: 'five', room: 'usu_01', title: 'Eve’s question', detail: 'She lives next to the shop in Twilight Town. Speak to Podley behind his bar in Rogueport, linger until he says more to himself, then go back. She thanks you for the truth and for a kind story alike.', reward: 'A Meteor Meal', client: who('82a882ce82b382f1'), parts: [['Hear her out', job(0)], ['Find out more', job(1)], ['Tell her']] },
    { no: 21, from: 'five', room: 'dou_04', title: 'Goom Goom looks for a girl', detail: 'He is in the lift room of the Pirate’s Grotto. Talk to him once, then again with Goombella out.', needs: 'Goombella', reward: 'A Couple’s Cake', client: who('834e838a83608346838d'), parts: [['Hear him out', job(0)], ['Bring him a girl to talk to']] },
    { no: 22, from: 'six', room: 'rsh_03', title: 'Shopping for the train’s cook', detail: 'Hammer a tree beside Creepy Steeple for the leaf and a palm in Keelhaul Key’s jungle for the mango. Petuni, by the elder in the Great Tree, has the egg for the right answers to her quiz: first, second, second, first.', needs: 'a Golden Leaf, a Keel Mango and a Mystic Egg', reward: '40 coins', client: COOK, parts: [['Hear what the cook is short of', job(0)], ['Hand over the Golden Leaf', handed(1)], ['Hand over the Mystic Egg', handed(2)], ['Hand over the Keel Mango', handed(4)]] },
    { no: 23, from: 'six', room: 'pik_00', title: 'Toodles wants her magazine back', detail: 'She lives in Poshley Heights. Jolene has the magazine, in the office of the arena in Glitzville.', needs: 'the Wrestling Mag, which Jolene gives you', reward: 'A Platinum Card, which opens the boat game in the Pianta Parlor', client: who('837d835f8380') },
    { no: 24, from: 'six', room: 'tou_01', title: 'The forgotten code', detail: 'The businessman by the hot dog stand in Glitzville set his briefcase to the number of chairs in four houses he visited. The code is 2, 6, 2, 5.', reward: 'A Hot Sauce, and he sells more of it afterwards', client: BUSINESSMAN, placedAt: 345, parts: [['Hear him out', job(0)], ['Tell him the code']] },
    { no: 25, from: 'seven', room: 'pik_00', title: 'Goldbob’s package', detail: 'Take it to General White, who has left again: ask Podley in Rogueport and at the juice bar in Glitzville, then Goldbob once more. He is asleep in Fahr Outpost after all: jump on his bed until he wakes.', reward: '64 coins', client: GOLDBOB, parts: [['Take the package', job(0)], ['Ask for him in Fahr Outpost', job(1)], ['Ask in Rogueport', job(2)], ['Ask in Glitzville', job(3)], ['Ask the sender again', job(4)], ['Find him', job(5)], ['Hand him the package', job(6)], ['Tell the sender']] },
    { no: 26, from: 'seven', room: 'bom_02', title: 'Gob has lost his voice', detail: 'He stands by the houses in Fahr Outpost. The cook makes Honey Candy from Honey Syrup and Cake Mix.', needs: 'a Honey Candy', reward: '20 coins', client: who('837b83808377834348') },
    { no: 27, from: 'seven', room: 'pik_01', title: 'Toadia wants to meet Luigi', detail: 'She keeps the souvenir shop in Poshley Heights. Wear the L Emblem from the inner sanctum and talk to her.', needs: 'the L Emblem badge, worn', reward: 'A Choco Cake', pin: { room: 'pik_03', id: 'item_0', item: 'l-emblem' }, client: who('93798e5989ae'), parts: [['Hear her out', job(0)], ['Show her who she wants to meet']] },
    { no: 28, from: 'eight', room: 'win_00', title: 'Pests in Boggly Woods', detail: 'Talk to the merchant in the clearing, then beat the three foes that stand about in it.', reward: '20 coins, and he opens a stall by the Great Tree', client: who('8374834083728349'), parts: [['Hear him out', job(0)], ['Beat all three']] },
    { no: 29, from: 'eight', room: 'pik_01', title: 'Bub says sorry', detail: 'He is by the sanctum in Poshley Heights. Pick a present for his mother, bring it to him, carry it to her house by the station, and come back.', needs: 'a Shroom Cake, a Keel Mango or a Fright Mask, as you pick', reward: '3 coins', client: BIRTHDAY_BOY, parts: [['Agree on a present', job(0)], ['Take it to his mother', job(1)], ['Tell him']] },
    { no: 30, from: 'eight', room: 'bom_02', title: 'Swob’s graffiti', detail: 'He is at the right end of Fahr Outpost. The writing is on a wall fifty floors down in the pit: have Bobbery blow it off.', needs: 'Bobbery', reward: 'A Snow Bunny', client: who('837b83808377834345'), parts: [['Hear him out', job(0)], ['Get rid of the writing', job(1)], ['Tell him']] },
];

/** How many of a thing the job asks for, by the job's number: the game counts them in one place for all. */
export const COUNTED_JOBS: ReadonlyMap<number, number> = new Map([[9, 5], [28, 3]]);
export const jobCountId = (no: number): string => `job${no}Count`;

const solved = (t: Trouble): Condition => flagSet(SOLVED + t.no);
const onBoard = (t: Trouble): Condition => (t.reachedAt === undefined ? past(storyAt(t)) : { any: [past(t.reachedAt), inHand(t)] });
export const storyAt = (t: Trouble): number => BOARD[t.from];
export const inHand = (t: Trouble): Condition => ({ all: [{ counter: JOB, gte: t.no }, { not: { counter: JOB, gte: t.no + 1 } }] });
export const jobPinId = (t: Trouble): string => `job_${t.no}`;
/** The board in the Trouble Center, where a job is taken. */
export const BOARD_PIN = { pinId: 'job_board', locationId: 'gor_02' } as const;

/* the flags are wiped for the next job: what they say holds only while this one is in hand, or for good once it is done */
const stepsOf = (t: Trouble, parts: NonNullable<Trouble['parts']>): CatalogueMission['steps'] =>
    parts.map(([label, kept], i) => ({ id: `part-${i + 1}`, label, done: kept === undefined ? solved(t) : { any: [solved(t), { all: [inHand(t), kept] }] } }));

const pinsOf = (t: Trouble): CatalogueMission['pins'] => [
    ...(t.pin ? [{ pinId: t.pin.id, locationId: t.pin.room, when: { all: [inHand(t), { not: { has: t.pin.item } }] } }] : []),
    { pinId: jobPinId(t), locationId: t.room, when: inHand(t) },
    { ...BOARD_PIN, when: { not: solved(t) } },
];

export const troubleMissions: CatalogueMission[] = TROUBLES.map(t => {
    const target = COUNTED_JOBS.get(t.no);
    return {
        id: `trouble-${t.no}`,
        title: t.title,
        group: 'side',
        section: TROUBLES_SECTION,
        detail: t.detail,
        ...(t.needs ? { needsText: t.needs } : {}),
        reward: t.reward,
        done: solved(t),
        when: onBoard(t),
        availableWhen: onBoard(t),
        revealWhen: onBoard(t),
        where: getRoom(t.room).name,
        ...(t.parts ? { steps: stepsOf(t, t.parts) } : {}),
        ...(target === undefined ? {} : { progress: { counter: jobCountId(t.no), target } }),
        pins: pinsOf(t),
    };
});
