import { guardNotNull, type Catalogue, type Condition, type ReferenceEntry, type ReferenceSection } from '@mabelguide/sdk';
import { hasBeen, hasMet } from '../flags.js';
import { partSeen } from '../parts.js';
import { AREAS } from '../stages.js';
import { BACKSTORY, STORY } from './story.js';

/*
 * Ref, in our own words: the pad, how a day goes, the three colours, and the creatures by how each
 * is beaten. The colours are told from the start, for Missions says which of them a part takes. An
 * ordinary creature waits until he has been to an area it lives in, and names only the areas he has
 * been to; one that is a surprise waits until he has met it (met.ts).
 */

const HOW_TO_PLAY: ReferenceSection = {
    id: 'how_to_play',
    title: 'How to play',
    pad: 'gamecube',
    entries: [
        {
            id: 'controls',
            title: 'The controller',
            summary: 'What each button and stick does.',
            rows: [
                { label: 'Control Stick', detail: 'Walks, and moves the cursor ahead of Olimar.', buttons: ['stick'], short: 'Walk and aim' },
                { label: 'A Button', detail: 'Throws a Pikmin at the cursor; keep it down to aim first. At a sprout, plucks it. With none near, Olimar punches.', buttons: ['A'], short: 'Throw, pluck, punch' },
                { label: 'B Button', detail: 'Whistles: hold it, and every Pikmin in the ring comes to you.', buttons: ['B'], when: ['held'], short: 'Whistle' },
                { label: 'X Button', detail: 'Lets everyone go. They stand apart by colour, so this is also how to sort them.', buttons: ['X'], short: 'Let them go' },
                { label: 'C-Stick', detail: 'Sends the whole group that way, to swarm, or to steer it round an edge.', buttons: ['cstick'], short: 'Move the group' },
                { label: 'Y Button', detail: 'Opens the game’s own screen of the area, the parts and the controls.', buttons: ['Y'], short: 'Area and parts' },
                { label: 'L Button', detail: 'Turns the camera behind Olimar.', buttons: ['L'], short: 'Camera behind' },
                { label: 'R Button', detail: 'Brings the camera nearer or farther.', buttons: ['R'], short: 'Zoom' },
                { label: 'Z Button', detail: 'Looks from high above, and back.', buttons: ['Z'], short: 'View from above' },
                { label: 'START', detail: 'Pauses. From here you can also end the day early.', buttons: ['start'], short: 'Pause' },
            ],
        },
        {
            id: 'day',
            title: 'A day',
            summary: 'One day, one area, and everyone home before the sun is down.',
            notes: [
                'Olimar’s air lasts 30 days, and a day begins when you land.',
                'The ship has lost 30 parts. It needs 25 of them to fly home, by the end of day 30. The other five it can do without: Missions says so at each, and lists them apart.',
                'At sunset only the Pikmin in his group or at an Onion come along. Any left elsewhere are lost.',
                'What is done stays done: a wall that is down stays down, and a part carried half way is still there next time.',
                'You may end a day early, but it counts as a whole one.',
            ],
        },
        {
            id: 'carrying',
            title: 'Carrying and growing',
            summary: 'Twice the hands, twice the speed, up to what there is room for.',
            notes: [
                'The two numbers over a load are how many are at it and how many it takes. More than that make it faster.',
                'A pellet gives most seeds at the Onion of its own colour. A beaten creature gives seeds too: it goes to the colour with the most Pikmin at it.',
                'A Pikmin left in the ground grows from leaf to bud to flower, and nectar makes it a flower at once. The further grown, the faster it runs.',
                'No more than 100 can be outside at a time; the rest wait in the Onions.',
                'A part goes the way the game finds for it. If a wall is in that way, they walk in circles: take the wall down first.',
            ],
        },
    ],
};

const COLOURS: ReferenceSection = {
    id: 'colours',
    title: 'The three colours',
    intro: 'What each can do that the others can’t.',
    entries: [
        { id: 'red', title: 'Red Pikmin', summary: 'Fire does nothing to them, and they hit hardest: the ones to fight with.' },
        { id: 'yellow', title: 'Yellow Pikmin', summary: 'Thrown, they fly higher than the others. Only they pick up bomb rocks.', notes: ['Whistle near a bomb rock and one takes it up. Throw it at a stone wall or a creature, and call the rest back.', 'One who carries a bomb rock sets it off when it is let go to work or caught: keep them apart from the group.'] },
        { id: 'blue', title: 'Blue Pikmin', summary: 'Water is nothing to them: the others drown.', notes: ['Blue ones near a drowning Pikmin throw it back to dry land.', 'A bridge that begins in the water, or a wall under it, is theirs to do.'] },
    ],
};

type AreaId = 'impact-site' | 'forest-of-hope' | 'forest-navel' | 'distant-spring' | 'final-trial';
/** The areas one lives in, each with a word on when or where in it, if there is one. */
type Lives = Readonly<Partial<Record<AreaId, string>>>;

type Page<Id extends string> = ReferenceEntry & { readonly id: Id; readonly summary: string };

/** One he meets sooner or later: told of from the first area it lives in on, with a line for each area once he has been there. */
const foe = <Id extends string>(id: Id, title: string, lives: Lives, summary: string): Page<Id> => {
    const areas = AREAS.flatMap(({ id: area, name }) => {
        const detail = Object.entries(lives).find(([lived]) => lived === area)?.[1];
        return detail === undefined ? [] : [{ label: name, detail, revealWhen: hasBeen(area) }];
    });
    return { id, title, summary, rows: areas, revealWhen: { any: areas.map(a => a.revealWhen) } };
};
/** One nobody expects: told of once he has met it, or found the ship part it held. */
const surprise = <Id extends string>(id: Id, title: string, where: string, summary: string, held?: string): Page<Id> => {
    const met: Condition = held === undefined ? hasMet(id) : { any: [hasMet(id), partSeen(held)] };
    return { id, title, summary, where, revealWhen: met };
};

const CREATURES = {
    id: 'creatures',
    title: 'Creatures',
    intro: 'How each is beaten. More appear as you get to where they live, or meet them.',
    entries: [
        foe('clamclamp', 'Pearly Clamclamp', { 'impact-site': 'In the pond.' }, 'It only bites who is inside. Throw a few at what it holds while it is open, and whistle them out before it shuts.'),
        foe('flint-beetle', 'Iridescent Flint Beetle', { 'impact-site': 'From day 2, out of the ground.', 'forest-of-hope': 'From day 3.', 'forest-navel': 'On every day.' }, 'Harmless, and it runs off after a while. Each hit makes it drop pellets or nectar: throw as fast as you can.'),
        surprise('goolix', 'Goolix', 'The Impact Site, on the odd days from day 9', 'A walking puddle. The two bright balls in it are what you hit, the big one above all. It drowns every Pikmin but the blue.'),
        surprise('mamuta', 'Mamuta', 'The Impact Site, on the even days from day 8', 'It minds its own until it is hit. It beats Pikmin into the ground, where they come up again as flowers: pluck them and go on.'),
        foe('dwarf-bulborb', 'Dwarf Bulborb', { 'forest-of-hope': 'Around the big ones, and behind the soft wall by the ship.' }, 'One Pikmin thrown right on its back ends it. A few of them near a big one: beat them first, quietly.'),
        foe('spotty-bulborb', 'Spotty Bulborb', { 'forest-of-hope': 'Asleep on the open ground.' }, 'It sleeps until you wake it. Come from behind and throw as many as you can on its back; when it shakes them off or turns, call everyone away from its mouth.'),
        foe('sheargrub', 'Sheargrubs', { 'forest-of-hope': 'By the stone walls.', 'forest-navel': 'Behind the thick stone wall.' }, 'They come out of the ground in packs. Only the ones with jaws bite. Swarm them with the C-Stick.'),
        foe('cannon-beetle', 'Armored Cannon Beetle', { 'forest-of-hope': 'Behind the wall under water.', 'distant-spring': 'In the great stump nearest the ship.' }, 'It draws in air, then spits a boulder straight ahead. Keep to its side and throw a Pikmin at the hole it breathes by: it chokes, lifts its shell, and its back is soft. Its boulders hurt others of its kind too.'),
        surprise('snagret', 'Burrowing Snagret', 'The Forest of Hope', 'A bird’s head on a snake, out of the ground by your feet. Throw at the head while it is stuck or pecks, and call everyone off before it goes down again.', 'uf06'),
        foe('wogpole', 'Wogpole', { 'forest-of-hope': 'In the water.', 'distant-spring': 'In the water, from day 16.' }, 'Harmless. It flops on dry land, or blue Pikmin catch it in the water.'),
        foe('honeywisp', 'Honeywisp', { 'forest-of-hope': 'In the air, from day 3.', 'forest-navel': 'In the air.' }, 'Throw a Pikmin at it and it drops its nectar. Harmless.'),
        foe('fiery-blowhog', 'Fiery Blowhog', { 'forest-navel': 'On the beach.' }, 'It breathes fire in front of it. Red Pikmin don’t mind: throw them on its back. Whistle at one that burns to put it out.'),
        foe('wollywog', 'Wollywogs', { 'forest-navel': 'In the lake.', 'distant-spring': 'Yellow ones, by the water.' }, 'They jump and come down on the group. Watch the shadow, and run. When it has landed, throw a few and get clear again.'),
        surprise('breadbug', 'Breadbug', 'The Forest Navel', 'It steals what your Pikmin carry. Have more pull the other way: dragged to the ship or an Onion, it is hurt. Throwing at its back does little.', 'un09'),
        foe('shearwig', 'Shearwig', { 'forest-navel': 'In the ground, by the walls.', 'distant-spring': 'In the ground, by the bridges and the stumps.' }, 'A sheargrub that takes wing when it is hurt. Swarm it, and wait for it to land.'),
        surprise('puffstool', 'Puffstool', 'The Forest Navel', 'Strike its foot until it falls, then throw everyone on. Up again, it lets out dust that turns Pikmin against you: be gone by then. Hit or whistle at one that is turned.', 'uf09'),
        surprise('long-legs', 'Beady Long Legs', 'The Forest Navel', 'Only the round body can be hurt, and it is high: throw yellow Pikmin. Stay near the middle, and move when a foot lifts. It shakes them off now and then.', 'uf03'),
        foe('spotty-bulbear', 'Spotty Bulbear', { 'distant-spring': 'Asleep on the open ground and the beach.' }, 'As a bulborb, but tougher and quicker. From behind, asleep, with many flowers; or a bomb rock at its mouth.'),
        foe('dwarf-bulbear', 'Dwarf Bulbear', { 'distant-spring': 'From day 16, around the big ones.' }, 'A few hits rather than one, and it cries out to the big ones. Take them one by one.'),
        foe('water-dumple', 'Water Dumple', { 'distant-spring': 'In the water.' }, 'Slow and nearly blind, with a big mouth. Blue Pikmin on its back, from behind.'),
        foe('snitchbug', 'Swooping Snitchbug', { 'forest-of-hope': 'From day 15.', 'distant-spring': 'From day 5, by the stumps.' }, 'It snatches Pikmin and plants them somewhere, as leaves. Nobody dies of it. Throw at it as it swoops low.'),
        foe('puffy-blowhog', 'Puffy Blowhog', { 'distant-spring': 'In the air.' }, 'It floats, and blows Pikmin away and their flowers off. Throw from its side: with enough of them on it, it comes down.'),
        surprise('smoky-progg', 'Smoky Progg', 'The Distant Spring, up to day 15', 'It comes out of the great egg to the south, once that is broken. It makes for the ship, and its smoke kills at a touch: throw at the head, with nobody behind it.'),
        foe('candypop', 'Candypop Bud', { 'forest-navel': 'Two of them.', 'distant-spring': 'Four of them, some on high rocks.', 'final-trial': 'Three, by the ship.' }, 'No enemy: a Pikmin thrown in comes out as a seed of the flower’s own colour. It takes a limited number, then wilts.'),
        surprise('emperor', 'Emperor Bulblax', 'The Final Trial', 'Buried but for its face. When the tongue comes out, let it lick up a bomb rock: it lies stunned, and that is when everyone strikes the face. When it jumps, be well away.', 'un11'),
    ],
} satisfies ReferenceSection;

export type CreatureId = (typeof CREATURES)['entries'][number]['id'];
export const CREATURE_PAGES = CREATURES.entries;
export function creatureTitle(id: CreatureId): string {
    const page = CREATURE_PAGES.find(e => e.id === id);
    guardNotNull(page, () => `pikmin: no page for ${id}`);
    return page.title;
}

export const reference: ReferenceSection[] = [HOW_TO_PLAY, COLOURS, CREATURES, BACKSTORY, STORY];

export const manual: NonNullable<Catalogue['manual']> = {
    sections: [
        { id: 'controls', title: 'Controls', kind: 'controls', ref: HOW_TO_PLAY.id },
        { id: 'colours', title: 'The three colours', kind: 'items', ref: COLOURS.id },
        { id: 'creatures', title: 'Creatures', kind: 'people', ref: CREATURES.id },
        { id: 'story', title: 'Story', kind: 'story', ref: BACKSTORY.id, soFar: STORY.id },
    ],
};
