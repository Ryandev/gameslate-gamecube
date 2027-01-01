import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { AREA } from '../stages.js';
import { episodeOpen, LAST_SHINE, shine, sinceBoathouse, sinceChase, sinceEverySeventh, sinceIn, sinceSquare, sinceYoshi } from './conditions.js';

/*
 * The story and who is in it, in our own words, each part once it has been played. Who hides behind
 * the shadow is told only to one who has seen it, and how it all ends never.
 */

const told = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `story-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

/* the courses by the game's own count of them */
const [GELATO, PINNA, NOKI, PIANTA] = [2, 3, 5, 6];
const UNMASKED = episodeOpen(PINNA, AREA.pinna, 2);
const RACED: Condition = { any: [episodeOpen(GELATO, AREA.gelato, 5), episodeOpen(NOKI, AREA.noki, 5), episodeOpen(PIANTA, AREA.pianta, 2)] };

export const BACKSTORY: ReferenceSection = {
    id: 'before',
    title: 'Before the holiday',
    entries: [
        told('island', 'An island in the sun', 'Isle Delfino has the shape of a dolphin, and it lives by its light: the Shine Sprites, gathered at the great gate over the plaza. People come from far away to lie on its beaches.'),
        told('paint', 'Somebody with a brush', 'Shortly before Mario’s plane lands, somebody who looks just like him goes round the island and smears it with slime and scribbles. The Shine Sprites flee, and the sun goes dim. All that anybody saw was a cap and a moustache.', sinceIn(AREA.plaza)),
    ],
};

export const STORY: ReferenceSection = {
    id: 'story',
    title: 'The story so far',
    intro: 'As far as you have played it.',
    entries: [
        told('landing', 'A bad landing', 'Mario, Princess Peach and old Toadsworth came for a rest. The runway was covered in slime, and something was alive in it. Beside it lay a pump that could talk.'),
        told('court', 'Guilty', 'With the runway clean, the police came for him. The judge wouldn’t hear the princess: Mario stays until the island is clean again, and the Shine Sprites are back.', sinceIn(AREA.plaza)),
        told('shadow', 'The one who did it', 'A blue shadow in Mario’s shape tried to carry off Peach across the plaza. Mario got her back, and the shadow got away through a painted M in the statue’s foot.', sinceChase),
        told('slime', 'The plaza gives up its doors', 'Slime had swallowed more than the statue. With every heap washed away a building came up again, and on its wall another scribble to go through.', sinceBoathouse),
        told('balloon', 'He has her', 'The shadow came back for Peach, and this time he took her across the water, to the fair on Pinna Island.', sinceIn(AREA.pinna)),
        told('unmasked', 'Behind the shadow', 'The great machine came down, and the shadow took off his mask: Bowser’s son. He believes that Peach is his mother and Mario a thief who means to take her from him. A strange old man in a white coat gave him the brush, he says. Then he flew off with her, towards the mountain.', UNMASKED),
        told('yoshi', 'Out of the egg', 'The egg the shadow ran off with was Yoshi’s. Since then one hatches wherever you find an egg, for the fruit it asks for.', sinceYoshi),
        told('flood', 'The water rises', 'With the shadow beaten seven times over, the plaza lay under water for a while. The gate had been holding it back, and with it a cave: the way into the mountain.', sinceIn(AREA.corona)),
        told('end', 'The light is back', 'The tub is down, and the family with it. The gate over the plaza shines again. What is still missing is yours to look for: nobody hurries you now.', shine(LAST_SHINE)),
    ],
};

const who = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `who-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

export const PEOPLE: ReferenceSection = {
    id: 'people',
    title: 'Who is who',
    entries: [
        who('mario', 'Mario', 'Came for a holiday and got a mop. Nobody on the island trusts him at first; they warm to him as the place gets clean.'),
        who('fludd', 'FLUDD', 'The talking pump on his back, made by Professor Gadd. It tells you what each nozzle is for, and what it makes of a place.'),
        who('peach', 'Princess Peach', 'The one who saw the shadow in the island’s own film before anybody else did. She needed a rest from the castle, and brought Mario along.'),
        who('toadsworth', 'Toadsworth', 'Has looked after the princess since she was small, and worries. He and his Toads stay in the plaza.'),
        who('piantas', 'The Piantas', 'The big, round people with a palm on their heads, at home in the village on the hill and everywhere in the plaza. Some will throw you a long way if you let them.'),
        who('nokis', 'The Nokis', 'The small people with a shell, from the bay. The dirty water there makes them ill. The old one on the cliffs knows its secrets.', sinceIn(AREA.noki)),
        who('raccoons', 'The raccoons', 'They trade in the boathouse: ten blue coins for a Shine Sprite. Another runs boats where there is water to cross.', sinceBoathouse),
        who('shadow', 'Shadow Mario', 'Blue as water, with a brush that paints slime and doors. He runs, and wants you to run after him.', sinceSquare),
        who('racer', 'Il Piantissimo', 'A runner who thinks no one is faster. Look at him closely: he isn’t from the island. Beat him to the flag, three times in three places, for a Shine Sprite each.', RACED),
        who('son', 'Bowser Jr.', 'The one behind the shadow. Stubborn, quick, and sure that he is saving his mother.', UNMASKED),
        who('bowser', 'Bowser', 'On holiday himself, in a tub on top of the mountain, and not pleased to have company.', { all: [sinceEverySeventh, sinceIn(AREA.corona)] }),
    ],
};
