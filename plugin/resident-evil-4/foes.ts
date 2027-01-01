/*! Derived from adonis-singh/re4 (CC0-1.0): config/, the numbers of the modules each kind of enemy is in */
import { guardNotNull, type Condition } from '@mabelguide/sdk';
import { anyOf, beenIn, chaptersBehind, doneIn, doorOpened, holds, told } from './marks.js';
import { beatenFlag } from './bosses.js';

/*
 * Who is met and how to beat them, in a line or two to read mid-fight. Each is named only once the room
 * it is first met in has been entered, or, for the story's own people, once the fight is on or over.
 */

export type Stage = 'village' | 'castle' | 'island';
export type FoeSort = 'common' | 'dangerous' | 'boss';
export interface Foe {
    readonly id: string;
    readonly name: string;
    readonly met: Condition;
    readonly stages: readonly Stage[];
    readonly sort: FoeSort;
    readonly weak: string;
    readonly tip: string;
}

export const FOES = [
    { id: 'village-ganado', name: 'Village Ganado', stages: ['village', 'castle'], sort: 'common', met: beenIn(0x101), weak: 'Head and knees', tip: 'Shoot the head or a knee, then run up and kick: it hits everyone near. Back off before they are round you.' },
    { id: 'dr-salvador', name: 'Dr. Salvador', stages: ['village', 'castle'], sort: 'dangerous', met: anyOf({ flag: beatenFlag('first-saw') }, { flag: beatenFlag('second-saw') }, beenIn(0x103), chaptersBehind(1)), weak: 'Head', tip: 'One touch of the chainsaw kills. Keep a room’s length away, shoot the head, and knock him down with the shotgun when he gets close.' },
    { id: 'del-lago', name: 'Del Lago', stages: ['village'], sort: 'boss', met: chaptersBehind(3), weak: 'Mouth and head', tip: 'Harpoons only, and they never run out. Throw when it comes at you head on, and steer round the trees while it tows you.' },
    { id: 'las-plagas', name: 'Las Plagas', stages: ['village', 'castle', 'island'], sort: 'common', met: beenIn(0x10c), weak: 'The growth itself', tip: 'By night, some grow one from the neck when the head goes. It hates light: one flash grenade kills every one that is out.' },
    { id: 'el-gigante', name: 'El Gigante', stages: ['village', 'castle'], sort: 'boss', met: chaptersBehind(4), weak: 'The growth on its back', tip: 'Shoot from afar until it bends over, then climb up and cut. Press what the screen asks when it charges. If you freed the dog, it helps.' },
    { id: 'colmillos', name: 'Colmillos', stages: ['village', 'castle'], sort: 'common', met: beenIn(0x118), weak: 'Anywhere, close up', tip: 'Dogs with something in their backs. Let them come to you and use the shotgun. If one has you down, press fast.' },
    { id: 'bella-sisters', name: 'Bella Sisters', stages: ['village'], sort: 'boss', met: doorOpened(11), weak: 'Head', tip: 'Two chainsaws at once. Stun both with a flash grenade, get up high, and blow up the barrels beside them.' },
    { id: 'bitores-mendez', name: 'Bitores Mendez', stages: ['village'], sort: 'boss', met: anyOf(holds('false-eye'), doorOpened(8), beenIn(0x200)), weak: 'His spine, then his chest', tip: 'Shoot the bent back until he comes apart. The half that is left swings from the beams: bring it down and shoot close up.' },
    { id: 'castle-ganado', name: 'Castle Ganado', stages: ['castle'], sort: 'common', met: beenIn(0x202), weak: 'Head and knees', tip: 'Shields stop bullets: use a grenade, or the shotgun to break them. Shoot the archers first.' },
    { id: 'leader-zealot', name: 'Leader Zealot', stages: ['castle'], sort: 'dangerous', met: beenIn(0x207), weak: 'Head', tip: 'The one in red often holds what you need. He would sooner run than fight, so chase him with the rifle.' },
    { id: 'garrador', name: 'Garrador', stages: ['castle'], sort: 'dangerous', met: anyOf({ flag: beatenFlag('first-garrador') }, beenIn(0x208)), weak: 'The growth on his back', tip: 'He’s blind. Walk, don’t run. Shoot a bell, wait till he strikes at it, and shoot his back.' },
    { id: 'novistador', name: 'Novistador', stages: ['castle'], sort: 'common', met: anyOf({ flag: beatenFlag('first-novistador') }, { flag: beatenFlag('second-novistador') }, beenIn(0x209), beenIn(0x20a)), weak: 'Anywhere, close up', tip: 'Look for the shimmer, the bright eyes and the breath. The shotgun knocks fliers out of the air. The eyes they leave fit a lamp.' },
    { id: 'armadura', name: 'Armadura', stages: ['castle'], sort: 'dangerous', met: anyOf(told(38), chaptersBehind(10)), weak: 'What comes out of the helmet', tip: 'Shoot the helmet off, then stun what crawls out with a flash grenade: it dies at once.' },
    { id: 'verdugo', name: 'Verdugo', stages: ['castle'], sort: 'boss', met: anyOf(doneIn(0x221, 3), chaptersBehind(11)), weak: 'Anywhere, while frozen', tip: 'Freeze it with a tank of nitrogen, then use the hardest shots you have. Or only run until the lift comes. A rocket ends it.' },
    { id: 'ramon-salazar', name: 'Ramon Salazar', stages: ['castle'], sort: 'boss', met: told(131), weak: 'The big eye, then himself', tip: 'Shoot the eye and the shell opens. Then aim at him. Stay upstairs, and run from the jaws.' },
    { id: 'soldier-ganado', name: 'Soldier Ganado', stages: ['island'], sort: 'common', met: beenIn(0x301), weak: 'Head and knees', tip: 'Crossbows, stun rods and rockets. Use walls and doors, and let red barrels do the work.' },
    { id: 'hammer-ganado', name: 'Hammer Ganado', stages: ['island'], sort: 'dangerous', met: beenIn(0x306), weak: 'Head', tip: 'Armour covers the body. Shoot the head or the legs, and never stand still in front of the hammer.' },
    { id: 'jj', name: 'J.J.', stages: ['island'], sort: 'dangerous', met: beenIn(0x303), weak: 'Head', tip: 'Wait behind a wall while his gun turns, then shoot in the pause. The rifle or a magnum makes it short.' },
    { id: 'regenerator', name: 'Regenerator', stages: ['island'], sort: 'dangerous', met: told(51), weak: 'The growths inside, seen through the infrared scope', tip: 'What you shoot off grows back. Shoot every growth the infrared scope shows. Without it, fire hurts them, and they are slow.' },
    { id: 'iron-maiden', name: 'Iron Maiden', stages: ['island'], sort: 'dangerous', met: anyOf(told(77), chaptersBehind(15)), weak: 'The growths inside, one on its back', tip: 'It grows back too, and has spikes. Never within arm’s reach. Shoot a leg off, and the growth on its back shows.' },
    { id: 'u-3', name: 'U-3', stages: ['island'], sort: 'boss', met: beenIn(0x31d), weak: 'What comes out of it', tip: 'In the cages, only drive it off. On the ground, keep moving, lead it past the barrels, and shoot when it comes up.' },
    { id: 'flying-machine', name: 'Flying machine', stages: ['island'], sort: 'common', met: anyOf(holds('piece-of-the-holy-beast-panther'), doneIn(0x31c, 4), told(83)), weak: 'One good shot', tip: 'It blows up when it is shot, and hurts whoever is beside it. Shoot it while it is still far off.' },
    { id: 'jack-krauser', name: 'Jack Krauser', stages: ['island'], sort: 'boss', met: anyOf(holds('piece-of-the-holy-beast-serpent'), doneIn(0x31c, 4), told(83)), weak: 'His legs, when his arm covers him', tip: 'The knife hurts him more than you’d think. When the arm goes up as a shield, shoot his feet.' },
    { id: 'osmund-saddler', name: 'Osmund Saddler', stages: ['island'], sort: 'boss', met: told(54), weak: 'The eyes on the legs, then the big one', tip: 'Shoot the leg eyes until he falls, then climb up and cut. Barrels and beams help. The special rocket ends it.' },
] as const satisfies readonly Foe[];
export type FoeId = (typeof FOES)[number]['id'];

export interface FoeNumbers {
    readonly kind: number;
    readonly type: number;
    /** the marks of what it holds and wears */
    readonly carries: number;
}
export interface FoeStands {
    readonly foe: FoeId;
    readonly kind: number;
    readonly awake: boolean;
    /** the routine it is in, which part of it, and the last of the four bytes that say so: how that part was begun */
    readonly step: readonly [routine: number, part: number, begun: number];
}

/* the game's numbers of its people: these modules are one enemy in the clothes of each place, and the
 * merchant's number lies among them */
const PEOPLE_FIRST = 0x10;
const PEOPLE_LAST = 0x20;
const MERCHANT = 0x18;
const GUNNERS = 0x1d;
const PAIR_WITH_SAWS = 0x16;
/** the bit of what an enemy carries that is a chainsaw */
export const CARRIES_SAW = 0x10000000;

/* by the type of body. A 6 is the merchant in an enemy's place, a 22 is the side game's, and both are left out */
const VILLAGERS: ReadonlySet<number> = new Set([0, 1, 3, 4, 11, 12]);
const PAIR: ReadonlySet<number> = new Set([11, 12]);
const SOLDIERS: ReadonlySet<number> = new Set([14, 15, 16, 17, 18, 19, 20, 21, 23, 25]);
const IN_ROBES: ReadonlySet<number> = new Set([7, 9]);
const BLIND: ReadonlySet<number> = new Set([10, 13]);
const LEADER = 8;
const GUNNER = 2;
const WITH_HAMMER = 24;

function personOf(kind: number, type: number, carries: number): FoeId | undefined {
    if (VILLAGERS.has(type)) {
        if ((carries & CARRIES_SAW) === 0) return 'village-ganado';
        return kind === PAIR_WITH_SAWS && PAIR.has(type) ? 'bella-sisters' : 'dr-salvador';
    }
    if (IN_ROBES.has(type)) return 'castle-ganado';
    if (SOLDIERS.has(type)) return 'soldier-ganado';
    if (BLIND.has(type)) return 'garrador';
    if (type === LEADER) return 'leader-zealot';
    if (type === WITH_HAMMER) return 'hammer-ganado';
    return type === GUNNER && kind === GUNNERS ? 'jj' : undefined;
}

/* the rest have a number each; of one made of several parts, the types that are the enemy itself */
const KINDS: ReadonlyMap<number, { readonly foe: FoeId; readonly types?: readonly number[] }> = new Map<number, { foe: FoeId; types?: readonly number[] }>([
    [0x22, { foe: 'colmillos' }],
    [0x25, { foe: 'las-plagas' }],
    [0x2b, { foe: 'el-gigante' }],
    [0x2c, { foe: 'verdugo', types: [0] }],
    [0x2d, { foe: 'novistador' }],
    [0x2f, { foe: 'del-lago' }],
    [0x31, { foe: 'osmund-saddler', types: [0] }],
    [0x32, { foe: 'u-3' }],
    [0x35, { foe: 'bitores-mendez', types: [0, 1] }],
    [0x38, { foe: 'ramon-salazar', types: [3] }],
    [0x39, { foe: 'jack-krauser' }],
    /* a 2 lies in hiding until he is beside it */
    [0x3a, { foe: 'flying-machine', types: [0, 1] }],
    [0x3c, { foe: 'armadura' }],
]);
const HEALERS = 0x36;
const WITH_SPIKES: ReadonlySet<number> = new Set([2, 3]);

const isPerson = (kind: number): boolean => kind >= PEOPLE_FIRST && kind <= PEOPLE_LAST && kind !== MERCHANT;
/** What a growth comes out of stays the same enemy with new health, and is beaten as a growth is from then on. The
 * byte that says so is another thing in the kinds that are no people. */
export const hasGrowth = (kind: number, byte: number): boolean => isPerson(kind) && byte !== 0;

/** Who it is, by the game's numbers for it; undefined for a door, an animal, a friend or a part of somebody. */
export function foeOf({ kind, type, carries }: FoeNumbers): FoeId | undefined {
    if (kind === MERCHANT) return undefined;
    if (isPerson(kind)) return personOf(kind, type, carries);
    if (kind === HEALERS) return WITH_SPIKES.has(type) ? 'iron-maiden' : 'regenerator';
    const own = KINDS.get(kind);
    return own && (own.types === undefined || own.types.includes(type)) ? own.foe : undefined;
}

/* These are there like the furniture until they wake, and the game marks when they do: suits of armour, what
 * lies on a table. Del Lago has a second body it only shows in its scenes, never awake. */
const SLEEPERS: ReadonlySet<number> = new Set([0x2f, HEALERS, 0x3c]);
const MOVES = 1;
const IS_HIT = 2;
/* A kind's own steps in which it is no enemy of its own yet, by routine: Verdugo while it lurks over the
 * ceiling or waits out of sight, a growth while it sits on the neck of one who has a mark already, and an insect
 * that hangs under the ceiling until somebody comes below it. */
const NOT_YET: ReadonlyMap<number, ReadonlyMap<number, ReadonlySet<number>>> = new Map([
    [0x2c, new Map([[MOVES, new Set([0x21, 0x23])]])],
    [0x25, new Map([[MOVES, new Set([8, 9, 0xa, 0xb])], [IS_HIT, new Set([0])]])],
    [0x2d, new Map([[MOVES, new Set([0x27])]])],
]);

/* people who wait for a room's scene: out of sight until it lets them go (2 to 4), the one in red who points from
 * the castle's wall (0x4d), and the one in chains under the castle hall (0x5e) */
const WAITS_FOR_ITS_SCENE: ReadonlySet<number> = new Set([2, 3, 4, 0x4d, 0x5e]);
/* One of the people who keeps a post leaves it only once he is called or comes upon him. The village has a
 * chainsaw man at one from the first step into it, 44 metres off, long before anybody sees or hears him. */
const KEEPS_A_POST = 1;
const FAR_OFF_AT_A_POST: ReadonlySet<FoeId> = new Set<FoeId>(['dr-salvador', 'hammer-ganado']);
const isPersonWaiting = (foe: FoeId, part: number): boolean => WAITS_FOR_ITS_SCENE.has(part) || (part === KEEPS_A_POST && FAR_OFF_AT_A_POST.has(foe));
/* an insect put down on the floor stands there unseen until it finds him; back there in a fight the byte is 0 */
const INSECT = 0x2d;
const isUnseenInsect = (kind: number, part: number, begun: number): boolean => kind === INSECT && part === 1 && begun === 1;

/** Drawn, but only waiting, or a part of somebody: nothing to mark yet. */
export const isWaiting = ({ foe, kind, awake, step: [routine, part, begun] }: FoeStands): boolean =>
    (routine === MOVES && ((isPerson(kind) && isPersonWaiting(foe, part)) || isUnseenInsect(kind, part, begun))) || (SLEEPERS.has(kind) && !awake) || NOT_YET.get(kind)?.get(routine)?.has(part) === true;

const CASTLE = 0x200;
/** Two in robes come into the village church at the end of its scene: their name would tell of the castle to come. */
export const isBeforeHisPlace = (foe: FoeId, room: number): boolean => foe === 'castle-ganado' && room < CASTLE;

/** That the game has one of them before him now. Its name and how to beat it are told while it does, and for good
 * by a mark the game itself keeps: `met`, or that it was beaten. */
export const facingFlag = (foe: FoeId): string => `facing.${foe}`;
export const knownWhen = (foe: FoeId): Condition => anyOf({ flag: facingFlag(foe) }, foeNamed(foe).met);

export function foeNamed(id: FoeId): (typeof FOES)[number] {
    const foe = FOES.find(f => f.id === id);
    guardNotNull(foe, () => `resident-evil-4: nobody called ${id}`);
    return foe;
}
