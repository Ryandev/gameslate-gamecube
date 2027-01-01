/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): who each row of the table of characters is (src/data/npc_data.c), and who goes by which name in a room's scripts (rels) */
import { actorLabelToSlug, type ReferenceEntry, type ReferenceSection } from '@mabelguide/sdk';
import { past } from './story.js';

/*
 * Who is who. The running game says which row of its table of characters someone in the room is; most of
 * the named have a row to themselves, and some share one with others of their kind. Who wears another's
 * shape, and who a stranger turns out to be, is not told here.
 */

export interface Person {
    readonly name: string;
    /** the rows of the table; the first is who the picture is of */
    readonly rows: readonly number[];
    /** where the row stands for this person only */
    readonly room?: string;
    /** the game's own name for them, in its own bytes, where others in the room have the same row */
    readonly called?: string;
    /** the story has brought him to them at this step */
    readonly met: number;
    /** who they are, in our own words, true from that step on; someone of little weight has none */
    readonly who?: string;
    readonly where?: string;
    /** the page's title, where the name alone is a word other texts use too */
    readonly page?: string;
    /** told of from the start: How to play says what they do for him */
    readonly known?: true;
    /** the name is a secret until then, so the Map has no mark for him either */
    readonly secret?: true;
}

const TOWN = 'Rogueport, main square';
const EAST = 'Rogueport, east side';
const WEST = 'Rogueport, west side';
const HARBOR = 'Rogueport, harbor';
const UNDER = 'Rogueport Sewers';
const TREE = 'The Great Tree';
const ARENA = 'Glitzville, the Glitz Pit';
const TRAIN = 'Excess Express';
const OUTPOST = 'Fahr Outpost';

export const PEOPLE: readonly Person[] = [
    { name: 'Princess Peach', rows: [200, 62, 63, 64, 65, 201], met: 0, who: 'She sent Mario a treasure map from Rogueport, and was gone before he got there.' },
    { name: 'Goombella', rows: [0], met: 7, known: true, who: 'A student of old things, and the first to come along. Ask her about any place, person or foe.' },
    { name: 'Lord Crump', rows: [48], met: 7, who: 'He leads the gang at the harbor. His people want the same map as Mario.' },
    { name: 'Professor Frankly', rows: [77], met: 9, who: 'He taught Goombella. He reads the map each time a star is found, and says where the next one is.', where: EAST },
    { name: 'Toadsworth', rows: [67], met: 9, who: 'He looks after the princess, and waits at the inn for news of her.', where: TOWN },
    { name: 'Podley', rows: [78], room: 'gor_01', met: 9, who: 'He keeps the bar at the inn, and knows the town’s people.', where: TOWN },
    { name: 'Zess T.', rows: [81], met: 9, known: true, who: 'She cooks: bring her something to eat and she makes a dish of it. Mind where you step near her door.', where: TOWN },
    { name: 'Charlieton', rows: [23], met: 56, who: 'A pedlar with a few things at a high price.', where: TOWN },
    { name: 'Goomther', rows: [87], room: 'gor_01', called: '834e838a837b815b8250', met: 9 },
    { name: 'McGoomba', rows: [87], room: 'gor_01', called: '834e838a837b815b8252', met: 9 },
    { name: 'Mousimilian', rows: [93], room: 'gor_01', called: '83608385815b82b382f18250', met: 9 },
    { name: 'Merlon', rows: [16], met: 9, known: true, who: 'Bring him three Shine Sprites and he raises a partner’s rank.', where: EAST },
    { name: 'Grifty', rows: [22], met: 9, who: 'He sells old stories of the town, told in full.', where: `${EAST}, on the roof` },
    { name: 'Darkly', rows: [80], met: 9, who: 'He stands in an alley with a pen, for whoever needs a name written down.', where: EAST },
    { name: 'Gus', rows: [89], room: 'gor_02', called: '939091af92638250', met: 9 },
    { name: 'Garf', rows: [89], room: 'gor_02', called: '939091af92638251', met: 9 },
    { name: 'Goose', rows: [89], room: 'gor_02', called: '939091af92638252', met: 9 },
    { name: 'Goomfrey', rows: [87], room: 'gor_02', met: 9 },
    { name: 'Pierre', rows: [93], room: 'gor_02', met: 9 },
    { name: 'Arfur', rows: [97], met: 9 },
    { name: 'Swindell', rows: [68], room: 'gor_02', called: '837b838d8368815b8250', met: 9 },
    { name: 'Larson', rows: [68], room: 'gor_02', called: '837b838d8368815b8251', met: 9 },
    { name: 'Ishnail', rows: [70], met: 9, who: 'The head of the Robbos, the gang that holds the east side.', where: EAST },
    { name: 'Lumpy', rows: [53], met: 9, who: 'A dreamer at the dock with a plan to find oil, if somebody lends him the money.', where: HARBOR },
    { name: 'Merluvlee', rows: [19], met: 13, known: true, who: 'For a few coins she sees where a Star Piece or a Shine Sprite is, and it gets its mark on the game’s own map.', where: `${UNDER}, under the town` },
    { name: 'Dazzle', rows: [18], met: 13, known: true, who: 'He trades badges for Star Pieces.', where: `${UNDER}, under the town` },
    { name: 'Wonky', rows: [21], met: 13, who: 'He sells tall tales, for less than they cost elsewhere.', where: `${UNDER}, under the town` },
    { name: 'Herb T.', rows: [79], met: 13, where: `${UNDER}, under the town` },
    { name: 'Eddie the Mask', rows: [68], room: 'tik_00', called: '837b838d8368815b8252', met: 13 },
    { name: 'Merlee', rows: [20], met: 13, who: 'For coins she casts a charm that now and then helps in a fight.', where: UNDER },
    { name: 'Chet Rippo', rows: [17], met: 13, who: 'For 39 coins he takes a level from one of Mario’s three numbers and puts it on another.', where: UNDER },
    { name: 'Kroop', rows: [31], met: 27, who: 'The old mayor of the village. He gets names wrong, but he knows where the castle’s key stones are.', where: 'Petalburg' },
    { name: 'Koopie Koo', rows: [32], met: 27, who: 'Koops’s girlfriend, with a temper and a good heart.', where: 'Petalburg' },
    { name: 'Koops', rows: [29], met: 27, who: 'A shy young Koopa. His father went to the castle ten years ago and didn’t come back.', where: 'Petalburg' },
    { name: 'Bub-ulber', rows: [13], met: 26, where: 'Petalburg' },
    { name: 'Niff T.', rows: [24], room: 'nok_00', met: 26, where: 'Petalburg' },
    { name: 'Toce T.', rows: [5], room: 'nok_01', met: 27, where: 'Petalburg' },
    { name: 'Koopook', rows: [1], room: 'gon_08', met: 50, where: 'Hooktail Castle' },
    { name: 'Ms. Mowz', rows: [37], met: 52, who: 'A thief with fine manners and a nose for badges. She turns up wherever one is to be had.' },
    { name: 'Koopley', rows: [30], met: 56, who: 'Koops’s father.', where: 'Petalburg' },
    { name: 'Sir Grodus', rows: [46, 47], met: 59, who: 'The head of the X-Nauts. He has the princess, and wants all seven stars.' },
    { name: 'TEC', rows: [], met: 59, who: 'The computer of the X-Nauts’ base. It has questions about people that only the princess answers.' },
    { name: 'Bowser', rows: [199, 212], met: 59, who: 'He has heard that someone else took the princess, and that there are stars to be had. He wants both.' },
    { name: 'Kammy Koopa', rows: [207, 208, 209, 210], met: 61, who: 'Bowser’s right hand. She does the thinking.' },
    { name: 'Punio', rows: [101], met: 68, who: 'A small Puni whose home, the great tree, has been taken by the X-Nauts.', where: TREE },
    { name: 'Beldam', rows: [44], met: 83, who: 'The eldest of the three Shadow Sirens, who work for the X-Nauts.' },
    { name: 'Marilyn', rows: [43], met: 83, who: 'The second of the Shadow Sirens: few words and heavy blows.' },
    { name: 'Vivian', rows: [40, 41, 42], met: 86, who: 'The youngest of the Shadow Sirens. Her sister blames her for everything.' },
    { name: 'Flurrie', rows: [45], met: 83, who: 'She left the stage for a quiet house in the woods, and doesn’t show herself without her Necklace.', where: 'Boggly Woods' },
    { name: 'Puniper', rows: [103], met: 90, who: 'He doubts everything Punio says.', where: TREE },
    { name: 'Puni elder', rows: [105], met: 94, who: 'The head of the Punis. Once she begins to scold, she takes her time.', where: TREE },
    { name: 'Petuni', rows: [102], met: 101, who: 'Punio’s little sister.', where: TREE },
    { name: 'Jabble', rows: [104], met: 91, who: 'The one Puni who keeps to himself, and a friend of the tribe the others fight with.', where: TREE },
    { name: 'Pungent', rows: [106], met: 91, where: TREE },
    { name: 'Pungry', rows: [107], met: 91, where: TREE },
    { name: 'Doe T.', rows: [110], met: 76 },
    { name: 'Don Pianta', rows: [72], met: 122, who: 'The boss of the west side. Who wants a ticket for the blimp or the train goes through him.', where: WEST },
    { name: 'Francesca', rows: [75, 76], met: 123, who: 'The Don’s daughter. She means to marry Frankie, whatever her father says.' },
    { name: 'Frankie', rows: [73, 74], met: 123, who: 'One of the Don’s men, until he ran off with the Don’s daughter.' },
    { name: 'Vinny', rows: [71], room: 'gor_03', called: '837d8374834283418250', met: 122, where: WEST },
    { name: 'Tony', rows: [71], room: 'gor_03', called: '837d8374834283418251', met: 122, where: WEST },
    { name: 'Rocko', rows: [71], room: 'gor_03', called: '837d8374834283418252', met: 122, where: WEST },
    { name: 'Lahla', rows: [27], room: 'gor_03', called: '836f836a815b8365838c8354', met: 122, who: 'She runs the games at the Pianta Parlor.', where: WEST },
    { name: 'Peeka', rows: [27], room: 'gor_03', called: '935888f5', met: 122, where: WEST },
    { name: 'Lucky', rows: [92], met: 122, page: 'Lucky the Bob-omb', who: 'He draws the lottery. Look in once a day with your ticket.', where: WEST },
    { name: 'Goomez', rows: [87], room: 'gor_03', called: '834e838a837b815b8250', met: 122, where: WEST },
    { name: 'Luigi', rows: [55], met: 122, known: true, who: 'Mario’s brother is on an adventure of his own, and has a new part to tell each time.', where: 'Rogueport' },
    { name: 'Blooey', rows: [56, 61], met: 176, where: 'Rogueport' },
    { name: 'Jerry', rows: [57], met: 221, where: 'Rogueport' },
    { name: 'Torque', rows: [58], met: 221, where: 'Rogueport' },
    { name: 'Hayzee', rows: [59], met: 271, where: 'Rogueport' },
    { name: 'Screamy', rows: [60], met: 347, where: 'Rogueport' },
    { name: 'Stewart', rows: [82], met: 127, who: 'He takes the tickets for the blimp.', where: 'Rogueport Station' },
    { name: 'Porter', rows: [183], room: 'gor_04', met: 127, where: 'Rogueport Station' },
    { name: 'Laki', rows: [128], room: 'gor_04', met: 127, where: 'Rogueport Station' },
    { name: 'Grubba', rows: [116, 117], met: 131, who: 'He runs the Glitz Pit, and signs up anyone with a good name.', where: ARENA },
    { name: 'Jolene', rows: [113, 114], met: 131, who: 'She runs the arena’s day, sets the matches and keeps her thoughts to herself.', where: ARENA },
    { name: 'Rawk Hawk', rows: [111], met: 131, who: 'The champion, and loud about it.', where: ARENA },
    { name: 'King K', rows: [246], room: 'tou_10', met: 134, who: 'A fighter of the minor league who shares your locker room and wants to retire soon.', where: ARENA },
    { name: 'Bandy Andy', rows: [129], room: 'tou_10', met: 134, who: 'A fighter of the minor league with his eye on the arena’s secrets.', where: ARENA },
    { name: 'Cleftor', rows: [288], met: 134, where: ARENA },
    { name: 'Sir Swoop', rows: [239], room: 'tou_10', met: 134, where: ARENA },
    { name: 'The Koopinator', rows: [307], met: 145, where: ARENA },
    { name: 'Shellshock', rows: [282], met: 145, where: ARENA },
    { name: 'Mr. Hoggle', rows: [124], met: 127, who: 'He sells hot dogs by the arena.', where: 'Glitzville' },
    { name: 'Yoshi', rows: [120], met: 138, who: 'Hatched from the egg that ran away on the plaza, and ready for the ring at once.' },
    { name: 'Dupree', rows: [28], met: 127 },
    { name: 'Prince Mush', rows: [127], met: 164, who: 'The arena’s first champion.', where: ARENA },
    { name: 'Mayor Dour', rows: [139, 140], met: 178, who: 'The mayor of a village under a curse: when the bell rings, someone turns into a pig.', where: 'Twilight Town' },
    { name: 'Eve', rows: [135], room: 'usu_01', called: '82a882ce82b382f1', met: 179, where: 'Twilight Town' },
    { name: 'Gloomer', rows: [133], room: 'usu_00', called: '91ba906c8260', met: 178, where: 'Twilight Town' },
    { name: 'Flo', rows: [145], room: 'usu_01', called: '834a838983588267', met: 179, where: 'Twilight Town' },
    { name: 'Maude', rows: [145], room: 'usu_01', called: '834a838983588268', met: 179, where: 'Twilight Town' },
    { name: 'Doopliss', rows: [149, 150], met: 209, secret: true, who: 'He lives in the steeple and takes the shape of others. Who knows his name has power over him.', where: 'Creepy Steeple' },
    { name: 'Flavio', rows: [154], met: 222, who: 'A rich man who is bored. He has a ship, and likes to be the one giving orders.' },
    { name: 'Admiral Bobbery', rows: [160, 161, 162], met: 225, who: 'The best sailor in town, and he has sworn never to go to sea again.', where: EAST },
    { name: 'Pa-Patch', rows: [153], met: 229, who: 'A rough Bob-omb of Flavio’s crew.', where: 'Keelhaul Key' },
    { name: 'Four-Eyes', rows: [155], met: 229, who: 'A sailor with glasses, and always somewhere else when there is work.', where: 'Keelhaul Key' },
    { name: 'Bomberto', rows: [83], room: 'gor_00', called: '90859576837b838095ba8260', met: 229, where: HARBOR },
    { name: 'The Whacka', rows: [165], met: 233, who: 'A rare creature that gives something when hit. Don’t do that too often: there is only the one.', where: 'Keelhaul Key' },
    { name: 'Goom Goom', rows: [164], met: 246, where: 'The Pirate’s Grotto' },
    { name: 'Cortez', rows: [163], met: 255, who: 'The old pirate king. He has all the treasure he could want, and a ship.', where: 'The Pirate’s Grotto' },
    { name: 'Pennington', rows: [169], met: 283, who: 'He takes himself for a great detective, and Mario for his helper.', where: TRAIN },
    { name: 'Toodles', rows: [167], met: 283, who: 'A rich lady who travels first class.', where: TRAIN },
    { name: 'Zip Toad', rows: [171, 172], met: 283, who: 'A film star who would rather not be disturbed.', where: TRAIN },
    { name: 'Heff T.', rows: [168], met: 283, who: 'He travels with a large appetite.', where: TRAIN },
    { name: 'Ratooey', rows: [173], met: 283, who: 'A businessman with a case he doesn’t let out of his sight.', where: TRAIN },
    { name: 'Chef Shimi', rows: [177], met: 284, who: 'The cook. Somebody has been at his pot.', where: TRAIN },
    { name: 'Goldbob', rows: [180], met: 283, who: 'A rich man on a journey with his family.', where: TRAIN },
    { name: 'Sylvia', rows: [181], met: 283, who: 'Goldbob’s wife.', where: TRAIN },
    { name: 'Bub', rows: [182], met: 283, page: 'Young Bub', who: 'Their son. He loves trains, and it is his birthday.', where: TRAIN },
    { name: 'Ghost T.', rows: [170], met: 297, who: 'A passenger from long ago who still has something on board.', where: TRAIN },
    { name: 'Toadia', rows: [184], met: 335, where: 'Poshley Heights' },
    { name: 'Mayor of Fahr Outpost', rows: [189], met: 353, who: 'He knows of a cannon that reaches the moon, and doesn’t talk about it to strangers.', where: OUTPOST },
    { name: 'General White', rows: [194], met: 356, who: 'One of the two who must agree before the cannon may fire. Nobody finds him in the same place twice.' },
    { name: 'Nob', rows: [190], met: 353, where: OUTPOST },
    { name: 'Rob', rows: [191], met: 353, where: OUTPOST },
    { name: 'Fred', rows: [192], met: 353, where: OUTPOST },
    { name: 'Swob', rows: [193], room: 'bom_02', called: '837b83808377834345', met: 354, where: OUTPOST },
    { name: 'Gob', rows: [193], room: 'bom_02', called: '837b83808377834348', met: 354, where: OUTPOST },
];

/** The main cast: whoever there is something to say of. */
export const CAST: readonly Person[] = PEOPLE.filter(p => p.who !== undefined).sort((a, b) => a.met - b.met);

export const personId = (name: string): string => actorLabelToSlug(name);
/** The picture on a person's page; the Map finds its own by the name. */
export const personIcon = (name: string): string => `who-${personId(name)}`;

const pageOf = ({ name, page = name, who, where, met, known, rows }: Person): ReferenceEntry => ({
    id: personId(name),
    title: page,
    ...(rows.length === 0 ? {} : { icon: personIcon(name) }),
    summary: who,
    ...(where === undefined ? {} : { where }),
    ...(known || met === 0 ? {} : { revealWhen: past(met) }),
});

export const WHO_IS_WHO: ReferenceSection = { id: 'people', title: 'Who is who', intro: 'The people of the story, in the order he meets them. Each waits until then.', entries: CAST.map(pageOf) };

/** Names a text may say though a page waits for them: people.test.ts holds that the story has shown each by then. */
export const SHOWN_BY_THEN: readonly string[] = WHO_IS_WHO.entries.map(e => e.title);
