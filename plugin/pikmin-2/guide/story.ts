import { guardNotNull, type Condition, type ReferenceEntry, type ReferenceSection } from '@mabelguide/sdk';
import { hasBeen, hasMet, hasOnion, POKOS_COUNTER, readable, TREASURES_COUNTER } from '../flags.js';
import { faceIcon, SHIP_ICON, WRITES_ICON } from '../icons.js';
import { DEBT } from '../source.js';
import { AREAS } from '../stages.js';
import { TREASURE_COUNT } from '../treasures.js';

/*
 * The story and who is in it, in our own words, each part once he has played it: by the areas he has
 * set foot in, the Pikmin he has met and what the ship holds. What comes after the debt is told only
 * to one who has landed in the last area, and how it all turns out never (PIKTWO-39).
 */

const count = (counter: string, gte: number): Condition => ({ counter, gte });
const told = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `story-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });
const [, , , lastArea] = AREAS;
guardNotNull(lastArea, 'Pikmin 2 has four areas');
const AFTER_DEBT = hasBeen(lastArea.id);

export const BACKSTORY: ReferenceSection = {
    id: 'before',
    title: 'Before you land',
    entries: [
        told('before', 'Home to bad news', 'Captain Olimar comes home to Hocotate from the planet of the Pikmin to find the company he hauls freight for deep in debt. Louie, the new man, lost a whole load of golden carrots on his first trip, and Olimar’s own ship has been sold to pay for it.'),
        told('cap', 'A bottle cap', 'A small thing Olimar brought back for his son turns out to be worth a good sum. So the president sends him straight out again, with Louie and the company’s old ship, to look for more of the same.'),
    ],
};

export const STORY: ReferenceSection = {
    id: 'story',
    title: 'The story so far',
    intro: 'As far as you have played it.',
    entries: [
        told('landing', 'Apart', 'The landing was a rough one, and the two of them came down in different places. Louie found red Pikmin first, and with their help the captains found each other again.', hasOnion('red')),
        told('first-treasure', 'Worth something', 'What the ship took in were things nobody at home had ever seen. It gave each of them a name and a price, and the debt began to shrink.', count(TREASURES_COUNTER, 1)),
        told('purple', 'As strong as ten', 'Down in a cave stood flowers that swallow a Pikmin and give back another. What came up was purple, slow, and as strong as ten.', hasMet('purple')),
        told('wood', 'Over the wood', 'A treasure in the first cave was a map of the world as somebody once saw it, and it showed the ship a second place to land: a wood where the snow was already gone.', hasBeen('awakening-wood')),
        told('white', 'Under the ground', 'Other flowers gave white Pikmin, small and quick and full of poison. They smell what lies in the ground, so what the captains had walked over for days came to light.', hasMet('white')),
        told('pool', 'A third place to land', 'A second map lay in the wood, too heavy for all but the strongest. It led to a wet green place with a lake in the middle.', hasBeen('perplexing-pool')),
        told('yellow', 'Past the gates', 'By the lake they came upon yellow Pikmin and their Onion, and gates that had stung everyone else stood in the way no longer.', hasOnion('yellow')),
        told('blue', 'Into the water', 'Blue Pikmin and their Onion were in the wood all along, behind one of those gates. Now what lay under water could be fetched too.', hasOnion('blue')),
        told('half', 'Half the debt', `With ${readable(DEBT / 2)} Pokos on board the company was half way out of trouble.`, count(POKOS_COUNTER, DEBT / 2)),
        told('paid', 'Paid', `The ship held ${readable(DEBT)} Pokos: all that the company owed. What they had come for was done.`, AFTER_DEBT),
        told('back', 'Somebody is missing', 'Olimar was home before he saw that Louie wasn’t with him. So the president climbed in himself, and the ship went back to look, in a place it had not landed before.', AFTER_DEBT),
        told('all', 'Everything there is', `All ${TREASURE_COUNT} treasures are on board. There is nothing left on this planet that the ship would give a price for.`, count(TREASURES_COUNTER, TREASURE_COUNT)),
    ],
};

const who = (id: string, icon: string, [title, summary]: readonly [title: string, summary: string], revealWhen?: Condition): ReferenceEntry => ({ id: `who-${id}`, title, summary, icon, ...(revealWhen ? { revealWhen } : {}) });

export const PEOPLE: ReferenceSection = {
    id: 'people',
    title: 'Who is who',
    entries: [
        who('olimar', faceIcon('olimar'), ['Captain Olimar', 'Hauls freight for Hocotate, and is the only one who has been here before. He writes down what he thinks of every creature and treasure.']),
        who('louie', faceIcon('louie'), ['Louie', 'New at the company, says little and is always hungry. He is the other captain: Y Button changes to him.']),
        who('ship', SHIP_ICON, ['The ship', 'Old, proud, and worth more than it looks. It talks: it names the treasures, puts a price on each, and lets you know what it thinks of you.']),
        who('president', WRITES_ICON, ['The president', 'Owns the company and owes the money. He writes to the two of them now and then, when a day is over.']),
        who('president-here', faceIcon('president'), ['The president, in a space suit', 'He comes along himself now and takes the other captain’s place. He is as strong as either of them.'], AFTER_DEBT),
    ],
};
