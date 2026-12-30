import { guardNotNull, type Condition, type ReferenceEntry } from '@mabelguide/sdk';
import { RE4_KEYS, RE4_WEAPONS } from '../items.js';
import { anyOf, beenIn, chaptersBehind, FROM_THE_START, holds } from '../marks.js';

/*
 * What each gun is for and what the merchant's last tune-up of it does, in our own words. No price and
 * no figure: the merchant shows his own. A gun is named once it is held, or once a merchant has it.
 */

interface WeaponNotes {
    readonly summary: string;
    /** the merchant's last tune-up of all, once the others are done */
    readonly last: string;
    readonly where: string;
    /** a merchant has it once this many chapters are behind; none: never told before it is held */
    readonly soldAfter?: number;
    /** a plain word for a gun, which other texts say from the start */
    readonly plain?: true;
}

const NO_LAST = 'None: it has no last tune-up.';

const NOTES: Readonly<Record<string, WeaponNotes>> = {
    handgun: { summary: 'The one you start with. Cheap to tune, and good for heads and knees all game.', last: 'A shot to the head kills at once far more often.', where: 'In hand from the start.', plain: true },
    punisher: { summary: 'Its shots go through one man into the next. Weak alone, good into a crowd.', last: 'A shot goes through more of them.', where: 'Free from a merchant for ten blue medallions; all fifteen earn a better one.', soldAfter: 2 },
    red9: { summary: 'The hardest hitting handgun, with a small magazine and a slow reload. Its stock, sold apart, holds it steady.', last: 'More power.', where: 'A merchant sells it from chapter 2-1.', soldAfter: 3 },
    blacktail: { summary: 'Quick, steady and good at everything. It takes no stock.', last: 'More power.', where: 'A merchant sells it from chapter 3-1.', soldAfter: 6 },
    matilda: { summary: 'Fires three at a time and empties fast.', last: NO_LAST, where: 'A merchant sells it once the game has been finished.' },
    'broken-butterfly': { summary: 'A magnum: slow, loud, and what a big enemy deserves. Save its bullets for those.', last: 'Far more power.', where: 'Free, in the locked house by the castle’s garden, once Ashley can lift the latch. A merchant sells it from chapter 3-1.', soldAfter: 6 },
    killer7: { summary: 'A magnum with more shots and a quicker reload than the first one sold.', last: NO_LAST, where: 'A merchant sells it on the island.', soldAfter: 14 },
    handcannon: { summary: 'Nothing in the game hits harder.', last: 'It never needs a bullet again.', where: 'Won in The Mercenaries.' },
    shotgun: { summary: 'Knocks a crowd flat when they are close. The one to have out in a narrow place.', last: 'More power.', where: 'Free, on the wall upstairs in the village house.', plain: true },
    'riot-gun': { summary: 'A better shotgun: it keeps its force further off.', last: 'More power.', where: 'A merchant sells it from chapter 3-1.', soldAfter: 6 },
    striker: { summary: 'The widest spread and the quickest fire of the shotguns. Weak at a distance.', last: 'It holds a hundred shells.', where: 'A merchant sells it at the bottom of the castle’s pit.', soldAfter: 10 },
    rifle: { summary: 'One hard shot at a time, for crews and archers far off. A scope is sold apart.', last: 'More power.', where: 'A merchant sells it from chapter 1-2.', plain: true },
    'rifle-semi-auto': { summary: 'Shoots again without lowering the rifle. Takes the infrared scope as the other does.', last: 'It fires faster.', where: 'A merchant sells it from chapter 3-1.', soldAfter: 6 },
    tmp: { summary: 'Small bullets, very many of them: good for keeping a crowd off balance. Its stock steadies it.', last: 'More power.', where: 'A merchant sells it from chapter 1-2.', plain: true },
    'chicago-typewriter': { summary: 'Hits like a shotgun, fires like a machine gun, never runs dry.', last: NO_LAST, where: 'For sale once Assignment Ada is finished.' },
    'mine-thrower': { summary: 'Its darts stick, blink and blow up a moment later. Stand well back.', last: 'Its darts look for a target, and the blast is wider.', where: 'A merchant sells it from chapter 3-1.', soldAfter: 6 },
    'rocket-launcher': { summary: 'One shot, then it’s gone, and few things live through it.', last: NO_LAST, where: 'Free, in a glass case in the castle’s red halls. Merchants sell more.', soldAfter: 1 },
};

/** When a gun may be named: a plain one always, the rest once held or sold. */
export function weaponTold(id: string): Condition {
    const notes = NOTES[id];
    guardNotNull(notes, () => `nothing is written of ${id}`);
    if (notes.plain) return FROM_THE_START;
    return notes.soldAfter === undefined ? holds(id) : anyOf(holds(id), chaptersBehind(notes.soldAfter));
}

const entryOf = (id: string, name: string, notes: WeaponNotes): ReferenceEntry => ({
    id: `gun-${id}`,
    item: id,
    title: name,
    summary: notes.summary,
    where: notes.where,
    rows: [{ label: 'Last tune-up', detail: notes.last }],
    ...(notes.plain ? {} : { revealWhen: weaponTold(id) }),
});

export const WEAPONS: readonly ReferenceEntry[] = RE4_WEAPONS.flatMap(({ id, name }) => {
    const notes = NOTES[id];
    return notes ? [entryOf(id, name, notes)] : [];
});

/* where each thing goes, told on its own slot once it is held */
const KEY_USES: Readonly<Record<string, string>> = {
    'emblem-right-half': 'One half of the emblem for the valley’s iron gate. Fit the other half to it.',
    'emblem-left-half': 'One half of the emblem for the valley’s iron gate. Fit the other half to it.',
    'hexagonal-emblem': 'Goes beside the iron gate under the tower in the valley.',
    'insignia-key': 'Opens the crested door in the village, near the tower.',
    'round-insignia': 'Goes in the church door.',
    'camp-key': 'Opens the last door of the left-hand path.',
    'old-key': 'Opens the last door of the right-hand path.',
    'false-eye': 'Hold it up to the gate on the hill above the cable cars.',
    'platinum-sword': 'Goes in the plaque of its own colour, in the house behind the ramparts.',
    'golden-sword': 'Goes in the plaque of its own colour, in the house behind the ramparts.',
    'castle-gate-key': 'Opens the big gate of the audience hall.',
    'prison-key': 'Opens the dungeon off the castle hall.',
    'gallery-key': 'Opens the door on the gallery’s upper floor.',
    'goat-ornament': 'One of three for the altar in the castle hall. Keep it.',
    'moonstone-right-half': 'Half of the stone for the door past the hedge maze. Fit the other half to it.',
    'moonstone-left-half': 'Half of the stone for the door past the hedge maze. Fit the other half to it.',
    'blue-moonstone': 'Goes in the door past the hedge maze.',
    'stone-tablet': 'The last piece of the picture of tiles, behind the library.',
    'salazar-family-insignia': 'Goes in the dial behind the library’s blue door.',
    'serpent-ornament': 'One of three for the altar in the castle hall. Keep it.',
    'lion-ornament': 'One of three for the altar in the castle hall.',
    'queens-grail': 'Goes to the queen’s statue in the hall of two statues.',
    'kings-grail': 'Goes to the king’s statue in the hall of two statues.',
    dynamite: 'Goes on the rock that blocks the mine. Stand back.',
    'key-to-the-mine': 'Opens the door at the back of the ruins.',
    'stone-of-sacrifice': 'Goes in the door with the lion, at the camp above the mine.',
    'freezer-card-key': 'Opens the freezer, off the laboratory corridors.',
    'waste-disposal-card-key': 'Opens the back door of the laboratory corridors.',
    'storage-room-card-key': 'Opens the cell.',
    'piece-of-the-holy-beast-panther': 'One of three for the great door in the ruins.',
    'piece-of-the-holy-beast-eagle': 'One of three for the great door in the ruins.',
    'piece-of-the-holy-beast-serpent': 'One of three for the great door in the ruins.',
    'emergency-lock-card-key': 'Goes in the reader by the prison yard’s last gate.',
    'jet-ski-key': 'Starts the jet-ski in the sea cave.',
};

/* on the slot of a gun he holds, so nothing is left to hold back */
export const weaponGuide = (): ReferenceEntry[] =>
    WEAPONS.map(({ id, title, item, summary, rows }) => ({ id: id.replace('gun-', 'about-'), title, ...(item ? { item } : {}), ...(summary ? { summary } : {}), ...(rows ? { rows } : {}) }));
export const keyGuide = (): ReferenceEntry[] => RE4_KEYS.map(({ id, name }) => ({ id: `about-${id}`, item: id, title: name, summary: KEY_USES[id] ?? '' }));

/** The first place that sells anything. */
export const FIRST_MERCHANT = beenIn(0x104);
