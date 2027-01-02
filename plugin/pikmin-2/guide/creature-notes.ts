import { actorLabelToSlug, extent, type ActorFacts, type ActorNotesFile, type ActorNotesReference, type AssetOutput, type Condition } from '@mabelguide/sdk';
import { BOSSES_ONLY, creaturePage, HOW_TO_BEAT } from '../../pikmin/guide/both-games.js';
import { FOE_NAMES, SURPRISES, type Surprise } from '../creatures.js';
import { caveFlag, hasBeen, seenFlag } from '../flags.js';
import { AREAS } from '../stages.js';
import { BIG_WAITS, isBig } from './big-waits.js';

/*
 * How each creature is beaten, in our own words. An ordinary one is told of once he has been
 * somewhere it lives: an area by its folder, a cave by the game's four letters for it, both
 * compared with the disc (tools/disc.test.ts). A surprise waits until he has met it.
 */

export interface Foe {
    readonly id: string;
    readonly title: string;
    /** the game's own numbers of its kind */
    readonly kinds: readonly number[];
    /** where it lives, folders and codes apart by spaces */
    readonly lives: string;
    readonly how: string;
}

const foe = (id: string, title: string, kinds: readonly number[], lives: string, how: string): Foe => ({ id, title, kinds, lives, how });

export const FOES: readonly Foe[] = [
    foe('dwarf-bulborb', 'Dwarf Bulborbs', [1, 44, 45], 'tutorial forest last t_01 t_02 t_03 f_03 f_04 y_03 y_04 l_01 l_02 l_03', 'Red, orange or white as snow: one Pikmin thrown right on its back ends it.'),
    foe('bulborb', 'Full-grown Bulborbs', [2, 42, 43], 'tutorial forest last t_02 t_03 f_01 f_03 f_04 y_03 l_02 l_03', 'They sleep until you come near. Throw as many as you can on the back, and call them off when it shakes. The orange one wakes at the least sound; the hairy one loses its coat first.'),
    foe('fiery-bulblax', 'Fiery Bulblax', [33], 'tutorial yakushima y_04 l_01 l_02 l_03', 'It is on fire: only red Pikmin can touch it. Where there is water, lead it in, and it goes out for a while.'),
    foe('bulbear', 'Spotty and Dwarf Bulbears', [35, 76], 'yakushima t_03 y_02 l_02 l_03', 'It walks about, the small ones behind it, and it gets up again after a while if it isn’t carried off. Take the small ones first, then its back.'),
    foe('bulborb-larva', 'Bulborb Larva', [31], 't_03', 'Quick, weak and many: one touch ends one. Throw single Pikmin, or punch.'),
    foe('bulbmin', 'The Bulbmin family', [67], 't_03 y_04 l_02', 'A big one leads small ones. Beat it, then whistle: the small ones join you for as long as you are down there, and nothing harms them, neither fire, water, gas nor electricity.'),
    foe('sheargrub', 'Sheargrubs and Shearwigs', [12, 13, 14], 'forest yakushima last f_01 f_02 f_03 f_04 y_01 y_02 l_02', 'They come up in packs, and only the ones with jaws bite. Swarm them with the C-Stick. Shearwigs take wing when hurt.'),
    foe('burrow-nit', 'Cloaking Burrow-nit', [15], 'tutorial forest last f_04 y_02 l_01 l_02 l_03', 'It hides in the ground and spears who is in front of it. Its face is hard: throw at the back.'),
    foe('chrysanthemum', 'Creeping Chrysanthemum', [84], 'forest last f_04 l_01 l_02', 'It looks like a flower until you are close. Keep back, let it rise, and throw from behind.'),
    foe('flint-beetle', 'Flint and Glint Beetles, Doodlebug', [9, 10, 11], 'forest t_03 f_03 y_01 y_03 y_04 l_01 l_02 l_03', 'They run about and drop something at each hit: nectar, pellets, sprays, or a treasure. What the doodlebug lets out is poison gas.'),
    foe('honeywisp', 'Honeywisp', [16], 'tutorial forest yakushima f_02 f_03 l_02', 'One Pikmin thrown at it, and it drops its egg. Harmless.'),
    foe('wollywog', 'Wollywogs', [17, 18], 'forest yakushima last f_03 y_01 y_03 y_04 l_01 l_02 l_03', 'They jump and land on the group. Watch the shadow and run; when it is down, throw a few and get clear again.'),
    foe('wogpole', 'Wogpole', [27], 'forest yakushima y_03 l_02', 'Harmless. It flops on dry land, or blue Pikmin catch it in the water.'),
    foe('water-dumple', 'Water Dumple', [26], 'tutorial yakushima t_03 y_01 y_03 l_01 l_02 l_03', 'Slow and half blind, with a big mouth. Blue Pikmin on its back.'),
    foe('crawmad', 'Hermit Crawmad', [63], 'yakushima last y_01 y_03 l_02 l_03', 'It darts out of its hole, takes some and drags them in. Stand to one side, and throw when it is out.'),
    foe('blowhog', 'Fiery and Watery Blowhogs', [24, 25], 'tutorial yakushima last f_02 f_04 y_03 y_04 l_01 l_02 l_03', 'One breathes fire, the other water, always straight ahead. Red Pikmin for the first, blue for the second, on its back.'),
    foe('floating-blowhog', 'Puffy and Withering Blowhogs', [29, 55], 'tutorial yakushima last f_03 y_02 y_03 y_04 l_01 l_02 l_03', 'They float, and blow Pikmin away. The withering one takes their flowers and leaves too. Throw from the side: enough on it bring it down.'),
    foe('snitchbug', 'Swooping and Bumbling Snitchbugs', [23, 32], 'yakushima last t_02 t_03 f_04 y_01 y_03 l_01 l_02 l_03', 'The first carries off Pikmin and plants them; the second carries off you. Throw as it comes low.'),
    foe('dirigibug', 'Careening Dirigibug', [58], 't_02 y_04 l_01 l_02 l_03', 'It drops bomb rocks. Throw at its balloons while it has none in hand, then stand clear.'),
    foe('cannon-larva', 'Cannon Beetle Larvae', [75, 95, 96], 'tutorial last t_02 t_03 f_04 y_02 l_02 l_03', 'They spit boulders straight ahead; those of the decorated one follow you. Some sit in the ground and only turn. Get behind them. Their boulders hurt others too.'),
    foe('anode-beetle', 'Anode Beetle', [28], 't_02 t_03 f_03 y_01 y_02 y_04 l_01 l_02 l_03', 'Two of them make a current between them that kills all but yellow Pikmin. One thrown on top turns it over: then everyone can strike.'),
    foe('dweevil', 'Dweevils', [59, 60, 61, 62, 93], 't_02 t_03 f_03 y_01 y_03 y_04 l_02 l_03', 'They steal what lies about, and let out fire, water, gas or current, each by its colour. The one with a bomb rock goes off: hit it from afar. Fight each with the Pikmin its weapon does nothing to.'),
    foe('jellyfloat', 'Jellyfloats', [57, 72], 'y_03 l_02 l_03', 'They draw up whoever is under them; the big one takes you too. Throw from the side: enough on one bring it down, and out they come.'),
    foe('groink', 'Gatling Groink', [78, 97], 'last t_02 l_01 l_03', 'Its shots land where you stand, so keep moving. Its front is armoured: strike from behind. It gets up again after a while if it isn’t carried off.'),
    foe('antenna-beetle', 'Antenna Beetle', [41], 'f_04 l_02 l_03', 'It whistles your Pikmin away from you. Whistle them back, and throw at it when it lands.'),
    foe('breadbug', 'Breadbugs', [38], 'y_02 l_03', 'It drags off what your Pikmin carry. Have more pull the other way: dragged to the pod, it is beaten. One thrown on its back also hurts it.'),
    foe('whiskerpillar', 'Ravenous Whiskerpillar', [65], 'forest yakushima last', 'It eats the berries your sprays are made of. One hit ends it.'),
    foe('skitter-leaf', 'Skitter Leaf', [79], 'yakushima y_01 l_02', 'It looks like a leaf until it runs. One hit ends it.'),
    foe('mitite', 'Mitites', [68], 'f_01 f_03 l_02', 'They come out of some eggs, and frighten Pikmin into running about. Whistle them back. Beaten, they leave nectar.'),
    foe('candypop', 'Candypop Buds', [3, 4, 5, 6, 7, 8], 't_01 t_02 t_03 f_01 f_02 f_03 f_04 y_01 y_02 y_03 y_04 l_01 l_02', 'No enemy: a Pikmin thrown in comes out as a seed of the flower’s own colour. Each takes only so many, then wilts.'),
];

export interface SurpriseNotes {
    readonly title: string;
    readonly how: string;
}

export const SURPRISE_NOTES: Readonly<Record<Surprise, SurpriseNotes>> = {
    empress: { title: 'Empress Bulblax', how: 'She lies still and rolls when she is hurt, and what falls from above then hits too. Throw at the face, call everyone off as she shakes, and stand in a hollow at the wall while she rolls. Larvae come from the back in some caves: see to them first.' },
    'burrowing-snagret': { title: 'Burrowing Snagret', how: HOW_TO_BEAT.snagret },
    'giant-breadbug': { title: 'Giant Breadbug', how: 'It drags off all that is carried. Have more pull the other way: dragged to the pod, it is badly hurt. Heavy ones thrown on its back stun it.' },
    emperor: { title: 'Emperor Bulblax', how: HOW_TO_BEAT.emperor },
    mamuta: { title: 'Mamuta', how: HOW_TO_BEAT.mamuta },
    'beady-long-legs': { title: 'Beady Long Legs', how: HOW_TO_BEAT.longLegs },
    'man-at-legs': { title: 'Man-at-Legs', how: 'It walks, then stops and shoots at where its red light points. Stand behind something while it fires; once it stops, throw at the body.' },
    'raging-long-legs': { title: 'Raging Long Legs', how: 'As the beady one, but far heavier and slower. Throw at the body from between the feet, and get everyone out as it starts to stamp.' },
    'pileated-snagret': { title: 'Pileated Snagret', how: 'As the burrowing one, but it also comes right out and hops after you on one foot. Keep away while it hops, and strike the head when it pecks.' },
    'ranging-bloyster': { title: 'Ranging Bloyster', how: 'It follows the captain who has the pad. Leave the group behind it with the other one, let it follow you, then change over and throw at the soft part on its back.' },
    'titan-dweevil': { title: 'Titan Dweevil', how: 'It holds four weapons: fire, water, gas and current. Go for one at a time with the Pikmin it does nothing to, until it drops it. With nothing left in its hands, everyone strikes the body.' },
    'segmented-crawbster': { title: 'Segmented Crawbster', how: 'It rolls at you, and boulders fall as it hits the wall. Then it lies on its back for a moment: strike the soft belly.' },
    waterwraith: { title: 'Waterwraith', how: 'Its rollers flatten all it meets, and most Pikmin go right through it. Keep out of its way until you have the heaviest ones: thrown on it, they make it solid, and then everyone can strike.' },
    'toady-bloyster': { title: 'Toady Bloyster', how: 'Its back holds the soft part. Stay behind it, with blue Pikmin while there is water, and throw at what sticks up there.' },
};

/** What each kind is called, by the game's own number of it. */
export const CREATURE_LABELS: ReadonlyMap<number, string> = new Map<number, string>([...FOE_NAMES, ...SURPRISES.map(({ id, kind }) => [kind, SURPRISE_NOTES[id].title] as const)]);

const namesOf = (kinds: readonly number[]): string[] => kinds.flatMap(kind => CREATURE_LABELS.get(kind) ?? []);

/** A beaten one's body: who carries it, and what it gives at an Onion or the pod. */
export interface Body {
    readonly least: number;
    readonly seeds: number;
    readonly pokos: number;
}
/** What the player's disc says in numbers, by the kind; the committed notes have none of it. */
export interface CreatureData {
    /** two where one cave has it weaker or stronger */
    readonly health: ReadonlyMap<number, readonly number[]>;
    readonly bodies: ReadonlyMap<number, Body>;
}
const NO_DATA: CreatureData = { health: new Map(), bodies: new Map() };

/* one that has several kinds on its page says from where to where: which has which would name one he may not have met */
const range = (all: readonly number[]): string => {
    const { min: least, max: most } = extent(all, 'a creature’s numbers');
    return least === most ? `${least}` : `${least} to ${most}`;
};
/* what a body gives, in a line; none where nothing is left to carry */
function bodyLine(left: readonly Body[]): string | undefined {
    if (left.length === 0) return undefined;
    const [by, seeds, pokos] = [range(left.map(b => b.least)), range(left.map(b => b.seeds)), range(left.map(b => b.pokos))];
    return `Its body: ${by === '1' ? 'one Pikmin carries' : `${by} Pikmin carry`} it, for ${seeds === '1' ? 'one new one' : `${seeds} new ones`} or ${pokos === '1' ? 'one Poko' : `${pokos} Pokos`}`;
}
function numbersOf(kinds: readonly number[], { health, bodies }: CreatureData): Pick<ActorFacts, 'hp' | 'stats' | 'drops'> {
    const all = [...new Set(kinds.flatMap(k => health.get(k) ?? []))];
    const [only] = all;
    const body = bodyLine(kinds.flatMap(k => bodies.get(k) ?? []));
    return {
        ...(all.length === 1 && only !== undefined ? { hp: only } : all.length > 1 ? { stats: [{ label: 'Health', value: range(all) }] } : {}),
        ...(body ? { drops: [{ item: body }] } : {}),
    };
}

/* a flower is no enemy, and has no card */
const PLACES = AREAS.flatMap(({ id, folder, caves }) => [{ code: folder, area: id, been: hasBeen(id) }, ...caves.map(c => ({ code: c.code, area: id, been: { flag: caveFlag(c.id) } }))]);

/** The list in Ref, and the file of cards a tapped creature opens, made with the maps. */
export const CREATURE_NOTES = 'creatures';
export const CREATURES: ActorNotesReference = {
    id: CREATURE_NOTES,
    title: 'Creatures',
    intro: 'How each is beaten. More get their names as you reach where they live, or meet them.',
    filters: [
        { id: 'area', label: 'Area', startsOnHere: true, choices: AREAS.map(a => ({ id: a.id, label: a.name, locationIds: [a.id, ...a.caves.map(c => c.id)], revealWhen: hasBeen(a.id) })) },
        BOSSES_ONLY,
    ],
};

/* the areas it lives in, or down whose caves it does */
const areasOf = (codes: readonly string[]): string[] => [...new Set(PLACES.filter(p => codes.includes(p.code)).map(p => p.area))];
/* in numbers: a name would tell of an area or a cave he hasn't been to */
const many = (n: number, one: string): string => (n === 1 ? `one ${one}` : `${n} ${one}s`);
function whereText(codes: readonly string[]): string {
    const above = AREAS.filter(a => codes.includes(a.folder)).length;
    const down = codes.length - above;
    const parts = [...(above === 0 ? [] : [`above ground in ${many(above, 'area')}`]), ...(down === 0 ? [] : [`down ${many(down, 'cave')}`])];
    return `Lives ${parts.join(', and ')}.`;
}
const page = (title: string, own: string | undefined, how: string, codes: readonly string[], seenWhen: Condition, isBoss: boolean) => creaturePage({ title, picture: own === undefined ? undefined : actorLabelToSlug(own), how, areas: areasOf(codes), where: whereText(codes), seenWhen, isBoss });

const withNumbers = ([slug, facts]: readonly [string, ActorFacts], kinds: readonly number[], data: CreatureData): [string, ActorFacts] => [slug, { ...facts, ...numbersOf(kinds, data) }];

/* Mamuta is no boss of the game's, so it has no row in Missions to say where it waits */
const MAMUTA_LIVES = ['t_03', 'l_01', 'l_02'];
const surpriseLives = (id: Surprise): readonly string[] => (isBig(id) ? Object.keys(BIG_WAITS[id]) : MAMUTA_LIVES);

/** With the player's disc, each has its health and what its body gives as well. */
export const creatureFacts = (data: CreatureData = NO_DATA): Record<string, ActorFacts> =>
    Object.fromEntries([
        /* on the Map each kind has its own picture over its page's words. With no name it is no page of Ref's */
        ...FOES.flatMap(({ kinds, how }) => kinds.flatMap((kind): [string, ActorFacts][] => namesOf([kind]).map(name => [actorLabelToSlug(name), { tip: how, picture: actorLabelToSlug(name), ...numbersOf([kind], data) }]))),
        ...FOES.map(({ title, kinds, lives, how }) => {
            const codes = lives.split(' ');
            return withNumbers(page(title, namesOf(kinds)[0], how, codes, { any: PLACES.filter(p => codes.includes(p.code)).map(p => p.been) }, false), kinds, data);
        }),
        ...SURPRISES.map(({ id, kind }) => withNumbers(page(SURPRISE_NOTES[id].title, SURPRISE_NOTES[id].title, SURPRISE_NOTES[id].how, surpriseLives(id), { flag: seenFlag(id) }, isBig(id)), [kind], data)),
    ]);
export const buildCreatureNotes = (data: CreatureData): AssetOutput => ({ kind: 'notes', id: CREATURE_NOTES, json: JSON.stringify({ actors: creatureFacts(data) } satisfies ActorNotesFile) });
