import { guardNotNull, type Condition } from '@mabelguide/sdk';
import { areaBit } from '../../metroid/area-bits.js';
import { hintDone, hintRaised, hintShown } from '../../metroid/hints.js';
import type { Sign } from '../../metroid/pictures.js';
import { visitedSet } from '../source.js';
import { PRIME_WORLDS, type PrimeWorld, type PrimeWorldId } from '../worlds.js';

/*
 * The places the game's own hints send Samus to, in the order the story needs them. That order is
 * not the hints' numbers: it is which pickup or room raises which hint (checked against the disc's
 * scripts, 2026-12-29). A hint is raised, waits some minutes, is due, and is done once a script drops
 * it, which can be before it was ever raised. The game keeps that record with its hints switched off
 * too, so a place is named when its hint is due, whether or not the game shows one: a player who
 * opens Next wants to know, and the spoiler level governs the rest.
 *
 * Text is our own words. The ways to a place were read in public walkthroughs (omegametroid.com's and
 * metroid.retropixel.net's) and checked against the doors between rooms on the disc; the lines for
 * before a place is named are general advice. None names an upgrade, a boss or a room the player may
 * not have met.
 */

const ANY_BIT = 0xff;
const BITS_PER_BYTE = 8;

function worldOf(id: PrimeWorldId): PrimeWorld {
    const world = PRIME_WORLDS.find(w => w.id === id);
    guardNotNull(world, `metroid-prime: no world ${id}`);
    return world;
}

/** Samus has been in that room. */
export const beenIn = (world: PrimeWorldId, room: number): Condition => ({ bit: { set: visitedSet(world), ...areaBit(room) } });

/** Samus has been in any room of that world. */
export function beenTo(id: PrimeWorldId): Condition {
    return { any: Array.from({ length: Math.ceil(worldOf(id).rooms / BITS_PER_BYTE) }, (_, index): Condition => ({ bit: { set: visitedSet(id), index, mask: ANY_BIT } })) };
}

export type StoryChapterId = 'ruins' | 'fire-and-snow' | 'further-in' | 'under-water' | 'mines' | 'last-doors' | 'artifacts';

/** What a place can't be done without and no place of the story gives: fetched before it, each from a room she can reach by then. */
export interface Errand {
    readonly id: string;
    readonly world: PrimeWorldId;
    readonly room: number;
    /** the room as the game names it */
    readonly name: string;
    /** not the room's name where Side Quests holds that back (SIDE_PLACES) */
    readonly title: string;
    /** what lies there isn't named: she doesn't hold it yet */
    readonly text: string;
    readonly needs?: readonly string[];
    /** what of hers it is about, where it needs nothing: its picture */
    readonly about?: string;
    readonly item: string;
    readonly object: number;
}

export interface StoryPlace {
    readonly id: string;
    readonly chapter: StoryChapterId;
    /** the game's hints that send Samus here, by number: the first by the story, the rest by another way */
    readonly hints: readonly number[];
    readonly world: PrimeWorldId;
    readonly room: number;
    /** the room as the game names it */
    readonly name: string;
    /** Next until the hint for the place is due: names nothing that isn't held or seen by then */
    readonly before: {
        readonly title: string;
        readonly text: string;
        /** what it is about, of what she holds by then: its picture */
        readonly about?: string;
        /** what its words tell her to use, where it is no item */
        readonly sign?: Sign;
    };
    readonly title: string;
    readonly text: string;
    /** what shows she has done what the place is for */
    readonly done: Condition;
    /**
     * The hints no script touches, to raise or to drop, until the story is past this place: any of them
     * under way says it has gone on, whatever `done` says. Not one that a boss's fall raises before its
     * prize is taken, nor one an elevator open from early on drops (fixtures/hint-turns.ts has them all).
     */
    readonly later?: readonly number[];
    /** the hint that the fall of the place's boss raises, and Next until what it left is picked up */
    readonly fightWon?: { readonly hint: number; readonly title: string };
    /** Next once the place is named, until each is held or the place is done with without it */
    readonly errands?: readonly Errand[];
    /** every upgrade its text asks for, and no more than the way there takes */
    readonly needs?: readonly string[];
    /** the upgrade there, for Missions, and the pickup's object (pickups.ts) */
    readonly upgrade?: { readonly item: string; readonly object: number };
}

const has = (item: string): Condition => ({ has: item });

/* true with the game's hints switched off too, which would show none */
const WAIT = 'If you haven’t found the way after a while, this page names the place.';

export const STORY: readonly StoryPlace[] = [
    {
        id: 'chozo-elevator',
        chapter: 'ruins',
        hints: [5],
        world: 'tallon-overworld',
        room: 14,
        name: 'Transport to Chozo Ruins West',
        before: { title: 'Look around where you landed', text: `Most ways out need something you don’t have yet. ${WAIT}` },
        title: 'Find the Transport to Chozo Ruins West',
        text: 'Leave the landing site by the door on the ship’s right. It is the one way open to you, and it leads through a canyon to the elevator.',
        done: beenTo('chozo-ruins'),
    },
    {
        id: 'hive-totem',
        chapter: 'ruins',
        hints: [6],
        world: 'chozo-ruins',
        room: 36,
        name: 'Hive Totem',
        before: { title: 'Go into the ruins', text: `Go on from the elevator. ${WAIT}` },
        title: 'Go to the Hive Totem',
        text: 'The prize on show there is bait. Be ready for a fight before you reach for it.',
        done: has('missile-launcher'),
        later: [7],
        upgrade: { item: 'missile-launcher', object: 0x2401dc },
    },
    {
        id: 'ruined-shrine',
        chapter: 'ruins',
        hints: [7],
        world: 'chozo-ruins',
        room: 9,
        name: 'Ruined Shrine',
        before: { title: 'Try your missiles on shielded doors', text: `A missile breaks the shield off a door. ${WAIT}`, about: 'missile-launcher' },
        title: 'Go to the Ruined Shrine',
        text: 'A shielded door in the big plaza leads there: break the shield with a missile and follow the winding hall. Walking up to the prize starts a fight.',
        done: has('morph-ball'),
        later: [8],
        needs: ['missile-launcher'],
        upgrade: { item: 'morph-ball', object: 0x90024 },
    },
    {
        id: 'burn-dome',
        chapter: 'ruins',
        hints: [8, 9],
        world: 'chozo-ruins',
        room: 48,
        name: 'Burn Dome',
        before: { title: 'Roll through the low openings', text: `Small gaps you walked past are ways through now. ${WAIT}`, about: 'morph-ball' },
        title: 'Go to the Burn Dome',
        text: 'Climb the ledges in the Main Plaza to the far door and roll through the low openings of the winding corridor. Go on past the fountain and round the great tree to a shielded door, then up the hall beyond. The last low opening is by a pool.',
        done: has('morph-ball-bomb'),
        later: [10],
        needs: ['missile-launcher', 'morph-ball'],
        upgrade: { item: 'morph-ball-bomb', object: 0x30278a },
    },
    {
        id: 'sunchamber',
        chapter: 'ruins',
        hints: [10],
        world: 'chozo-ruins',
        room: 37,
        name: 'Sunchamber',
        before: { title: 'Bomb the cracked walls', text: `Weak blocks and walls give way to a bomb. ${WAIT}`, about: 'morph-ball-bomb' },
        title: 'Go to the Sunchamber',
        text: 'Go back to the great tree and climb. Scan four symbols on the way up, and the gate at the top opens; bomb the wall behind it. Save first, for the fight at the end is a big one.',
        done: has('varia-suit'),
        /* not 11: the boss's fall raises it before the prize, and the caverns' other elevator drops it */
        later: [13],
        fightWon: { hint: 11, title: 'Take what you won in the ruins' },
        needs: ['morph-ball-bomb'],
        upgrade: { item: 'varia-suit', object: 0x2528ee },
    },
    {
        id: 'magmoor-elevator',
        chapter: 'fire-and-snow',
        hints: [11],
        world: 'chozo-ruins',
        room: 24,
        name: 'Transport to Magmoor Caverns North',
        before: { title: 'Find a way out of the ruins', text: `You can stand far more heat than before. ${WAIT}`, about: 'varia-suit' },
        title: 'Take the Transport to Magmoor Caverns North',
        text: 'The heat at the bottom of this elevator would have killed you before. Your new suit stands it.',
        done: beenTo('magmoor-caverns'),
        needs: ['varia-suit'],
    },
    {
        id: 'phendrana-elevator',
        chapter: 'fire-and-snow',
        hints: [12],
        world: 'magmoor-caverns',
        room: 13,
        name: 'Transport to Phendrana Drifts North',
        before: { title: 'Cross the caverns', text: `Keep out of the lava, which hurts whatever you wear. ${WAIT}`, about: 'varia-suit' },
        title: 'Take the Transport to Phendrana Drifts North',
        text: 'Cross the lava lakes by their platforms and go on past the Monitor Station. The elevator is on its far side.',
        done: beenTo('phendrana-drifts'),
    },
    {
        id: 'phendrana-canyon',
        chapter: 'fire-and-snow',
        hints: [13],
        world: 'phendrana-drifts',
        room: 16,
        name: 'Phendrana Canyon',
        before: { title: 'Look around in the snow', text: `Some doors here want a beam you don’t have. ${WAIT}` },
        title: 'Go to Phendrana Canyon',
        text: 'Scan the symbol by the floating ice. The platforms line up, and are your steps to the tower at the far end.',
        done: has('boost-ball'),
        later: [15],
        upgrade: { item: 'boost-ball', object: 0x1000e1 },
    },
    {
        id: 'tallon-canyon',
        chapter: 'further-in',
        hints: [14],
        world: 'tallon-overworld',
        room: 6,
        name: 'Tallon Canyon',
        before: { title: 'Try the half-pipes', text: `Boosting from side to side takes you up to ledges you couldn’t reach. ${WAIT}`, about: 'boost-ball' },
        title: 'Go back to Tallon Canyon',
        text: 'Boost up its half-pipe to the high ledge and bomb the way open. You come out high above your ship: cross the gaps to the door beyond.',
        done: has('space-jump-boots'),
        later: [15],
        needs: ['boost-ball', 'morph-ball-bomb'],
        upgrade: { item: 'space-jump-boots', object: 0x40007 },
    },
    {
        id: 'chapel-of-the-elders',
        chapter: 'further-in',
        hints: [15],
        world: 'phendrana-drifts',
        room: 14,
        name: 'Chapel of the Elders',
        before: { title: 'Jump to what was out of reach', text: `A second jump in the air reaches many places you passed. ${WAIT}`, about: 'space-jump-boots' },
        title: 'Go to the Chapel of the Elders',
        text: 'A gate at the top of the ice temple bars the way. Break the right statue with a missile: the slot behind it lowers the gate. Bomb the tunnel beyond, and expect a fight at its end.',
        done: has('wave-beam'),
        later: [18],
        needs: ['missile-launcher', 'space-jump-boots', 'morph-ball-bomb'],
        upgrade: { item: 'wave-beam', object: 0xe0058 },
    },
    {
        id: 'research-core',
        chapter: 'further-in',
        hints: [18],
        world: 'phendrana-drifts',
        room: 40,
        name: 'Research Core',
        before: { title: 'Try the purple doors', text: `Your new beam opens them. ${WAIT}`, about: 'wave-beam' },
        title: 'Go to the Research Core',
        text: 'Three force fields close off the middle of the room. Scan a panel for each as you go down. The lights go out when you take what they guard.',
        done: has('thermal-visor'),
        later: [19],
        needs: ['wave-beam'],
        upgrade: { item: 'thermal-visor', object: 0x428011c },
    },
    {
        id: 'quarantine-cave',
        chapter: 'further-in',
        hints: [19],
        world: 'phendrana-drifts',
        room: 24,
        name: 'Quarantine Cave',
        before: { title: 'Get out through the dark', text: `A door with no power has a conduit near it, which shows as heat. ${WAIT}`, about: 'thermal-visor' },
        title: 'Go to the Quarantine Cave',
        text: 'A door on the way has no power. A worn statue over it hides the conduit: break it with a Super Missile, which the Charge Beam fires. Then see the conduit with the Thermal Visor and charge it with the Wave Beam. A big fight waits in the cave.',
        done: has('spider-ball'),
        later: [21],
        fightWon: { hint: 20, title: 'Take what you won in the ice' },
        errands: [
            {
                id: 'observatory',
                world: 'phendrana-drifts',
                room: 30,
                name: 'Observatory',
                title: 'Go back to the Observatory',
                text: 'You passed through it on the way down to the visor. What the next door in Phendrana asks for hangs high over the middle of the room, above its upper doors.',
                item: 'super-missile',
                object: 0x1e02f6,
            },
            {
                id: 'watery-hall',
                world: 'chozo-ruins',
                room: 41,
                name: 'Watery Hall',
                title: 'Go back to the Chozo Ruins',
                text: 'What you took from the Observatory won’t fire without the beam that waits in the Watery Hall. Four symbols hidden about that room open its gate: find and scan them all.',
                needs: ['missile-launcher'],
                item: 'charge-beam',
                object: 0x290085,
            },
        ],
        needs: ['charge-beam', 'super-missile', 'thermal-visor', 'wave-beam'],
        upgrade: { item: 'spider-ball', object: 0x1801ca },
    },
    {
        id: 'antechamber',
        chapter: 'under-water',
        hints: [20],
        world: 'chozo-ruins',
        room: 61,
        name: 'Antechamber',
        before: { title: 'Climb the magnetic tracks', text: `You can hold on to the tracks along walls and ceilings now. ${WAIT}`, about: 'spider-ball' },
        title: 'Go to the Antechamber',
        text: 'It opens off a pool. Bomb the drain at the bottom, and boost up the empty basin to the walkway and its doors.',
        done: has('ice-beam'),
        later: [21],
        needs: ['missile-launcher', 'morph-ball-bomb', 'boost-ball', 'spider-ball'],
        upgrade: { item: 'ice-beam', object: 0x3d0003 },
    },
    {
        id: 'gravity-chamber',
        chapter: 'under-water',
        hints: [21],
        world: 'phendrana-drifts',
        room: 53,
        name: 'Gravity Chamber',
        before: { title: 'Try the white doors', text: `Your new beam opens them. ${WAIT}`, about: 'ice-beam' },
        title: 'Go to the Gravity Chamber',
        text: 'It lies under water, beyond a cave with a lake. Shoot down the stalactites there and use them to cross to the door.',
        done: has('gravity-suit'),
        /* not 23: the ice doors lead round to the elevator that drops it */
        later: [25],
        needs: ['wave-beam', 'ice-beam'],
        upgrade: { item: 'gravity-suit', object: 0x35001f },
    },
    {
        id: 'crash-site',
        chapter: 'under-water',
        hints: [22],
        world: 'tallon-overworld',
        room: 8,
        name: 'Frigate Crash Site',
        before: { title: 'Explore under water', text: `Water no longer slows you or spoils your jumps. ${WAIT}`, about: 'gravity-suit' },
        title: 'Go to the Frigate Crash Site',
        text: 'The way into the wreck is the white door at its front.',
        /* a visit alone doesn't do it: the game drops the hint there only once she has the suit. Nor
         * is there a need to come once the mines, or the wreck itself, are open to her with it */
        done: { any: [hintDone(22), { all: [has('gravity-suit'), hintRaised(23)] }] },
        later: [25],
        needs: ['gravity-suit', 'ice-beam'],
    },
    {
        id: 'mines-elevator',
        chapter: 'mines',
        hints: [23],
        world: 'tallon-overworld',
        room: 43,
        name: 'Transport to Phazon Mines East',
        before: { title: 'Go through the wreck', text: 'Dead doors stop you all the way: find each one’s conduits with the Thermal Visor and charge them with the Wave Beam.', about: 'thermal-visor' },
        title: 'Take the Transport to Phazon Mines East',
        text: 'The wreck lets you out by a great hollow tree. The elevator is not far beyond it. Save before you go down: the fights get much harder.',
        done: beenTo('phazon-mines'),
        needs: ['gravity-suit', 'thermal-visor', 'wave-beam', 'ice-beam'],
    },
    {
        id: 'central-dynamo',
        chapter: 'mines',
        hints: [24],
        world: 'phazon-mines',
        room: 27,
        name: 'Central Dynamo',
        before: { title: 'Work your way down the mines', text: `Save wherever you can. ${WAIT}`, sign: 'save-station' },
        title: 'Go to the Central Dynamo',
        text: 'Destroy the drone that guards the floor and a hole opens. Below it, roll through the electric maze to the middle, bombing what bars the way.',
        done: has('power-bomb'),
        later: [25],
        needs: ['ice-beam', 'morph-ball', 'morph-ball-bomb'],
        upgrade: { item: 'power-bomb', object: 0x1b04b1 },
    },
    {
        id: 'ore-processing',
        chapter: 'mines',
        hints: [25],
        world: 'phazon-mines',
        room: 6,
        name: 'Ore Processing',
        before: { title: 'Blow up what bombs couldn’t', text: `Your new bomb clears rubble the small ones only scratch. ${WAIT}`, about: 'power-bomb' },
        title: 'Go back to Ore Processing',
        text: 'Clear its rubble with a Power Bomb, then turn the pillar until the tracks line up. They carry you to the top floor and the door there.',
        done: has('grapple-beam'),
        later: [27],
        needs: ['morph-ball-bomb', 'power-bomb', 'spider-ball', 'ice-beam'],
        upgrade: { item: 'grapple-beam', object: 0x90003 },
    },
    {
        id: 'geothermal-core',
        chapter: 'last-doors',
        hints: [27, 28],
        world: 'magmoor-caverns',
        room: 20,
        name: 'Geothermal Core',
        before: { title: 'Swing where you couldn’t cross', text: `Look for the hooks over wide gaps. ${WAIT}`, about: 'grapple-beam' },
        title: 'Go to the Geothermal Core',
        text: 'Bring Power Bombs. The room is a climb from bottom to top, and what you came for is through the door at its very top.',
        done: has('plasma-beam'),
        later: [30],
        needs: ['grapple-beam', 'power-bomb', 'wave-beam', 'ice-beam'],
        upgrade: { item: 'plasma-beam', object: 0x15001f },
    },
    {
        id: 'life-grove',
        chapter: 'last-doors',
        hints: [29, 26],
        world: 'tallon-overworld',
        room: 42,
        name: 'Life Grove',
        before: { title: 'Try the red doors', text: `Your new beam opens them, and melts ice. ${WAIT}`, about: 'plasma-beam' },
        title: 'Go to the Life Grove',
        text: 'In the hall by the great hollow tree, a magnetic track runs up to the white door at the top. In the tunnel beyond, a Power Bomb clears the rock and you roll the rest of the way.',
        /* the next place's hint comes with the same pickup as this one's, so only what follows it tells */
        done: { any: [has('x-ray-visor'), has('phazon-suit')] },
        needs: ['ice-beam', 'morph-ball', 'spider-ball', 'power-bomb'],
        upgrade: { item: 'x-ray-visor', object: 0x2a0021 },
    },
    {
        id: 'elite-quarters',
        chapter: 'last-doors',
        hints: [30],
        world: 'phazon-mines',
        room: 26,
        name: 'Elite Quarters',
        before: { title: 'Go deeper into the mines', text: `There is more below the floor where you found the Power Bomb. ${WAIT}`, about: 'power-bomb' },
        title: 'Go to the Elite Quarters',
        text: 'It is at the bottom of the mines. Melt the ice off the lock over the door with the Plasma Beam. Save first, for a very hard fight waits inside.',
        /* the next hint comes as the boss falls, before the suit is hers, so it says nothing */
        done: { any: [has('phazon-suit'), beenTo('impact-crater')] },
        fightWon: { hint: 31, title: 'Take what you won in the mines' },
        needs: ['power-bomb', 'plasma-beam', 'x-ray-visor'],
        upgrade: { item: 'phazon-suit', object: 0x1a04b8 },
    },
    {
        id: 'artifact-temple',
        chapter: 'artifacts',
        hints: [31],
        world: 'tallon-overworld',
        room: 16,
        name: 'Artifact Temple',
        before: { title: 'Look for what you have missed', text: `Little is closed to you now. ${WAIT}` },
        title: 'Go to the Artifact Temple',
        text: 'It is a short way from your ship. Walk down to the pillar in the middle.',
        done: beenIn('tallon-overworld', 16),
    },
];

export const ERRANDS: readonly Errand[] = STORY.flatMap(p => p.errands ?? []);

/** A hint for the place is due, or was done with there: one dropped from elsewhere never named it. */
export const placeNamed = (p: Pick<StoryPlace, 'hints' | 'world' | 'room'>): Condition => ({
    any: [...p.hints.map(hintShown), { all: [beenIn(p.world, p.room), { any: p.hints.map(hintDone) }] }],
});

/** An errand's turn: its place is named, and what the errands before it fetch is held, for its words speak of that. */
export const errandDue = (e: Errand): Condition => {
    const place = STORY.find(p => p.errands?.includes(e));
    guardNotNull(place, `${e.id}: no place asks for it`);
    const before = (place.errands ?? []).slice(0, place.errands?.indexOf(e));
    return { all: [placeNamed(place), ...before.map((b): Condition => ({ has: b.item }))] };
};

/** What names a side place: its own hint, or the errand to the same pickup, whose step says the room (PRIME-17). */
export const sidePlaceNamed = (p: SidePlace): Condition => ({
    any: [placeNamed(p), ...ERRANDS.filter(e => e.world === p.world && e.object === p.object).map(errandDue)],
});

/** The story is past the place: what it is for is done, or only what comes after it is left. */
export const placeBehind = (p: Pick<StoryPlace, 'done' | 'later'>): Condition => ({ any: [p.done, ...(p.later ?? []).map(no => hintRaised(no))] });

/**
 * The pin Next marks for a place: the elevator's own, or one in the middle of the room, by the room's
 * name. Never the pickup's: its name is the prize's, which the Map holds back, so Next would go unnamed.
 */
export const storyPin = (p: Pick<StoryPlace, 'id' | 'world' | 'room'>): { readonly kind: 'lift' | 'room'; readonly pinId: string } => ({
    kind: worldOf(p.world).lifts[p.room] ? 'lift' : 'room',
    pinId: `next-${p.id}`,
});

/** A mark of Next's that no hint of the game's gives, by our own words for it. */
export interface NextMark {
    readonly pinId: string;
    /** the step it stands for, by its world and pin */
    readonly goal: { readonly locationId: PrimeWorldId; readonly pinId: string };
    readonly world: PrimeWorldId;
    readonly room: number;
    readonly label: string;
    readonly context?: string;
    /** drawn though the game's map doesn't show the room yet: nothing before the end tells of it */
    readonly ahead?: boolean;
}

const FRIGATE = 'space-pirate-frigate';
/** the frigate's last room down, where its fight is */
export const REACTOR_CORE = 25;
const CRATER = 'impact-crater';
const TEMPLE_ROOM = 16;
const CRATER_GOALS = [
    { pinId: 'next-cross-crater', room: 5, label: 'The way down', ahead: true },
    /* the room's own name is the boss's */
    { pinId: 'next-last-fight', room: 11, label: 'The last fight' },
];

export const NEXT_MARKS: readonly NextMark[] = [
    /* its own name is a surprise */
    { pinId: 'next-explore-frigate', goal: { locationId: FRIGATE, pinId: 'next-explore-frigate' }, world: FRIGATE, room: REACTOR_CORE, label: 'The bottom of the ship' },
    { pinId: 'next-leave-frigate', goal: { locationId: FRIGATE, pinId: 'next-leave-frigate' }, world: FRIGATE, room: 0, label: 'Your ship' },
    ...CRATER_GOALS.flatMap((g): NextMark[] => {
        const goal = { locationId: CRATER, pinId: g.pinId } as const;
        return [
            { ...g, goal, world: CRATER },
            /* back in Tallon, the way there */
            { pinId: `${g.pinId}-from-tallon`, goal, world: 'tallon-overworld', room: TEMPLE_ROOM, label: 'The way into the crater', context: 'The light in the middle leads down.' },
        ];
    }),
];

/**
 * The boss there has fallen, by the hint its fall raises. Once that hint is done with it says nothing:
 * another room can drop it before the fight.
 */
export const placeWon = (no: number): Condition => ({ all: [hintRaised(no), { not: hintDone(no) }] });

/**
 * A place a hint sends Samus to that no step of the story is for: two tanks, and the Charge Beam, which
 * the way to the Quarantine Cave needs.
 */
export interface SidePlace {
    readonly id: string;
    readonly hints: readonly number[];
    readonly world: PrimeWorldId;
    readonly room: number;
    readonly name: string;
    readonly object: number;
    readonly text: string;
    readonly needs?: string;
}

export const SIDE_PLACES: readonly SidePlace[] = [
    { id: 'transport-access-north', hints: [2], world: 'chozo-ruins', room: 30, name: 'Transport Access North', object: 0x1e0172, text: 'In plain sight, behind the shielded door of the room where you fought for your first missiles.', needs: 'Missiles' },
    { id: 'furnace', hints: [3], world: 'chozo-ruins', room: 49, name: 'Furnace', object: 0x31000a, text: 'Beyond the locked door in the room with the pool, before the one where you got your bombs. Bombs in three slots there open it, against the clock; past it, a corridor and a low opening lead in.', needs: 'Bombs' },
    { id: 'watery-hall', hints: [17], world: 'chozo-ruins', room: 41, name: 'Watery Hall', object: 0x290085, text: 'Four symbols hidden about the room open its gate: find and scan them all.', needs: 'Missiles' },
];

/** Hints that send her to a save station, which the Map marks: nothing to do there, so no step. */
export const SAVE_STATION_HINTS: readonly number[] = [0, 1, 4, 16];
