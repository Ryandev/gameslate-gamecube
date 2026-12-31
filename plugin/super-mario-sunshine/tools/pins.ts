/*! Derived from doldecomp/sms (CC0-1.0): what each kind of thing's data says it holds (TShine::loadBeforeInit, THideObjBase::load, TSmallEnemy::load, TBaseNPC::setIndividualDifference_, TNozzleBox::load, TShellCup::loadAfter, TBeeHive::loadCoin) and what an event number stands for (TMapObjBaseManager::newAndRegisterObjByEventID) */
import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { blueCoinFlag, BLUE_COINS_AN_AREA, EPISODE_COUNTER, flagSet, NOZZLE, nozzleFlag, SHINES, YOSHI, YOSHI_ELSEWHERE } from '../flags.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { shineWords } from '../shines.js';
import { AREA, episodesOf, placeOfWay, type Place } from '../stages.js';
import { episodeWords } from '../words.js';
import type { PlacedThing } from './scenery.js';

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
}

/* two spots this near are one, in two episodes that place it by hand a little apart */
const SAME_SPOT = 300;
const PAINTED = 'Painted on a wall or the ground: spray it.';
const RED_COIN = 200;

/* how a blue coin is had, by the kind of thing that holds it */
const HOLDS_BLUE: ReadonlyArray<readonly [RegExp, string]> = [
    [/^WaterHitPictureHideObj$/, PAINTED],
    [/^HideObjPictureTwin$/, 'One of a pair of painted marks: spray this one and the coin comes out at the other.'],
    [/^(WaterHitHideObj|SuperHipDropBlock|MiniWindmill)$/, 'Hidden: spray here.'],
    [/^HipDropHideObj$/, 'Hidden: ground pound here.'],
    [/^FruitHitHideObj$/, 'Hidden: throw a fruit here.'],
    [/^WoodBox$/, 'In a crate.'],
];

/* a person's data: thirteen numbers, the seventh from the end what they give */
const NPC_NUMBERS_BEFORE = 11;

/** The event number of what a thing holds, and how it is had; undefined for a thing that holds none. */
function heldBy({ node: { type }, at: { rest } }: PlacedThing): { event: number; how: string } | undefined {
    if (type === 'CoinBlue') return { event: rest.s32(), how: '' };
    const hidden = HOLDS_BLUE.find(([kind]) => kind.test(type));
    if (hidden) return { event: rest.s32(), how: hidden[1] };
    if (/^NPC/.test(type)) {
        if (rest.findText() === undefined || rest.left < (NPC_NUMBERS_BEFORE + 1) * 4) return undefined;
        for (let i = 0; i < NPC_NUMBERS_BEFORE; i++) rest.s32();
        return { event: rest.s32(), how: 'From someone here: clean them with water.' };
    }
    /* one kind of butterfly has what its number says; the others give a gold coin and a 1-Up, whatever number they carry */
    if (type === 'Butterfly' || type === 'ButterflyC') return undefined;
    if (type === 'ButterflyB' || /^Fishoid/.test(type)) {
        rest.text();
        rest.s32();
        return { event: rest.s32(), how: type === 'ButterflyB' ? 'Flies with butterflies: Yoshi can eat them.' : 'Swims with a shoal of fish.' };
    }
    if (type === 'BeeHive') {
        rest.text();
        rest.s32();
        const [nest, lastBee] = [rest.s32(), rest.s32()];
        return nest >= 0 && nest < BLUE_COINS_AN_AREA ? { event: nest, how: 'In a beehive: knock it down.' } : { event: lastBee, how: 'The last bee of this hive has it.' };
    }
    /* a cup of shells with one in it, always the same one */
    if (type === 'ShellCup') return { event: 2, how: 'In a shell: wait for it to open.' };
    /* gulls: the number is how many */
    if (type === 'AnimalMew' || rest.findText() === undefined || rest.left !== 4) return undefined;
    return { event: rest.s32(), how: type === 'AnimalBird' ? 'A bird has it: spray the bird.' : 'An enemy here drops it.' };
}

const OWN_KINDS = /^(Shine|CoinRed|NozzleBox|EggYoshi|MapObjChangeStage|MapObjChangeStageHipDrop|JellyGate|Map|Coin$)/;

const NOZZLES: Readonly<Record<string, { label: string; needs?: number }>> = {
    normal_nozzle_item: { label: 'Hover Nozzle' },
    rocket_nozzle_item: { label: 'Rocket Nozzle', needs: NOZZLE.rocket },
    back_nozzle_item: { label: 'Turbo Nozzle', needs: NOZZLE.turbo },
};

/* the painted gates in the plaza, by their own names */
const GATES: Readonly<Record<string, number>> = { Gate: 2, GateToRicco: 3, GateToMamma: 4 };

function wayTo(to: number, from: Place): Found['pin'] | undefined {
    const place = placeOfWay(to);
    if (!place || place.id === from.id) return undefined;
    return { label: place.name, kind: 'exit', category: PIN_CATEGORIES.ways, opensPlace: place.id, area: place.id };
}

function ownPin(thing: PlacedThing, place: Place): { key: string; pin: Pin } | undefined {
    const { node, at: { rest } } = thing;
    switch (node.type) {
        case 'Shine': {
            rest.text();
            const no = rest.s32();
            if (no < 0 || no >= SHINES) return undefined;
            return { key: `shine_${no}`, pin: { label: 'Shine Sprite', category: PIN_CATEGORIES.shines, tint: 'yellow', collectedBy: flagSet(no), context: shineWords(no) } };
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
            const pin = wayTo(rest.u32(), place);
            return pin && { key: `way_${pin.opensPlace}`, pin };
        }
        case 'JellyGate': {
            const pin = wayTo(GATES[node.name] ?? -1, place);
            return pin && { key: `way_${pin.opensPlace}`, pin };
        }
        default:
            return undefined;
    }
}

function foundIn(things: readonly PlacedThing[], place: Place): Found[] {
    return things.flatMap(placedThing => {
        /* read apart: several episodes share one scene */
        const thing = { ...placedThing, at: { ...placedThing.at, rest: placedThing.at.rest.copy() } };
        const { at } = thing.at;
        /* what a scene brings out later is kept at the middle of the world until then */
        if (at.every(n => n === 0)) return [];
        if (OWN_KINDS.test(thing.node.type)) {
            const own = ownPin(thing, place);
            return own ? [{ ...own, at }] : [];
        }
        const held = heldBy(thing);
        if (held?.event === RED_COIN) return [{ key: 'red', at, pin: { label: 'Red Coin', category: PIN_CATEGORIES.red, tint: 'red', ...(held.how ? { context: held.how } : {}) } }];
        if (!held || held.event < 0 || held.event >= BLUE_COINS_AN_AREA) return [];
        const pin: Pin = { label: 'Blue Coin', category: PIN_CATEGORIES.blue, tint: 'blue', collectedBy: flagSet(blueCoinFlag(place.area, held.event)), ...(held.how ? { context: held.how } : {}) };
        return [{ key: `blue_${held.event}`, at, pin }];
    });
}

const near = (a: Found['at'], b: Found['at']): boolean => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= SAME_SPOT;

/** Away while the player is in this place in an episode that hasn't got it. */
function awayUnless(place: Place, episodes: readonly number[]): Condition {
    return { all: [{ at: place.id }, { not: { any: episodes.map(e => ({ counter: EPISODE_COUNTER, gte: e, lte: e })) } }] };
}

/** The course's own episodes a thing is there in, of the scenes that have it. */
function playedWords(place: Place, scenes: readonly number[]): string | undefined {
    const played = [...new Set(scenes.flatMap(s => episodesOf(place, s) ?? []))].sort((a, b) => a - b);
    return played.length ? `${episodeWords(played)}.` : undefined;
}

/** Every pin of a place: `episodes` gives what each of its episodes puts there. */
export function placePins(place: Place, episodes: ReadonlyMap<number, readonly PlacedThing[]>): MapLandmark[] {
    const spots: { found: Found; episodes: number[] }[] = [];
    for (const [episode, things] of episodes) {
        for (const found of foundIn(things, place)) {
            const known = spots.find(s => s.found.key === found.key && near(s.found.at, found.at));
            if (!known) spots.push({ found, episodes: [episode] });
            else if (!known.episodes.includes(episode)) known.episodes.push(episode);
        }
    }
    const ids = new Map<string, number>();
    return spots.map(({ found: { key, at, pin }, episodes: on }) => {
        const no = ids.get(key) ?? 0;
        ids.set(key, no + 1);
        const some = on.length < episodes.size;
        const context = [pin.context, some && pin.category !== PIN_CATEGORIES.shines ? playedWords(place, on) : undefined].filter(t => t !== undefined).join(' ');
        const { context: _, ...rest } = pin;
        return {
            id: `${key.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${no}`,
            kind: 'poi',
            world: [Math.round(at[0]), Math.round(at[1]), Math.round(at[2])],
            ...rest,
            ...(context ? { context } : {}),
            ...(some ? { hiddenWhen: awayUnless(place, on) } : {}),
        };
    });
}
