/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the troubles' numbers, their flags (include/evt/evt_cmd.h) and when the board shows each (rels/gor/src/gor_irai.c) */
import type { CatalogueMission } from '@mabelguide/sdk';
import { flagSet } from '../flags.js';
import { getRoom } from '../rooms.js';
import { past } from './story.js';

/*
 * The Trouble Center's jobs, in our own words. The game sets a flag as each is solved, and puts them
 * on the board as the story goes on; none can be failed.
 */
export const TROUBLES_SECTION = 'Troubles';
const SOLVED = 5374;

/* the story steps at which the board gets more: the first are there once the first chapter has begun */
const BOARD = { start: 23, one: 56, two: 112, three: 164, four: 215, five: 261, train: 281, six: 339, seven: 373, eight: 401 } as const;

interface Trouble {
    readonly no: number;
    readonly from: keyof typeof BOARD;
    readonly room: string;
    readonly title: string;
    readonly detail: string;
    readonly reward: string;
    readonly needs?: string;
    /** its pin, where the game keeps one flag for the thing: one only the job keeps track of has none */
    readonly pin?: { readonly room: string; readonly id: string };
}

export const TROUBLES: readonly Trouble[] = [
    { no: 1, from: 'start', room: 'gor_02', title: 'Garf’s lost key', detail: 'He is locked out of his house at the far right of the east side. The House Key lies on a roof ledge by the badge shop in the main square.', reward: '20 coins' },
    { no: 2, from: 'start', room: 'gor_01', title: 'McGoomba’s parcel', detail: 'He stands behind the cook’s house in the main square. Take his box to Goomfrey on the east side, then come back.', reward: '20 coins' },
    { no: 3, from: 'start', room: 'gor_02', title: 'Arfur’s survey', detail: 'His stall is outside the Trouble Center. Answer his three questions: any answer will do.', reward: '20 coins' },
    { no: 4, from: 'start', room: 'gor_01', title: 'Goomther’s runaway', detail: 'He waits in the main square. The one he looks for is in the alley on the east side, then on the harbor, then in the alley behind the main square. Talk to him in all three.', reward: '20 coins' },
    { no: 5, from: 'start', room: 'gor_01', title: 'Knock some sense into Mousimilian', detail: 'He stands outside the shop in the main square. Keep hitting him with the hammer; when he says he remembers, stop at once. One more hit and he forgets again.', reward: 'A tip: Petalburg pays two coins more for a Sleepy Sheep than one costs in Rogueport' },
    { no: 6, from: 'start', room: 'gor_00', title: 'Bomberto is hungry', detail: 'He is at the harbor. Give him any food; a plain Mushroom is enough.', reward: '11 coins' },
    { no: 7, from: 'one', room: 'gon_08', title: 'Hide and seek with Koopook', detail: 'He hides in Hooktail Castle, on the high ledge of the tall room next to the great hall. Talk to him with Koops out.', reward: 'A Special Card, which opens the plane game in the Pianta Parlor' },
    { no: 8, from: 'one', room: 'nok_01', title: 'Listen to the mayor of Petalburg', detail: 'Go to the pink house and let him tell his story to the end.', reward: 'A Turtley Leaf' },
    { no: 9, from: 'one', room: 'gor_01', title: 'Stock for the main square’s shop', detail: 'The shopkeeper wants five Courage Shells. He takes them one at a time, so you needn’t have them all at once.', needs: 'five Courage Shells', reward: 'An Ultra Shroom' },
    { no: 10, from: 'two', room: 'mri_01', title: 'A Life Shroom for the Puni elder', detail: 'Bring one to the entrance hall of the Great Tree.', needs: 'a Life Shroom', reward: '60 coins' },
    { no: 11, from: 'two', room: 'gor_03', title: 'Visit Lahla', detail: 'She works in the Pianta Parlor on the west side. Talk to her at the tables.', reward: '10 Pianta tokens' },
    { no: 12, from: 'two', room: 'tik_06', title: 'A father lost in the pit', detail: 'His child waits by the way into the pit under Rogueport. He is on floor 18: beat what is there, talk to him and leave by the pipe on floor 20.', reward: 'A Silver Card, which opens the paper game in the Pianta Parlor' },
    { no: 13, from: 'three', room: 'tou_05', title: 'Clean up for Jolene', detail: 'She is in the office of the arena in Glitzville. Pick up twenty Battle Trunks in the storage room, up the stairs too, show her, take them to Goomfrey on Rogueport’s east side and report back.', reward: '30 coins' },
    { no: 14, from: 'three', room: 'tik_12', title: 'Merlee’s cake', detail: 'She has the charm shop in the sewers under the east side. Ask Toce T. in Petalburg how it is made, and bring her Cake Mix.', needs: 'Cake Mix, which the shop on the train and others sell', reward: '30 coins' },
    { no: 15, from: 'three', room: 'nok_00', title: 'What Bub-ulber wants to eat', detail: 'He is planted on the west side of Petalburg. He eats two Hot Dogs, which the stand in Glitzville sells, and then a Mousse Cake: have the cook make one from Cake Mix.', needs: 'a Mousse Cake and two Hot Dogs', reward: 'A Dried Bouquet' },
    { no: 16, from: 'four', room: 'gor_01', title: 'The trouble with no name on it', detail: 'Someone waits on the roof of the cook’s house in the main square. What she wants is at the top of the tower in Hooktail Castle: have Flurrie blow at the back wall until a chest shows.', needs: 'Flurrie', reward: 'The badge you find, and company' },
    { no: 17, from: 'four', room: 'usu_00', title: 'The Silver Club’s newsletter', detail: 'Fetch the slip from the mayor of Twilight Town, take it to the Puni elder in the Great Tree, then to the mayor of Petalburg, then back.', reward: '30 coins' },
    { no: 18, from: 'four', room: 'gor_01', title: 'The cook’s book', detail: 'The Cookbook is in the treasure room of Creepy Steeple. Roll through the low hole behind the first room to get in. With it she can cook two things together.', needs: 'Tube Mode', reward: 'A Honey Shroom, and dishes made of two things', pin: { room: 'jin_05', id: 'chest_0' } },
    { no: 19, from: 'train', room: 'gor_03', title: 'Frankie has lost it again', detail: 'He stands on the west side. This time the Wedding Ring lies at the far right of Rogueport’s east side.', reward: 'A Gold Card, which opens the tube game in the Pianta Parlor' },
    { no: 20, from: 'five', room: 'usu_01', title: 'Eve’s question', detail: 'She lives next to the shop in Twilight Town. Speak to Podley behind his bar in Rogueport, linger until he says more to himself, then go back. She thanks you for the truth and for a kind story alike.', reward: 'A Meteor Meal' },
    { no: 21, from: 'five', room: 'dou_04', title: 'Goom Goom looks for a girl', detail: 'He is in the lift room of the Pirate’s Grotto. Talk to him once, then again with Goombella out.', needs: 'Goombella', reward: 'A Couple’s Cake' },
    { no: 22, from: 'six', room: 'rsh_03', title: 'Shopping for the train’s cook', detail: 'Hammer a tree beside Creepy Steeple for the leaf and a palm in Keelhaul Key’s jungle for the mango. Petuni, by the elder in the Great Tree, has the egg for the right answers to her quiz: first, second, second, first.', needs: 'a Golden Leaf, a Keel Mango and a Mystic Egg', reward: '40 coins' },
    { no: 23, from: 'six', room: 'pik_00', title: 'Toodles wants her magazine back', detail: 'She lives in Poshley Heights. Jolene has the magazine, in the office of the arena in Glitzville.', reward: 'A Platinum Card, which opens the boat game in the Pianta Parlor' },
    { no: 24, from: 'six', room: 'tou_01', title: 'The forgotten code', detail: 'The businessman by the hot dog stand in Glitzville set his briefcase to the number of chairs in four houses he visited. The code is 2, 6, 2, 5.', reward: 'A Hot Sauce, and he sells more of it afterwards' },
    { no: 25, from: 'seven', room: 'pik_00', title: 'Goldbob’s package', detail: 'Take it to General White, who has left again: ask Podley in Rogueport and at the juice bar in Glitzville, then Goldbob once more. He is asleep in Fahr Outpost after all: jump on his bed until he wakes.', reward: '64 coins' },
    { no: 26, from: 'seven', room: 'bom_02', title: 'Gob has lost his voice', detail: 'He stands by the houses in Fahr Outpost. The cook makes Honey Candy from Honey Syrup and Cake Mix.', needs: 'a Honey Candy', reward: '20 coins' },
    { no: 27, from: 'seven', room: 'pik_01', title: 'Toadia wants to meet Luigi', detail: 'She keeps the souvenir shop in Poshley Heights. Wear the L Emblem from the inner sanctum and talk to her.', needs: 'the L Emblem badge, worn', reward: 'A Choco Cake', pin: { room: 'pik_03', id: 'item_0' } },
    { no: 28, from: 'eight', room: 'win_00', title: 'Pests in Boggly Woods', detail: 'Talk to the merchant in the clearing, then beat the three foes that stand about in it.', reward: '20 coins, and he opens a stall by the Great Tree' },
    { no: 29, from: 'eight', room: 'pik_01', title: 'Bub says sorry', detail: 'He is by the sanctum in Poshley Heights. Pick a present for his mother, bring it to him, carry it to her house by the station, and come back.', needs: 'a Shroom Cake, a Keel Mango or a Fright Mask, as you pick', reward: '3 coins' },
    { no: 30, from: 'eight', room: 'bom_02', title: 'Swob’s graffiti', detail: 'He is at the right end of Fahr Outpost. The writing is on a wall fifty floors down in the pit: have Bobbery blow it off.', needs: 'Bobbery', reward: 'A Snow Bunny' },
];

export const troubleMissions: CatalogueMission[] = TROUBLES.map(t => ({
    id: `trouble-${t.no}`,
    title: t.title,
    group: 'side',
    section: TROUBLES_SECTION,
    detail: t.detail,
    ...(t.needs ? { needsText: t.needs } : {}),
    reward: t.reward,
    done: flagSet(SOLVED + t.no),
    when: past(BOARD[t.from]),
    availableWhen: past(BOARD[t.from]),
    revealWhen: past(BOARD[t.from]),
    where: getRoom(t.room).name,
    ...(t.pin ? { pins: [{ pinId: t.pin.id, locationId: t.pin.room }] } : {}),
}));
