import { actorLabelToSlug, guardNotNull, type ActorFacts, type ActorNotesFile, type ActorNotesReference, type AssetOutput } from '@mabelguide/sdk';
import { hasBeen, hasMet } from '../flags.js';
import { SURPRISES } from '../met.js';
import { AREAS } from '../stages.js';
import { BOSSES_ONLY, creaturePage, HOW_TO_BEAT } from './both-games.js';

/*
 * How each creature is beaten, in our own words: the list in Ref, and the cards on the Map. An
 * ordinary one is told of once he has been to an area it lives in; where it lives names an area only
 * if that is its only one, for he may not have been to the others. One nobody expects is told of
 * once he has met it (met.ts). The app reads both from a built file, in which nothing is the disc's.
 */

type AreaId = 'impact-site' | 'forest-of-hope' | 'forest-navel' | 'distant-spring' | 'final-trial';

interface CreatureWords {
    readonly id: string;
    readonly title: string;
    /** the game's own names, where the page tells of more than one */
    readonly names?: readonly string[];
    readonly areas: readonly AreaId[];
    readonly where: string;
    readonly how: string;
}

export const CREATURE_PAGES = [
    { id: 'clamclamp', title: 'Pearly Clamclamp', areas: ['impact-site'], where: 'The Impact Site: in the pond.', how: 'It only bites who is inside. Throw a few at what it holds while it is open, and whistle them out before it shuts.' },
    { id: 'flint-beetle', title: 'Iridescent Flint Beetle', areas: ['impact-site', 'forest-of-hope', 'forest-navel'], where: 'Out of the ground, in some places only from day 2 or 3.', how: 'Harmless, and it runs off after a while. Each hit makes it drop pellets or nectar: throw as fast as you can.' },
    { id: 'goolix', title: 'Goolix', areas: ['impact-site'], where: 'The Impact Site, on the odd days from day 9', how: 'A walking puddle. The two bright balls in it are what you hit, the big one above all. It drowns every Pikmin but the blue.' },
    { id: 'mamuta', title: 'Mamuta', areas: ['impact-site'], where: 'The Impact Site, on the even days from day 8', how: HOW_TO_BEAT.mamuta },
    { id: 'dwarf-bulborb', title: 'Dwarf Bulborb', areas: ['forest-of-hope'], where: 'The Forest of Hope: around the big ones, and behind the soft wall by the ship.', how: 'One Pikmin thrown right on its back ends it. A few of them near a big one: beat them first, quietly.' },
    { id: 'spotty-bulborb', title: 'Spotty Bulborb', areas: ['forest-of-hope'], where: 'The Forest of Hope: asleep on the open ground.', how: 'It sleeps until you wake it. Come from behind and throw as many as you can on its back; when it shakes them off or turns, call everyone away from its mouth.' },
    { id: 'sheargrub', title: 'Sheargrubs', names: ['Female Sheargrub', 'Male Sheargrub'], areas: ['forest-of-hope', 'forest-navel'], where: 'In the ground, near stone walls.', how: 'They come out of the ground in packs. Only the ones with jaws bite. Swarm them with the C-Stick.' },
    { id: 'cannon-beetle', title: 'Armored Cannon Beetle', areas: ['forest-of-hope', 'distant-spring'], where: 'Behind a wall, or inside a stump: somewhere shut in.', how: 'It draws in air, then spits a boulder straight ahead. Keep to its side and throw a Pikmin at the hole it breathes by: it chokes, lifts its shell, and its back is soft. Its boulders hurt others of its kind too.' },
    { id: 'snagret', title: 'Burrowing Snagret', areas: ['forest-of-hope'], where: 'The Forest of Hope', how: HOW_TO_BEAT.snagret },
    { id: 'wogpole', title: 'Wogpole', areas: ['forest-of-hope', 'distant-spring'], where: 'In the water, in one place only from day 16.', how: 'Harmless. It flops on dry land, or blue Pikmin catch it in the water.' },
    { id: 'honeywisp', title: 'Honeywisp', areas: ['forest-of-hope', 'forest-navel'], where: 'In the air, in one place only from day 3.', how: 'Throw a Pikmin at it and it drops its nectar. Harmless.' },
    { id: 'fiery-blowhog', title: 'Fiery Blowhog', areas: ['forest-navel'], where: 'The Forest Navel: on the beach.', how: 'It breathes fire in front of it. Red Pikmin don’t mind: throw them on its back. Whistle at one that burns to put it out.' },
    { id: 'wollywog', title: 'Wollywogs', names: ['Yellow Wollywog', 'Wollywog'], areas: ['forest-navel', 'distant-spring'], where: 'In the water and beside it.', how: 'They jump and come down on the group. Watch the shadow, and run. When it has landed, throw a few and get clear again.' },
    { id: 'breadbug', title: 'Breadbug', areas: ['forest-navel'], where: 'The Forest Navel', how: 'It steals what your Pikmin carry. Have more pull the other way: dragged to the ship or an Onion, it is hurt. Throwing at its back does little.' },
    { id: 'shearwig', title: 'Shearwig', areas: ['forest-navel', 'distant-spring'], where: 'In the ground, by walls, bridges and stumps.', how: 'A sheargrub that takes wing when it is hurt. Swarm it, and wait for it to land.' },
    { id: 'puffstool', title: 'Puffstool', areas: ['forest-navel'], where: 'The Forest Navel', how: 'Strike its foot until it falls, then throw everyone on. Up again, it lets out dust that turns Pikmin against you: be gone by then. Hit or whistle at one that is turned.' },
    { id: 'long-legs', title: 'Beady Long Legs', areas: ['forest-navel'], where: 'The Forest Navel', how: `${HOW_TO_BEAT.longLegs} It shakes them off now and then.` },
    { id: 'spotty-bulbear', title: 'Spotty Bulbear', areas: ['distant-spring'], where: 'The Distant Spring: asleep on the open ground and the beach.', how: 'As a bulborb, but tougher and quicker. From behind, asleep, with many flowers; or a bomb rock at its mouth.' },
    { id: 'dwarf-bulbear', title: 'Dwarf Bulbear', areas: ['distant-spring'], where: 'The Distant Spring: from day 16, around the big ones.', how: 'A few hits rather than one, and it cries out to the big ones. Take them one by one.' },
    { id: 'water-dumple', title: 'Water Dumple', areas: ['distant-spring'], where: 'The Distant Spring: in the water.', how: 'Slow and nearly blind, with a big mouth. Blue Pikmin on its back, from behind.' },
    { id: 'snitchbug', title: 'Swooping Snitchbug', areas: ['forest-of-hope', 'distant-spring'], where: 'In the air, in one place from day 5, in another from day 15.', how: 'It snatches Pikmin and plants them somewhere, as leaves. Nobody dies of it. Throw at it as it swoops low.' },
    { id: 'puffy-blowhog', title: 'Puffy Blowhog', areas: ['distant-spring'], where: 'The Distant Spring: in the air.', how: 'It floats, and blows Pikmin away and their flowers off. Throw from its side: with enough of them on it, it comes down.' },
    { id: 'smoky-progg', title: 'Smoky Progg', areas: ['distant-spring'], where: 'The Distant Spring, up to day 15', how: 'It comes out of the great egg to the south, once that is broken. It makes for the ship, and its smoke kills at a touch: throw at the head, with nobody behind it.' },
    { id: 'candypop', title: 'Candypop Bud', areas: ['forest-navel', 'distant-spring', 'final-trial'], where: 'On the ground, and some on high rocks.', how: 'No enemy: a Pikmin thrown in comes out as a seed of the flower’s own colour. It takes a limited number, then wilts.' },
    { id: 'emperor', title: 'Emperor Bulblax', areas: ['final-trial'], where: 'The Final Trial', how: `${HOW_TO_BEAT.emperor} When it jumps, be well away.` },
] as const satisfies readonly CreatureWords[];

export type CreatureId = (typeof CREATURE_PAGES)[number]['id'];
export function creatureTitle(id: CreatureId): string {
    const page = CREATURE_PAGES.find(e => e.id === id);
    guardNotNull(page, () => `pikmin: no page for ${id}`);
    return page.title;
}

/* Goolix is clear as water, with what is in it all there is to see: a picture of its skin shows a blue dome */
const NO_PICTURE: CreatureId = 'goolix';
const namesOf = (page: CreatureWords): readonly string[] => page.names ?? [page.title];
/** Each creature that has a picture, by the game's own name of it. */
export const PICTURED: readonly string[] = CREATURE_PAGES.filter(p => p.id !== NO_PICTURE).flatMap(namesOf);

/**
 * Whether a creature's picture also stands on the Map, in place of the plain mark. The Map takes the
 * picture that has the creature's own id, so this one word is the switch: the cards and Ref have it either way.
 */
const ON_THE_MAP: boolean = false;
export const pictureId = (name: string): string => (ON_THE_MAP ? actorLabelToSlug(name) : `card_${actorLabelToSlug(name)}`);
const pictureOf = (name: string): string | undefined => (PICTURED.includes(name) ? pictureId(name) : undefined);

export const CREATURE_NOTES = 'creatures';
export const CREATURES: ActorNotesReference = {
    id: CREATURE_NOTES,
    title: 'Creatures',
    intro: 'How each is beaten. More get their names as you get to where they live, or meet them.',
    filters: [{ id: 'area', label: 'Area', startsOnHere: true, choices: AREAS.map(a => ({ id: a.id, label: a.name, locationIds: [a.id], revealWhen: hasBeen(a.id) })) }, BOSSES_ONLY],
};

export const creatureFacts = (): Record<string, ActorFacts> =>
    Object.fromEntries([
        /* on the Map each has its own name over its page's words. With no name here it is no page of Ref's */
        ...CREATURE_PAGES.flatMap((p: CreatureWords) => (p.names ?? []).map((name): [string, ActorFacts] => [actorLabelToSlug(name), { tip: p.how, picture: pictureId(name) }])),
        ...CREATURE_PAGES.map((p: CreatureWords) => {
            const isBoss = SURPRISES.some(s => s.id === p.id);
            return creaturePage({ title: p.title, picture: pictureOf(namesOf(p)[0] ?? p.title), how: p.how, areas: p.areas, where: p.where, seenWhen: isBoss ? hasMet(p.id) : { any: p.areas.map(hasBeen) }, isBoss });
        }),
    ]);

export const buildCreatureNotes = (): AssetOutput => ({ kind: 'notes', id: CREATURE_NOTES, json: JSON.stringify({ actors: creatureFacts() } satisfies ActorNotesFile) });
