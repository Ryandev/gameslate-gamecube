import { guardNotNull, type Catalogue, type ReferenceEntry, type ReferenceSection } from '@mabelguide/sdk';
import { flagSet } from '../flags.js';
import { BADGES, costOf } from '../items.js';
import { FOES } from './foes.js';
import { WHO_IS_WHO } from './people.js';
import { MAP_READ, MARIO_MOVES, PARTNER_MOVES_PAGE, STAR_MOVES } from './moves.js';
import { ON_SCREEN } from './screen.js';
import { past, STAR_TAKEN } from './story.js';
import { BEFORE, TALE } from './tale.js';
import { WAYS_ON } from './ways-on.js';

/* The Ref page: the buttons, how the game works and what the badges do, in our own words. */

const CONTROLS: ReferenceEntry = {
    id: 'controls',
    title: 'The controller',
    rows: [
        { label: 'Control Stick', detail: 'Walk, or push it all the way to run.', buttons: ['stick'], short: 'Walk and run' },
        { label: 'A', detail: 'Jump, talk, read and open. In a fight it times your blows and guards.', buttons: ['A'], short: 'Jump, talk, open' },
        { label: 'B', detail: 'Swing the hammer. In a fight it counters an enemy’s blow if you press it at the last moment.', buttons: ['B'], short: 'Hammer' },
        { label: 'X Button', detail: 'What your partner can do here: tell you about a place, throw a shell, blow, carry you, hide you, explode or sniff.', buttons: ['X'], short: 'Use your partner' },
        { label: 'Y Button, on a marked panel', detail: 'Become a plane or a boat, once you have learned it.', buttons: ['Y'], when: ['at the right spot'], short: 'Plane or boat' },
        { label: 'R', detail: 'Hold it to turn sideways, once you have learned it. Hold it and turn the stick to roll into a tube.', buttons: ['R'], when: ['held'], short: 'Turn sideways, roll up' },
        { label: 'Z Button', detail: 'Shows your points for a moment.', buttons: ['Z'], short: 'Show your points' },
        { label: 'Control Pad', detail: 'Goes straight to one page of the menu: left for partners, up for things, right for badges, down for the journal.', buttons: ['dpad'], short: 'Menu pages' },
        { label: 'START', detail: 'Opens the menu.', buttons: ['start'], short: 'Menu' },
    ],
};

const HOW: readonly ReferenceEntry[] = [
    CONTROLS,
    { id: 'first-blow', title: 'Who strikes first', summary: 'Jump on a foe or hit it with the hammer before it touches you, and you get a free blow at the front one before the fight begins. If it runs into you, it may get the free blow. Never open with a jump on something spiky.' },
    { id: 'blows', title: 'Timing your blows', summary: 'Every move has its own trick with the buttons, shown as you choose it. Do it right for more damage. A second press at just the right moment, which nothing tells you, pleases the crowd as well.' },
    { id: 'guard', title: 'Guarding', summary: 'Press A as a blow lands to take one point less. Press B a little later still and you take nothing, and hurt the one who hit you; but that window is much shorter.' },
    { id: 'partner-turn', title: 'Two turns a round', summary: 'You and your partner each act once a round, in the order you like: Z swaps the two before either has moved. Whoever stands in front is hit more often. Swapping one partner for another costs a turn unless a badge says otherwise.' },
    { id: 'crowd', title: 'The crowd and Star Power', summary: 'Star Power pays for the moves of the Crystal Stars. It comes back as the crowd likes what you do: good timing, or the Appeal command, which spends a turn on it. Look out for the ones who throw things, and press X to stop them.', revealWhen: past(STAR_TAKEN.diamond) },
    { id: 'level-up', title: 'Going up a level', summary: 'A hundred Star Points make a level. Each time you choose one: 5 more Heart Points, 5 more Flower Points or 3 more Badge Points. Weak foes give fewer points as you grow, and in the end none.' },
    { id: 'badges-how', title: 'Wearing badges', summary: 'Each badge takes some Badge Points while you wear it. Swap them in the menu whenever you like, as long as they fit: nothing is used up.' },
    { id: 'partner-ranks', title: 'Making a partner stronger', summary: 'Three Shine Sprites raise a partner’s rank once: more Heart Points, stronger blows and a new move. Merlon does it, in his house on Rogueport’s east side. The second rank waits until you hold the Ultra Stone.' },
    { id: 'star-pieces-how', title: 'What Star Pieces buy', summary: 'Dazzle, in the town under Rogueport, trades badges for them. Many lie under loose floor panels: a hard landing or a hammer blow near one flips it.' },
    { id: 'cooking', title: 'Cooking', summary: 'Once she has let you through to the west side, Zess T. cooks one thing you bring her, and two together when she has her Cookbook. The list of dishes is under Missions.', revealWhen: { any: [flagSet(1188), past(122)] } },
    { id: 'hints', title: 'When you are stuck', summary: 'Goombella tells you about any room, and in a fight her Tattle shows a foe’s Heart Points for good. Merluvlee, in the town under Rogueport, sells hints about what is still hidden.' },
];

/* The badges that share a sentence do one thing to Mario and the same to his partner. */
const EFFECTS: Readonly<Record<string, string>> = {
    'power-jump': 'A jump on one foe that hits much harder.',
    multibounce: 'Bounce over the whole row, as long as you keep the timing.',
    'power-bounce': 'Keep bouncing on one foe until you miss the beat; each bounce does less.',
    'tornado-jump': 'Jump on one foe, and a good finish hurts everything in the air.',
    'shrink-stomp': 'A jump that may shrink a foe, so that it hits for less.',
    'sleepy-stomp': 'A jump that may send a foe to sleep.',
    'soft-stomp': 'A jump that may lower a foe’s Defense for a while.',
    'power-smash': 'A hammer blow on the front foe that hits much harder.',
    'quake-hammer': 'Shakes everything on the ground a little, and tips shells over.',
    'hammer-throw': 'Throws the hammer at any foe you like.',
    'piercing-blow': 'A hammer blow that takes no notice of Defense.',
    'head-rattle': 'A hammer blow that may confuse a foe.',
    'fire-drive': 'Sends fire along the ground through the whole row, and burns.',
    'ice-smash': 'A hammer blow that may freeze a foe where it stands.',
    'double-dip': 'Use two things in one turn.',
    charge: 'Adds a move that saves strength up for the next blow.',
    'super-appeal': 'Appealing to the crowd gives more Star Power.',
    'power-plus': 'Jumps and hammer do 1 more.',
    'p-up-d-down': 'Blows do 1 more, and you take 1 more.',
    'all-or-nothing': 'Good timing does 1 more; bad timing does nothing at all.',
    'mega-rush': 'Blows do 5 more with a single Heart Point left.',
    'power-rush': 'Blows do 2 more with 5 Heart Points or fewer left.',
    'p-down-d-up': 'Blows do 1 less, and you take 1 less.',
    'last-stand': 'Halves what you take with 5 Heart Points or fewer left.',
    'defend-plus': 'Takes 1 off every blow.',
    'damage-dodge': 'A timed guard takes 1 more off.',
    'hp-plus': '5 more Heart Points.',
    'fp-plus': '5 more Flower Points.',
    'flower-saver': 'Every move costs 1 Flower Point less.',
    'ice-power': 'Jump on fiery foes without a burn.',
    'spike-shield': 'Jump on spiky foes without harm.',
    'feeling-fine': 'Poison, dizziness and the like don’t take hold.',
    'zap-tap': 'Whoever touches Mario in a fight gets a shock.',
    'double-pain': 'Mario takes twice the damage. For those who want it hard.',
    jumpman: 'Jumps do 1 more, but the hammer is gone.',
    hammerman: 'The hammer does 1 more, but jumping is gone.',
    'return-postage': 'Who hits Mario directly takes half of it back.',
    'happy-heart': 'A Heart Point comes back now and then during a fight.',
    'happy-flower': 'A Flower Point comes back now and then during a fight.',
    'hp-drain': 'Blows do 1 less, and each gives back 1 Heart Point.',
    'fp-drain': 'Blows do 1 less, and each gives back 1 Flower Point.',
    'close-call': 'With 5 Heart Points or fewer left, some blows miss.',
    'pretty-lucky': 'Now and then a blow misses.',
    'lucky-day': 'Blows miss quite often.',
    refund: 'Some coins come back when you use a thing in a fight.',
    'pity-flower': 'Being hit sometimes gives a Flower Point.',
    'quick-change': 'Swap partners, and the new one can still act.',
    peekaboo: 'Shows every foe’s Heart Points.',
    'timing-tutor': 'Shows when to press for the moves that please the crowd.',
    'heart-finder': 'Fights leave more hearts behind.',
    'flower-finder': 'Fights leave more flowers behind.',
    'money-money': 'Fights leave more coins behind.',
    'item-hog': 'Foes drop their things more often.',
    'chill-out': 'No foe ever gets the free blow.',
    'first-attack': 'Beat a weak foe on the spot with your first blow, with no fight.',
    'bump-attack': 'Beat a weak foe on the spot by walking into it.',
    'slow-go': 'Mario can only walk.',
    simplifier: 'Timing gets easier, and gives less Star Power.',
    unsimplifier: 'Timing gets harder, and gives more Star Power.',
    'lucky-start': 'Each fight starts with something good.',
    'l-emblem': 'Dresses Mario as Luigi.',
    'w-emblem': 'Dresses Mario as Wario.',
    'triple-dip': 'Use three things in one turn.',
};
const FOR_PARTNER = /-p$/;
const ATTACK_FX = /^attack-fx-/;

export function effectOf(id: string): string {
    if (ATTACK_FX.test(id)) return 'Another sound when Mario’s blows land.';
    const own = Object.hasOwn(EFFECTS, id) ? EFFECTS[id] : undefined;
    if (own !== undefined) return own;
    const same = EFFECTS[id.replace(FOR_PARTNER, '')];
    guardNotNull(same, `nothing says what ${id} does`);
    return `For your partner. ${same}`;
}

export const badgeEntry = (prefix: string) => (b: (typeof BADGES)[number]): ReferenceEntry => ({
    id: `${prefix}${b.id}`,
    title: b.name,
    badge: `${costOf(b)} BP`,
    item: b.id,
    summary: effectOf(b.id),
});

export const HOW_TO_PLAY: ReferenceSection = { id: 'how_to_play', title: 'How to play', pad: 'gamecube', entries: [...HOW] };
export const BADGE_BOOK: ReferenceSection = { id: 'badge-book', title: 'Badges', intro: 'What each badge does, and the Badge Points it takes to wear.', entries: BADGES.map(badgeEntry('badge-')) };

export const REFERENCE: readonly ReferenceSection[] = [BEFORE, TALE, WHO_IS_WHO, HOW_TO_PLAY, MARIO_MOVES, PARTNER_MOVES_PAGE, STAR_MOVES, WAYS_ON, BADGE_BOOK];

export const MANUAL: NonNullable<Catalogue['manual']> = {
    sections: [
        { id: 'story', kind: 'story', title: 'Story', ref: BEFORE.id, soFar: TALE.id },
        { id: 'people', kind: 'people', title: 'People', ref: WHO_IS_WHO.id },
        { id: 'play', kind: 'controls', title: 'How to play', ref: HOW_TO_PLAY.id },
        ON_SCREEN,
        { id: 'badges', kind: 'items', title: 'Badges', ref: BADGE_BOOK.id },
        { id: 'enemies', kind: 'bestiary', title: 'Enemies', ref: FOES.id },
        { id: 'mario-moves', kind: 'moves', title: 'Mario’s moves', ref: MARIO_MOVES.id },
        { id: 'partner-moves', kind: 'moves', title: 'Partners’ moves', ref: PARTNER_MOVES_PAGE.id },
        { id: 'star-moves', kind: 'moves', title: 'Star moves', ref: STAR_MOVES.id, revealWhen: MAP_READ },
        { id: 'ways-on', kind: 'obstacles', title: 'What is in the way', ref: WAYS_ON.id },
    ],
};
