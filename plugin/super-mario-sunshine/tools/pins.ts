/*! Derived from doldecomp/sms (CC0-1.0): what each kind of thing's data says it holds (TShine::loadBeforeInit, THideObjBase::load, TSmallEnemy::load, TBaseNPC::setIndividualDifference_, TNozzleBox::load, TShellCup::loadAfter, TBeeHive::loadCoin) and what an event number stands for (TMapObjBaseManager::newAndRegisterObjByEventID) */
import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { nozzleMet, RACED, sinceYoshi } from '../guide/conditions.js';
import { blueCoinFlag, BLUE_COINS_AN_AREA, EPISODE_COUNTER, flagSet, NOZZLE, nozzleFlag, SHINES, YOSHI, YOSHI_ELSEWHERE } from '../flags.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { shineWords } from '../shines.js';
import { AREA, episodesOf, placeOfWay, type Place } from '../stages.js';
import { episodeWords } from '../words.js';
import type { PlacedThing } from './scenery.js';
import { leadOf, wayPin } from './ways.js';

/*
 * A place's pins, from what each of its episodes puts there. A thing that stands in one spot in
 * several episodes is one pin; while the player is in an episode without it, the pin is away.
 */

type Pin = Pick<MapLandmark, 'label' | 'category'> & Partial<MapLandmark>;
interface Found {
    /** what makes it the same thing in another episode, with where it is */
    readonly key: string;
    readonly at: readonly [number, number, number];
    readonly pin: Pin;
    /** a blue coin's number and how it is had */
    readonly blue?: { readonly no: number; readonly held: Held };
}

/* two spots this near are one, in two episodes that place it by hand a little apart */
const SAME_SPOT = 300;
const RED_COIN = 200;

/** What holds a coin: a few words for a list, and how it is had. */
export const HELD = {
    open: { name: 'In the open', how: '' },
    painted: { name: 'Painted mark', how: 'Painted on a wall or the ground: spray it.' },
    pair: { name: 'Pair of painted marks', how: 'One of a pair of painted marks: spray this one and the coin comes out at the other.' },
    spray: { name: 'Hidden, to spray', how: 'Hidden: spray here.' },
    pound: { name: 'Hidden, to ground pound', how: 'Hidden: ground pound here.' },
    fruit: { name: 'Hidden, for a fruit', how: 'Hidden: throw a fruit here.' },
    crate: { name: 'Crate', how: 'In a crate.' },
    person: { name: 'Someone dirty', how: 'From someone here: clean them with water.' },
    butterflies: { name: 'Butterflies', how: 'Flies with butterflies: Yoshi can eat them.' },
    fish: { name: 'Shoal of fish', how: 'Swims with a shoal of fish.' },
    hive: { name: 'Beehive', how: 'In a beehive: knock it down.' },
    bee: { name: 'Beehive, the last bee', how: 'The last bee of this hive has it.' },
    shell: { name: 'Shell', how: 'In a shell: wait for it to open.' },
    bird: { name: 'Bird', how: 'A bird has it: spray the bird.' },
    enemy: { name: 'Enemy', how: 'An enemy here drops it.' },
} as const;
export type Held = keyof typeof HELD;

/* how a blue coin is had, by the kind of thing that holds it */
const HOLDS_BLUE: ReadonlyArray<readonly [RegExp, Held]> = [
    [/^WaterHitPictureHideObj$/, 'painted'],
    [/^HideObjPictureTwin$/, 'pair'],
    [/^(WaterHitHideObj|SuperHipDropBlock|MiniWindmill)$/, 'spray'],
    [/^HipDropHideObj$/, 'pound'],
    [/^FruitHitHideObj$/, 'fruit'],
    [/^WoodBox$/, 'crate'],
];

/* a person's data: thirteen numbers, the seventh from the end what they give */
const NPC_NUMBERS_BEFORE = 11;

/** The event number of what a thing holds, and how it is had; undefined for a thing that holds none. */
function heldBy({ node: { type }, at: { rest } }: PlacedThing): { event: number; held: Held } | undefined {
    if (type === 'CoinBlue') return { event: rest.s32(), held: 'open' };
    const hidden = HOLDS_BLUE.find(([kind]) => kind.test(type));
    if (hidden) return { event: rest.s32(), held: hidden[1] };
    if (/^NPC/.test(type)) {
        if (rest.findText() === undefined || rest.left < (NPC_NUMBERS_BEFORE + 1) * 4) return undefined;
        for (let i = 0; i < NPC_NUMBERS_BEFORE; i++) rest.s32();
        return { event: rest.s32(), held: 'person' };
    }
    /* one kind of butterfly has what its number says; the others give a gold coin and a 1-Up, whatever number they carry */
    if (type === 'Butterfly' || type === 'ButterflyC') return undefined;
    if (type === 'ButterflyB' || /^Fishoid/.test(type)) {
        rest.text();
        rest.s32();
        return { event: rest.s32(), held: type === 'ButterflyB' ? 'butterflies' : 'fish' };
    }
    if (type === 'BeeHive') {
        rest.text();
        rest.s32();
        const [nest, lastBee] = [rest.s32(), rest.s32()];
        return nest >= 0 && nest < BLUE_COINS_AN_AREA ? { event: nest, held: 'hive' } : { event: lastBee, held: 'bee' };
    }
    /* a cup of shells with one in it, always the same one */
    if (type === 'ShellCup') return { event: 2, held: 'shell' };
    /* gulls: the number is how many */
    if (type === 'AnimalMew' || rest.findText() === undefined || rest.left !== 4) return undefined;
    return { event: rest.s32(), held: type === 'AnimalBird' ? 'bird' : 'enemy' };
}

/* the people with a name or a trade, by what the scene calls their kind; the rest are one of many */
const PEOPLE: Readonly<Record<string, { label: string; context?: string }>> = {
    NPCPeach: { label: 'Peach' },
    NPCKinojii: { label: 'Toadsworth' },
    NPCRaccoonDog: { label: 'Raccoon' },
};
const TRADER = 'Gives a Shine Sprite for ten blue coins.';

/* what shuts the way until he has what opens it: named once he has met that */
const LOCKS: Readonly<Record<string, Pin>> = {
    TurboNozzleDoor: { label: 'Double doors', category: PIN_CATEGORIES.ways, context: 'Shut: a dash with the Turbo Nozzle flies them open.', revealWhen: nozzleMet('turbo') },
    OrangeSeal: { label: 'Orange slime', category: PIN_CATEGORIES.ways, context: 'It shuts the way: only Yoshi’s juice washes it off.', revealWhen: sinceYoshi },
    CoverFruit: { label: 'Great fruit in a pipe', category: PIN_CATEGORIES.ways, context: 'It shuts the pipe: only Yoshi can eat it away.', revealWhen: sinceYoshi },
};
/* the inside of the airstrip's hut is kept far over it, with the same doors */
const INSIDE_THE_HUT = 9000;

/* who races Mario, by his own name in a scene; Shadow Mario is of the same class */
const RACER = '\x83\x82\x83\x93\x83e\x83}\x83\x93';

const OWN_KINDS = /^(TurboNozzleDoor|OrangeSeal|CoverFruit|EMario|NPCPeach|NPCKinojii|NPCRaccoonDog|Shine|CoinRed|NozzleBox|EggYoshi|MapObjChangeStage|MapObjChangeStageHipDrop|JellyGate|Map|Coin$)/;

const NOZZLES: Readonly<Record<string, { label: string; needs?: number }>> = {
    normal_nozzle_item: { label: 'Hover Nozzle' },
    rocket_nozzle_item: { label: 'Rocket Nozzle', needs: NOZZLE.rocket },
    back_nozzle_item: { label: 'Turbo Nozzle', needs: NOZZLE.turbo },
};

/* the painted gates in the plaza, by their own names */
const GATES: Readonly<Record<string, number>> = { Gate: 2, GateToRicco: 3, GateToMamma: 4 };

function ownPin(thing: PlacedThing, place: Place): { key: string; pin: Pin } | undefined {
    const { node, at: { rest } } = thing;
    switch (node.type) {
        case 'Shine': {
            rest.text();
            const no = rest.s32();
            if (no < 0 || no >= SHINES) return undefined;
            return { key: `shine_${no}`, pin: { label: 'Shine Sprite', category: PIN_CATEGORIES.shines, tint: 'yellow', collectedBy: flagSet(no), context: shineWords(no) } };
        }
        case 'NPCPeach':
        case 'NPCKinojii':
        case 'NPCRaccoonDog': {
            const person = PEOPLE[node.type];
            return person && { key: `person_${person.label}`, pin: { ...person, kind: 'npc', category: PIN_CATEGORIES.people, ...(node.type === 'NPCRaccoonDog' && place.area === AREA.plaza ? { context: TRADER } : {}) } };
        }
        case 'EMario':
            return node.name === RACER ? { key: 'person_racer', pin: { label: 'Il Piantissimo', kind: 'npc', category: PIN_CATEGORIES.people, context: 'Talk to him to race him to the flag.', revealWhen: RACED } } : undefined;
        case 'TurboNozzleDoor':
        case 'OrangeSeal':
        case 'CoverFruit': {
            const lock = LOCKS[node.type];
            return lock && thing.at.at[1] < INSIDE_THE_HUT ? { key: `lock_${node.type}`, pin: lock } : undefined;
        }
        case 'CoinRed':
            return { key: 'red', pin: { label: 'Red Coin', category: PIN_CATEGORIES.red, tint: 'red' } };
        case 'NozzleBox': {
            const box = NOZZLES[rest.text()];
            if (!box) return undefined;
            const needs: Condition | undefined = box.needs === undefined ? undefined : flagSet(nozzleFlag(place.area, box.needs));
            return { key: `nozzle_${box.label}`, pin: { label: box.label, category: PIN_CATEGORIES.nozzles, ...(needs ? { collectedBy: needs } : {}) } };
        }
        case 'EggYoshi':
            return { key: 'egg', pin: { label: 'Yoshi Egg', category: PIN_CATEGORIES.eggs, revealWhen: flagSet(place.area === AREA.plaza ? YOSHI : YOSHI_ELSEWHERE) } };
        case 'MapObjChangeStage':
        case 'MapObjChangeStageHipDrop': {
            const pin = wayPin(placeOfWay(rest.u32()), place);
            return pin && { key: `way_${pin.opensPlace}`, pin };
        }
        case 'JellyGate': {
            const gate = GATES[node.name];
            const pin = gate === undefined ? undefined : wayPin(placeOfWay(gate), place);
            return pin && { key: `way_${pin.opensPlace}`, pin };
        }
        default:
            return undefined;
    }
}

function foundIn(things: readonly PlacedThing[], place: Place, scene: number): Found[] {
    return things.flatMap(placedThing => {
        /* read apart: several episodes share one scene */
        const thing = { ...placedThing, at: { ...placedThing.at, rest: placedThing.at.rest.copy() } };
        const { at } = thing.at;
        /* what a scene brings out later is kept at the middle of the world until then */
        if (at.every(n => n === 0)) return [];
        const lead = leadOf(thing, place, scene);
        if (lead) return [{ key: `way_${lead.opensPlace}`, at, pin: lead }];
        if (OWN_KINDS.test(thing.node.type)) {
            const own = ownPin(thing, place);
            return own ? [{ ...own, at }] : [];
        }
        const held = heldBy(thing);
        const how = held ? HELD[held.held].how : '';
        if (held?.event === RED_COIN) return [{ key: 'red', at, pin: { label: 'Red Coin', category: PIN_CATEGORIES.red, tint: 'red', ...(how ? { context: how } : {}) } }];
        if (!held || held.event < 0 || held.event >= BLUE_COINS_AN_AREA) return [];
        const pin: Pin = { label: 'Blue Coin', category: PIN_CATEGORIES.blue, tint: 'blue', collectedBy: flagSet(blueCoinFlag(place.area, held.event)), ...(how ? { context: how } : {}) };
        /* the area is in it, as a list of coins names one wherever the player is */
        return [{ key: `blue_${place.area}_${held.event}`, at, pin, blue: { no: held.event, held: held.held } }];
    });
}

const near = (a: Found['at'], b: Found['at']): boolean => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= SAME_SPOT;

/** In one of a stage's episodes, by the number memory has. */
export const inEpisode = (episodes: readonly number[]): Condition => ({ any: episodes.map(e => ({ counter: EPISODE_COUNTER, gte: e, lte: e })) });

/** Away while the player is in this place in an episode that hasn't got it. */
function awayUnless(place: Place, episodes: readonly number[]): Condition {
    return { all: [{ at: place.id }, { not: inEpisode(episodes) }] };
}

/** The course's own episodes a thing is there in, of the scenes that have it. */
export const playedIn = (place: Place, scenes: readonly number[]): number[] => [...new Set(scenes.flatMap(s => episodesOf(place, s) ?? []))].sort((a, b) => a - b);
function playedWords(place: Place, scenes: readonly number[]): string | undefined {
    const played = playedIn(place, scenes);
    return played.length ? `${episodeWords(played)}.` : undefined;
}

interface Spot {
    readonly id: string;
    readonly found: Found;
    /** the scenes that have it */
    readonly episodes: number[];
}

/** Every spot of a place that has something: `episodes` gives what each of its episodes puts there. */
export function placeSpots(place: Place, episodes: ReadonlyMap<number, readonly PlacedThing[]>): Spot[] {
    const spots: { found: Found; episodes: number[] }[] = [];
    for (const [episode, things] of episodes) {
        for (const found of foundIn(things, place, episode)) {
            const known = spots.find(s => s.found.key === found.key && near(s.found.at, found.at));
            if (!known) spots.push({ found, episodes: [episode] });
            else if (!known.episodes.includes(episode)) known.episodes.push(episode);
        }
    }
    const ids = new Map<string, number>();
    return spots.map(({ found, episodes: on }) => {
        const no = ids.get(found.key) ?? 0;
        ids.set(found.key, no + 1);
        return { id: `${found.key.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${no}`, found, episodes: on };
    });
}

/** Every pin of a place. */
export function placePins(place: Place, episodes: ReadonlyMap<number, readonly PlacedThing[]>): MapLandmark[] {
    return placeSpots(place, episodes).map(({ id, found: { at, pin }, episodes: on }) => {
        const some = on.length < episodes.size;
        const context = [pin.context, some && pin.category !== PIN_CATEGORIES.shines ? playedWords(place, on) : undefined].filter(t => t !== undefined).join(' ');
        const { context: _, ...rest } = pin;
        return {
            id,
            kind: 'poi',
            world: [Math.round(at[0]), Math.round(at[1]), Math.round(at[2])],
            ...rest,
            ...(context ? { context } : {}),
            ...(some ? { hiddenWhen: awayUnless(place, on) } : {}),
        };
    });
}
