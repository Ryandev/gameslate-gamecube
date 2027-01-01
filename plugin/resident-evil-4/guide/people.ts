import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { beenIn, chaptersBehind, doneIn } from '../marks.js';

/*
 * The story and who is in it, in our own words, each part once he has played it: by the chapters the
 * game itself has marked as ended, and the rooms he has entered. What comes is never told.
 */

const told = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `story-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });
const after = (chapters: number, id: string, title: string, summary: string): ReferenceEntry => told(id, title, summary, chaptersBehind(chapters));

export const BACKSTORY: ReferenceSection = {
    id: 'before',
    title: 'Before the forest',
    badge: '',
    entries: [
        told('city', 'A first day at work', 'Six years ago Leon Kennedy put on a police uniform for the first time, in a city where the dead had begun to walk. He was one of the few who got out. The company that had caused it didn’t outlive it for long.'),
        told('daughter', 'The president’s daughter', 'Leon works for the government now. He was about to start guarding the president’s family when the daughter, Ashley Graham, was taken on her way home from university. Somebody on the inside must have helped.'),
        told('trail', 'One small trail', 'A girl who looks like her was seen in a lonely corner of Europe. Nobody is sure, so only one man is sent: Leon, with a photograph, a pistol and a radio.'),
    ],
};

export const STORY_SO_FAR: ReferenceSection = {
    id: 'story-so-far',
    title: 'The story so far',
    badge: '',
    intro: 'As far as you have played it.',
    entries: [
        told('axe', 'No answer but an axe', 'Two local policemen drove Leon to the edge of the forest. In the first house he showed the photograph to a man, who went for him with an axe. Outside, the policemen were gone, and so was the way back.', beenIn(0x101)),
        after(1, 'wardrobe', 'The man in the wardrobe', 'The whole village came for Leon, until a bell rang and they all walked off to pray. Beyond the farm he found a stranger tied up in a wardrobe. Then the chief of the village came in, and struck them both down.'),
        after(2, 'blood', 'Something in the blood', 'While he was out, somebody in a hood put a needle into Leon’s neck. He woke tied to the stranger, and they got free together. At his own house the chief had Leon by the throat, looked him in the eye, and let him go: they were of the same blood now, he said.'),
        after(3, 'water', 'What lives in the lake', 'Ashley was said to be in the church, and the church was locked. On the lake Leon saw the body of a policeman thrown to something huge, and then he had to cross. He reached the far shore, coughed blood, and lay there until night.'),
        after(4, 'church', 'Behind the coloured lights', 'He found Ashley, unhurt, locked up in the church. A man in purple robes stood in their way, Osmund Saddler, who leads these people. Both of them, he said, carry an egg of his, and once hers has hatched she’ll go home to her father. They jumped out of the window.'),
        after(5, 'cabin', 'Three in a cabin', 'Chased over the bridge, they ran into a cabin, and into the man from the wardrobe. The two men held it together until the villagers gave up. Then he was off again. He had forgotten something.'),
        after(6, 'gate', 'No road home', 'The way out was shut by a gate that opens only to the chief’s eye. In the barn the chief turned out to be no man any more, and Leon took the eye from what was left. Beyond it there was no road, only a castle.'),
        after(7, 'castle', 'The young lord', 'The castle belongs to Ramon Salazar, twenty years old and small as a child, who let Saddler’s creatures out from under it. Ashley ran ahead when she found blood on her hand, and a wall closed round her.'),
        after(8, 'red', 'A woman in red', 'Salazar dropped Leon into the sewer, and he fought his way up again through the gallery and the maze. In a bedroom behind it a woman held a gun to his back: Ada Wong, whom he had thought dead since that night six years ago. She wouldn’t say whom she works for.'),
        after(9, 'luis', 'Medicine and a sample', 'Luis came with what he had gone back for: medicine that slows the eggs, and a sample of the creature they come from. Saddler killed him before Leon’s eyes and took the sample. The medicine Luis could still hand over.'),
        after(10, 'alone', 'Ashley by herself', 'Leon shot Ashley free from the wall, but she was on the far side of it. So she went on alone, past the men and the walking armour, and found her own way back to him.'),
        after(11, 'pit', 'Down the pit', 'An insect carried Ashley off for a ceremony. Leon climbed the clock tower after her, and in the throne room Salazar opened the floor under him. At the bottom one of his two bodyguards was waiting.'),
        after(12, 'mine', 'Under the castle', 'The lift came up in a mine. Two giants stood in the furnace, and behind them lay caves full of insects and machines. But the way led up again.'),
        after(13, 'carts', 'The stone and the lion', 'Through old ruins and down a railway Leon fetched the stone that opens the last door before the tower. Somewhere up there the ceremony was under way.'),
        after(14, 'tower', 'The end of the castle', 'He came too late. Ashley was already on her way to an island. Salazar gave himself to the creature in his tower, and died as part of it. Ada had a boat at the harbour, and took Leon across.'),
        after(15, 'island', 'Behind a steel door', 'The island is where Saddler’s people make their soldiers. Leon saw Ashley on a screen, and had to get the key to her cell from something that wouldn’t stay dead.'),
        after(16, 'lorry', 'Taken again', 'They got out with the rubbish and broke through in a lorry. At the end of the road Saddler called, and Ashley went to him: the egg in her obeys him now. Leon could only put a tracker on her.'),
        after(17, 'krauser', 'An old comrade', 'Somebody Leon once served with had been dead for two years, or so everybody thought. He was the one who took Ashley. They fought it out with knives, and again on the ruins, where the thing in his arm didn’t save him.'),
        after(18, 'light', 'Rid of it', 'A pilot cleared the camp for Leon and was shot down for it. Leon got Ashley away from Saddler, and in a laboratory a machine burned the eggs out of them both. It hurt, but it worked.'),
        told('home', 'The ride home', 'Saddler died on the building site, with a rocket from Ada. She took the sample for herself, threw Leon the key to a jet-ski, and set the island to blow up. He and Ashley were out at sea when it did.', doneIn(0x333, 1)),
    ],
};

const who = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `who-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

export const PEOPLE: ReferenceSection = {
    id: 'people',
    title: 'Who is who',
    badge: '',
    entries: [
        who('leon', 'Leon S. Kennedy', 'You. A policeman for one night, and since then an agent. Quick, dry, and hard to frighten.'),
        who('hunnigan', 'Ingrid Hunnigan', 'The voice on the radio. She passes on what the agency knows, as long as the line holds.'),
        who('ashley', 'Ashley Graham', 'The president’s daughter, twenty, and the reason you are here. She has no gun, but fits through where you don’t, and hides when you tell her to.'),
        who('merchant', 'The merchant', 'Nobody knows where he comes from, or how he is always there first. He buys treasure, sells guns, and takes no side. Blue flames mark his place.'),
        who('luis', 'Luis Sera', 'Says he was a policeman in Madrid. He is good with a pistol, and knows more of what goes on here than he lets on.', beenIn(0x104)),
        who('chief', 'Bitores Mendez', 'The chief of the village, twice as broad as anybody in it. One of his eyes is not his own.', chaptersBehind(2)),
        who('saddler', 'Osmund Saddler', 'The head of the faith they follow here. He speaks softly, and everyone who carries one of his creatures does what he wants.', chaptersBehind(4)),
        who('salazar', 'Ramon Salazar', 'The eighth lord of the castle. His forefathers shut the creatures in, and he let them out.', chaptersBehind(7)),
        who('ada', 'Ada Wong', 'Leon knows her from that night six years ago. She helps him when it suits her, and never says for whom she does it.', chaptersBehind(8)),
        who('krauser', 'Jack Krauser', 'Trained with Leon, and is better with a knife than anybody. He isn’t here for Saddler either.', beenIn(0x318)),
        who('mike', 'Mike', 'The pilot of the helicopter over the camp. Do what he says, and do it at once.', beenIn(0x321)),
    ],
};
