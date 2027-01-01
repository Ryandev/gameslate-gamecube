import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { past, STAR_TAKEN } from './story.js';

/* The story, in our own words: what was before, and each part once it is behind him. */

const part = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `tale-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

export const BEFORE: ReferenceSection = {
    id: 'before',
    title: 'Before the journey',
    intro: 'What people tell, and how it starts.',
    entries: [
        part('old-town', 'The town that sank', 'A thousand years ago a rich town stood by the sea. In one night the ground took it, and nobody knows why.'),
        part('rogueport', 'Rogueport', 'Much later another town grew on the same spot: a harbor for sailors, thieves and people with no better place to go. They say the old treasure still lies below, behind a great door.'),
        part('letter', 'A letter from the princess', 'Princess Peach is travelling when an old merchant in Rogueport gives her a box. There is a map in it. She sends the map to Mario and asks him to come and look for the treasure with her. When he steps off the ship, she is nowhere to be found.'),
    ],
};

const OVER = 405;
export const TALE: ReferenceSection = {
    id: 'tale',
    title: 'The story so far',
    entries: [
        part('map', 'The map and the door', 'At the harbor a gang in odd suits goes after a student called Goombella, and Mario helps her. Her professor leads them under the town, to the great door. The map wakes up before it: seven Crystal Stars open the door, and the map shows where the first one is. The gang is looking for them as well.', past(20)),
        part('dragon', 'The dragon of Petal Meadows', 'Hooktail has eaten people of Petalburg for years, and sat on the Diamond Star. Koops, who lost his father to her, found his courage and came along. His father came out of her alive.', past(STAR_TAKEN.diamond)),
        part('held', 'Where the princess is', 'The X-Nauts hold her in their fortress: their leader, Sir Grodus, thinks she knows where the map is. The computer there, TEC, has taken a liking to her and lets her write to Mario in secret.', past(61)),
        part('sisters', 'The three from the shadows', 'Three Shadow Sirens follow Mario with a drawing of him from Grodus. Beldam leads them, and blames Vivian for everything that goes wrong.', past(88)),
        part('tree', 'A hundred and one friends', 'The X-Nauts had taken the Punies’ tree and locked up their elder. Flurrie opened a way in, and a hundred and one Punies followed Mario down to the Emerald Star. Lord Crump set a bomb as he fled, and his machine was beaten at the door.', past(STAR_TAKEN.emerald)),
        part('arena', 'The champion of Glitzville', 'The Gold Star sat in the champion’s belt, but that one was false. Mario fought his way up as the Great Gonzales, while fighters kept vanishing. Grubba, who ran the arena, had used the real star to take their strength and stay young.', past(STAR_TAKEN.gold)),
        part('name', 'The one who took his name', 'The bells of Creepy Steeple turned the people of Twilight Town into pigs. Doopliss did it, and then took Mario’s body, name and friends. Vivian stood by the shadow nobody knew, against her own sisters, and a missing letter gave him away.', past(STAR_TAKEN.ruby)),
        part('pirate', 'The pirate’s last treasure', 'Bobbery went to sea again for the first time since his wife died. Cortez, long dead, guarded the Sapphire Star in his grotto. He gave it up in the end, and his ship as well, just as Crump came for it with cannons.', past(262)),
        part('train', 'Three days on the train', 'Things went missing on the Excess Express, and then the passengers. It was Doopliss and the sisters, out to stop the train, and a swarm of Smorgs did the rest. In Poshley Heights the Garnet Star was still there: the one that was stolen was a copy.', past(STAR_TAKEN.garnet)),
        part('moon', 'To the moon', 'The last star was in the X-Nauts’ fortress, and the fortress is on the moon. A cannon in Fahr Outpost shot Mario there, and he took the star from Crump. But Grodus had left with Peach, and TEC, who had helped her, was switched off.', past(378)),
        part('door', 'Behind the great door', 'There was never a treasure. The seven stars had sealed in the demon that sank the old town, and opening the door set her free to be woken. Grodus wants to rule the world with her.', past(400)),
        part('end', 'The Shadow Queen', 'Beldam had used Grodus all along: the queen needed a body, and Peach was to be it. The people Mario had helped sent their wishes up through the stars, and Peach gave him the last of her own strength. The queen is gone, and the town goes on as it was.', past(OVER)),
    ],
};
