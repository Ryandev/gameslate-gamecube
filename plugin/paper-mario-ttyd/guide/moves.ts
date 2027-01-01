import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { PARTNERS, rankId } from '../items.js';
import { MARIO_FACE } from './screen.js';
import { past, STAR_TAKEN } from './story.js';

/*
 * What Mario, his partners and the stars can do, and the buttons for it, in our own words. A move is told
 * once he can make it; the moves of the badges are on the badges' own page.
 */

const has = (id: string): Condition => ({ has: id });

interface Move {
    readonly id: string;
    readonly title: string;
    /** what is pressed, in order */
    readonly press: readonly string[];
    readonly does: string;
    /** what it costs */
    readonly cost?: string;
    readonly icon?: string;
    readonly since?: Condition;
}
const entry = ({ id, title, press, does, cost, icon, since }: Move): ReferenceEntry => ({
    id: `move-${id}`,
    title,
    sequence: [...press],
    summary: does,
    ...(cost === undefined ? {} : { badge: cost }),
    ...(icon === undefined ? {} : { icon }),
    ...(since === undefined ? {} : { revealWhen: since }),
});

const LEFT = 'Hold Control Stick left';
const LET_GO = 'let go';
const WHEN_LIT = 'Let go as the last light comes on.';

const MARIO: readonly Move[] = [
    { id: 'jump', title: 'Jump', press: ['A Button'], does: 'In a fight, press it again just before he lands for a second blow. Spikes hurt him.', icon: 'boots' },
    { id: 'hammer', title: 'Hammer', press: [LEFT, LET_GO], does: `In a fight it reaches the front one on the ground. ${WHEN_LIT} Outside a fight it is B Button.`, icon: 'hammer' },
    { id: 'strike-first', title: 'The first blow', press: ['A Button', 'or B Button'], does: 'Jump on a foe or hammer it before it touches you, and the fight starts with a blow for you.', icon: MARIO_FACE.icon },
    { id: 'guard', title: 'Guard', press: ['A Button'], does: 'As a blow lands. It takes one point less.', icon: MARIO_FACE.icon },
    { id: 'counter', title: 'Counter', press: ['B Button'], does: 'At the very last moment, and nothing touches you. Few blows leave you time for it, and some can’t be countered.', icon: MARIO_FACE.icon },
    { id: 'plane', title: 'Fold into a plane', press: ['Y Button'], does: 'On a marked panel. Tilt the stick back to stay up longer.', icon: 'plane-mode', since: has('plane-mode') },
    { id: 'paper', title: 'Turn sideways', press: ['Hold R Button'], does: 'Slip through narrow gaps and bars as long as you hold it.', icon: 'paper-mode', since: has('paper-mode') },
    { id: 'spin-down', title: 'Come down spinning', press: ['A Button', 'A Button'], does: 'The second while he is in the air. It breaks marked floors and flips loose panels.', icon: 'super-boots', since: has('super-boots') },
    { id: 'spin-jump', title: 'Spin Jump', press: ['A Button', 'A Button'], does: 'In a fight: he jumps, then comes down spinning for a harder blow. Press just before each landing.', cost: '2 FP', icon: 'super-boots', since: has('super-boots') },
    { id: 'super-hammer', title: 'Super Hammer', press: [LEFT, LET_GO], does: `In a fight: knocks the front foe into those behind it. ${WHEN_LIT}`, cost: '2 FP', icon: 'super-hammer', since: has('super-hammer') },
    { id: 'hammer-spin', title: 'Turn with the hammer', press: ['Hold B Button', 'turn Control Stick', LET_GO], does: 'Stand still for it. He spins with the hammer out and hits all round.', icon: 'super-hammer', since: has('super-hammer') },
    { id: 'tube', title: 'Roll up into a tube', press: ['Hold R Button', 'turn Control Stick'], does: 'Roll through low gaps. Let go to stand up again.', icon: 'tube-mode', since: has('tube-mode') },
    { id: 'boat', title: 'Fold into a boat', press: ['Y Button'], does: 'On a marked landing. Y Button at a landing folds him up again.', icon: 'boat-mode', since: has('boat-mode') },
    { id: 'spring-up', title: 'Spring up', press: ['Hold A Button', LET_GO], does: 'He shoots straight up, and hangs from a bar if there is one.', icon: 'ultra-boots', since: has('ultra-boots') },
    { id: 'spring-jump', title: 'Spring Jump', press: ['A Button'], does: 'In a fight: from high up, one very hard blow. Press just before he lands. What hangs from the ceiling is out of reach.', cost: '4 FP', icon: 'ultra-boots', since: has('ultra-boots') },
    { id: 'ultra-hammer', title: 'Ultra Hammer', press: [LEFT, LET_GO], does: `In a fight: knocks the front foe into the rest, harder than any blow before. ${WHEN_LIT}`, cost: '4 FP', icon: 'ultra-hammer', since: has('ultra-hammer') },
];

/** Of a partner, in the order of the ranks: two from the start, then one for each rank. */
type OfPartner = readonly [Omit<Move, 'icon' | 'since'>, Omit<Move, 'icon' | 'since'>, Omit<Move, 'icon' | 'since'>, Omit<Move, 'icon' | 'since'>];
const PARTNER_MOVES: Readonly<Record<string, OfPartner>> = {
    goombella: [
        { id: 'headbonk', title: 'Headbonk', press: ['A Button'], does: 'Just before she hits. Two small blows on one foe.' },
        { id: 'tattle', title: 'Goombella’s Tattle', press: ['A Button'], does: 'As the small cursor is in the middle of the big one. From then on you see that kind’s Heart Points.' },
        { id: 'multibonk', title: 'Multibonk', press: ['A Button', 'A Button', '…'], does: 'She goes on for as long as you keep the time.', cost: '3 FP' },
        { id: 'rally-wink', title: 'Rally Wink', press: ['A Button', 'B Button', '…'], does: 'As shown. Gives Mario a second turn.', cost: '4 FP' },
    ],
    koops: [
        { id: 'shell-toss', title: 'Shell Toss', press: [LEFT, LET_GO], does: 'Hits the front foe on the ground.' },
        { id: 'power-shell', title: 'Power Shell', press: [LEFT, LET_GO], does: 'Runs through everyone on the ground.', cost: '3 FP' },
        { id: 'shell-shield', title: 'Shell Shield', press: ['A Button'], does: 'As the cursor is in the middle. A big shell over Mario takes the next blows.', cost: '4 FP' },
        { id: 'shell-slam', title: 'Shell Slam', press: ['Tilt Control Stick left', 'again and again'], does: 'Through everyone on the ground, whatever their Defense.', cost: '6 FP' },
    ],
    flurrie: [
        { id: 'body-slam', title: 'Body Slam', press: ['Control Stick'], does: 'Bring the two cursors together. She comes down on one foe. Spikes on top hurt her.' },
        { id: 'gale-force', title: 'Gale Force', press: ['Hold A Button', LET_GO], does: 'In time. May blow every foe off the stage, but then they leave no Star Points.', cost: '4 FP' },
        { id: 'lip-lock', title: 'Lip Lock', press: ['A Button'], does: 'Only as it lights up. Takes Heart Points from a foe, whatever its Defense, and gives them to her.', cost: '3 FP' },
        { id: 'dodgy-fog', title: 'Dodgy Fog', press: ['Tilt Control Stick'], does: 'In time. For some turns blows at Mario often miss.', cost: '4 FP' },
    ],
    yoshi: [
        { id: 'ground-pound', title: 'Ground Pound', press: ['R Button', 'again and again'], does: 'Many small blows on one foe: good against those with no Defense, useless against a shell.' },
        { id: 'gulp', title: 'Gulp', press: ['Hold R Button', LET_GO], does: 'As the light comes on. Swallows the front foe and spits it at the next one, whatever their Defense.', cost: '4 FP' },
        { id: 'mini-egg', title: 'Mini-Egg', press: ['A Button'], does: 'As it lights up. Eggs fly at everyone and may shrink them.', cost: '3 FP' },
        { id: 'stampede', title: 'Stampede', press: ['L Button', 'R Button', '…'], does: 'In turn, fast. A whole herd runs over all on the ground.', cost: '6 FP' },
    ],
    vivian: [
        { id: 'shade-fist', title: 'Shade Fist', press: ['The button shown'], does: 'A blow that burns, so the foe goes on losing points.' },
        { id: 'veil', title: 'Veil', press: ['The buttons shown', 'in order'], does: 'She takes Mario into the ground, and nothing touches either of them that round.', cost: '1 FP' },
        { id: 'fiery-jinx', title: 'Fiery Jinx', press: ['The buttons shown', 'in order'], does: 'Burns every foe, whatever their Defense.', cost: '6 FP' },
        { id: 'infatuate', title: 'Infatuate', press: ['A Button'], does: 'The moment a heart shows over a foe. May confuse them all.', cost: '4 FP' },
    ],
    bobbery: [
        { id: 'bomb', title: 'Bobbery’s Bomb', press: ['Hold A Button', LET_GO], does: 'As the last light comes on. A strong blow for the front foe on the ground.' },
        { id: 'bomb-squad', title: 'Bomb Squad', press: ['A Button', 'A Button', 'A Button'], does: 'Each throws a bomb as the cursor points. They go off a turn later.', cost: '3 FP' },
        { id: 'hold-fast', title: 'Hold Fast', press: ['A Button'], does: 'As it lights up. Whoever touches him that round gets a blast.', cost: '4 FP' },
        { id: 'bob-ombast', title: 'Bob-ombast', press: ['A Button', 'again and again'], does: 'Fast. A great blast on every foe.', cost: '9 FP' },
    ],
    'ms-mowz': [
        { id: 'love-slap', title: 'Love Slap', press: ['Control Stick left', 'and right'], does: 'As fast as you can. Takes no notice of Defense.' },
        { id: 'kiss-thief', title: 'Kiss Thief', press: ['A Button'], does: 'Once the gauge is past OK. Takes what a foe carries.', cost: '2 FP' },
        { id: 'tease', title: 'Tease', press: ['Hold A Button', LET_GO], does: 'Just before the gauge runs over. May make every foe dizzy.', cost: '3 FP' },
        { id: 'smooch', title: 'Smooch', press: ['A Button', 'B Button', '…'], does: 'In turn. Gives Mario Heart Points back.', cost: '10 FP' },
    ],
};

/* the second move comes with the partner, so the first rank a move waits for is the third's */
const movesOf = (partner: string): Move[] =>
    (PARTNER_MOVES[partner] ?? []).map((move, i) => ({
        ...move,
        icon: partner,
        since: has(PARTNERS.filter(p => p.id === partner).map(p => rankId(p, Math.max(0, i - 1)))[0] ?? partner),
    }));

export const MAP_READ = past(20);
const STARS: readonly Move[] = [
    { id: 'sweet-treat', title: 'Sweet Treat', press: ['Tilt Control Stick left'], does: 'Throw at the hearts and flowers that come by, and not at the other faces: each gives points back to you both.', cost: '1 Star Power', icon: 'magical-map', since: MAP_READ },
    { id: 'earth-tremor', title: 'Earth Tremor', press: ['A Button', '…'], does: 'As each bar fills. Shakes every foe, whatever their Defense.', cost: '2 Star Power', icon: 'diamond-star', since: past(STAR_TAKEN.diamond) },
    { id: 'clock-out', title: 'Clock Out', press: ['A Button', 'B Button', 'or X Button'], does: 'The one that shows over a foe. May stop them all for some turns.', cost: '2 Star Power', icon: 'emerald-star', since: past(STAR_TAKEN.emerald) },
    { id: 'power-lift', title: 'Power Lift', press: ['Control Stick', 'A Button'], does: 'Press on the good panels, not on the bad ones. You both hit harder and take less for some turns.', cost: '3 Star Power', icon: 'gold-star', since: past(STAR_TAKEN.gold) },
    { id: 'art-attack', title: 'Art Attack', press: ['Control Stick'], does: 'Draw closed rings round the foes, as many as there is time for. Their Defense doesn’t count.', cost: '4 Star Power', icon: 'ruby-star', since: past(STAR_TAKEN.ruby) },
    { id: 'sweet-feast', title: 'Sweet Feast', press: [LEFT], does: 'Far more hearts and flowers come by. He goes on throwing as long as you hold it; keep off the other faces.', cost: '5 Star Power', icon: 'sapphire-star', since: past(STAR_TAKEN.sapphire) },
    { id: 'showstopper', title: 'Showstopper', press: ['The buttons shown', 'in order'], does: 'May finish some foes at once. Those who lead them stay.', cost: '2 Star Power', icon: 'garnet-star', since: past(STAR_TAKEN.garnet) },
    { id: 'supernova', title: 'Supernova', press: ['A Button', 'again and again'], does: 'Fill the gauge as far as it goes. A great blow on every foe, whatever their Defense.', cost: '6 Star Power', icon: 'crystal-star', since: past(STAR_TAKEN.crystal) },
];

/** In the order they come along. */
const JOINED = ['goombella', 'koops', 'flurrie', 'yoshi', 'vivian', 'bobbery', 'ms-mowz'];

export const MARIO_MOVES: ReferenceSection = { id: 'mario-moves', title: 'Mario’s moves', intro: 'What he can do, and how to press it. The moves of the badges are under Badges.', entries: MARIO.map(entry) };
export const PARTNER_MOVES_PAGE: ReferenceSection = { id: 'partner-moves', title: 'Partners’ moves', intro: 'Each has two in a fight from the start and one more with each rank. What X Button does outside a fight is on their own card, under Inventory.', entries: JOINED.flatMap(movesOf).map(entry) };
export const STAR_MOVES: ReferenceSection = { id: 'star-moves', title: 'Star moves', intro: 'Mario’s turn and some Star Power, and no Flower Points. The crowd gives it back.', entries: STARS.map(entry) };
