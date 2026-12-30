import { guard, guardNotNull, type CatalogueMission, type Condition, type MissionSection, type RowPin } from '@mabelguide/sdk';
import { LENZO_PICTURES_DONE, PENDANT_GIVEN } from '../events.js';
import { TWW_TRIFORCE_SHARDS } from '../items.js';
import {
    ALL_PEARLS,
    ALL_SHARDS,
    BATON_HELD,
    BOSS_BEATEN,
    DINS_PEARL_TOLD,
    FARORES_PEARL_TOLD,
    FIRE_AND_ICE_HELD,
    held,
    MASTER_SWORD_HELD,
    NAYRUS_PEARL_TOLD,
    SAGES_DONE,
    SWORD_HALF_POWER_OR_MORE,
    TRIFORCE_QUEST_STARTED,
} from './conditions.js';
import { DEED_GIVEN, PENDANT_FOUND, SIDE_PINS, THREE_GOODS, WINDFALL_SEEN } from './side-spots.js';
import { shardStepId, spotPinId, UNMARKED_STEPS } from './step-spots.js';
import { SHARDS } from './triforce.js';
import { walkthrough } from './walkthrough.js';

/*
 * The main quest and the side quests, each done by what the save holds: an item, a song, a pearl,
 * a count, a boss beaten, or the sword's power. A quest whose end leaves no mark the pack reads
 * isn't here as a mission (the last boss): the walkthrough carries it, untracked. Our own words.
 * Always-shown text names places, never a boss or a story twist (TWW-48): a step is "Clear
 * Dragon Roost Cavern", not the boss that clears it. A quest the story hasn't set yet is held
 * back by its `revealWhen` until it is (TWW-49), and a section's heading, drawn whatever its
 * quests show, names a place no gate holds back, or the section carries the gate itself: the
 * Master Sword's is the tower's, held back until the pearls, the shards' and the Light Arrows'
 * the sea's (the last tower is its chapter's title, held back with the shards, so
 * `spoilerProblems` refuses it as a heading).
 */

/** Show on map for a quest: the walkthrough's steps `from` to `to`, the first still to do
 * (TWW-71) that has a mark. Each has a pin of its own at the step's spot: the step's is drawn only while Next is it. */
function stepsOnMap(from: string, to: string): RowPin[] {
    const all = walkthrough.chapters.flatMap(c => c.steps);
    const [first, last] = [all.findIndex(s => s.id === from), all.findIndex(s => s.id === to)];
    guard(first >= 0 && last >= first, `wind-waker: no steps from ${from} to ${to}`);
    return all.slice(first, last + 1).filter(s => !UNMARKED_STEPS.has(s.id)).map(({ id, done, locationId }) => {
        guardNotNull(done, `wind-waker: step ${id} has no done`);
        guardNotNull(locationId, `wind-waker: step ${id} has no place`);
        return { when: { not: done }, pinId: spotPinId(id), locationId };
    });
}

const pearl = (id: string, title: string, where: string, revealWhen: Condition, firstStep: string, steps: CatalogueMission['steps']) => ({
    id,
    title,
    revealWhen,
    group: 'main' as const,
    section: 'Goddess Pearls',
    location: where,
    done: held(id),
    steps,
    pins: stepsOnMap(firstStep, id.replace('-', '_')),
    ask: `How do I get ${title} from where I am now?`,
});

const step = (id: string, label: string) => ({ id, label, done: held(id) });

export const missionSections: MissionSection[] = [
    {
        section: 'Goddess Pearls',
        /* drawn from the start, so it names nothing the pearls lead to (the tower's chapter waits for them) */
        note: 'Three pearls, one from each spirit of the sea.',
    },
    /* the heading names the tower the pearls call up: below level 3 the section waits for them
     * (TWW-49; the maintainer, 2026-12-17, "1, hide both until the pearls") */
    { section: 'Tower of the Gods', revealWhen: ALL_PEARLS },
];

export const missions: CatalogueMission[] = [
    pearl('dins-pearl', 'Din’s Pearl', 'Dragon Roost Island', DINS_PEARL_TOLD, 'wind_waker', [
        step('wind-waker', 'Wind Waker'),
        step('winds-requiem', 'Wind’s Requiem'),
        step('grappling-hook', 'Grappling Hook (Dragon Roost Cavern)'),
        { id: 'gohma', label: 'Clear Dragon Roost Cavern', done: BOSS_BEATEN.gohma },
    ]),
    pearl('farores-pearl', 'Farore’s Pearl', 'Forest Haven', FARORES_PEARL_TOLD, 'deku_leaf', [
        step('deku-leaf', 'Deku Leaf'),
        step('boomerang', 'Boomerang (Forbidden Woods)'),
        { id: 'kalle-demos', label: 'Clear the Forbidden Woods', done: BOSS_BEATEN.kalleDemos },
    ]),
    pearl('nayrus-pearl', 'Nayru’s Pearl', 'Outset Island', NAYRUS_PEARL_TOLD, 'greatfish_isle', [
        step('bombs', 'Bombs (Tetra’s ship)'),
    ]),
    {
        id: 'master-sword',
        title: 'The Master Sword',
        group: 'main',
        section: 'Tower of the Gods',
        location: 'Tower of the Gods',
        done: held('master-sword'),
        /* reached with the tower: no pearls count, which would reach it with the first pearl, and
         * it opens with them too (its section waits for them below level 3, SPOILERS-29) */
        availableWhen: ALL_PEARLS,
        revealWhen: ALL_PEARLS,
        steps: [
            { id: 'pearls', label: 'All three pearls', done: ALL_PEARLS },
            step('command-melody', 'Command Melody'),
            { id: 'bow', label: 'Hero’s Bow', done: held('bow') },
            { id: 'gohdan', label: 'Clear the Tower of the Gods', done: BOSS_BEATEN.gohdan },
            step('master-sword', 'Draw the sword from its pedestal'),
        ],
        pins: stepsOnMap('place_dins_pearl', 'master_sword'),
        ask: 'How do I clear the Tower of the Gods, then reach the Master Sword from here?',
    },
    {
        id: 'sages',
        title: 'The Earth and Wind Temples',
        group: 'main',
        section: 'The Two Temples',
        location: 'Headstone Island and Gale Isle',
        done: SAGES_DONE,
        /* named with its chapters, so its button opens a pin that has its name (TWW-71) */
        revealWhen: MASTER_SWORD_HELD,
        steps: [
            step('power-bracelets', 'Power Bracelets (Fire Mountain)'),
            step('earth-gods-lyric', 'Earth God’s Lyric'),
            step('mirror-shield', 'Mirror Shield (Earth Temple)'),
            { id: 'jalhalla', label: 'Clear the Earth Temple', done: BOSS_BEATEN.jalhalla },
            step('iron-boots', 'Iron Boots (Ice Ring Isle)'),
            step('wind-gods-aria', 'Wind God’s Aria'),
            step('hookshot', 'Hookshot (Wind Temple)'),
            { id: 'molgera', label: 'Clear the Wind Temple', done: BOSS_BEATEN.molgera },
            { id: 'one-sage', label: 'The sword half woken', done: SWORD_HALF_POWER_OR_MORE },
        ],
        pins: stepsOnMap('power_bracelets', 'molgera'),
        ask: 'Which of the Earth and Wind Temples should I do next, and how do I reach it from here?',
    },
    {
        id: 'triforce',
        title: 'The Triforce of Courage',
        group: 'main',
        section: 'The Great Sea',
        location: 'The Great Sea',
        done: ALL_SHARDS,
        revealWhen: TRIFORCE_QUEST_STARTED,
        progress: { counter: 'triforceShards', target: TWW_TRIFORCE_SHARDS },
        pins: stepsOnMap('bigger_wallet', shardStepId(SHARDS.length)),
        ask: 'Which Triforce shard is easiest to get next from here, and what do I need for it?',
    },
    {
        id: 'light-arrows',
        title: 'The Light Arrows',
        group: 'main',
        /* the last tower's own name is its chapter's, held back with the shards: the sea's heading names none */
        section: 'The Great Sea',
        location: 'The last tower',
        done: held('light-arrows'),
        revealWhen: ALL_SHARDS,
        steps: [{ id: 'shards', label: 'All eight Triforce shards', done: ALL_SHARDS }],
        pins: stepsOnMap('castle_basement', 'light_arrows'),
        ask: 'How do I get through the last tower from here?',
    },
    {
        id: 'fire-and-ice-arrows',
        title: 'Fire and Ice Arrows',
        group: 'side',
        location: 'Mother and Child Isles',
        done: FIRE_AND_ICE_HELD,
        steps: [
            step('ballad-of-gales', 'Cyclos’s Ballad of Gales'),
            { id: 'bow', label: 'Hero’s Bow', done: held('bow') },
            { id: 'sister', label: 'Your sister, freed from the Forsaken Fortress', done: BOSS_BEATEN.helmarocKing },
        ],
        pins: SIDE_PINS['fire-and-ice-arrows'],
        ask: 'How do I reach the Fairy Queen from here?',
    },
    {
        id: 'song-of-passing',
        title: 'Song of Passing',
        group: 'side',
        location: 'Windfall Island',
        done: held('song-of-passing'),
        /* the song's own gate in Ref: its name is the quest's */
        revealWhen: BATON_HELD,
        steps: [step('wind-waker', 'Wind Waker')],
        pins: SIDE_PINS['song-of-passing'],
        ask: 'How do I learn the Song of Passing?',
    },
    {
        id: 'tingle-tuner',
        title: 'Free Tingle',
        group: 'side',
        location: 'Windfall Island',
        done: held('tingle-tuner'),
        revealWhen: WINDFALL_SEEN,
        steps: [step('picto-box', 'Picto Box (the jail’s tunnel)')],
        pins: SIDE_PINS['tingle-tuner'],
        ask: 'How do I get Tingle out of jail and what does he give me?',
    },
    {
        id: 'deluxe-picto-box',
        title: 'Lenzo’s assistant',
        group: 'side',
        location: 'Windfall Island',
        done: held('deluxe-picto-box'),
        revealWhen: WINDFALL_SEEN,
        steps: [
            step('picto-box', 'Picto Box (Windfall’s jail)'),
            { id: 'pictures', label: 'The three pictures Lenzo asks for, at his house', done: { any: [LENZO_PICTURES_DONE, held('deluxe-picto-box')] } },
            { id: 'firefly', label: 'A bottled Forest Firefly for Lenzo, from Forest Haven', done: held('deluxe-picto-box') },
        ],
        pins: SIDE_PINS['deluxe-picto-box'],
        ask: 'What pictures does Lenzo want for the colour Picto Box?',
    },
    {
        id: 'magic-armor',
        title: 'Magic Armor',
        group: 'side',
        location: 'Windfall Island',
        done: held('magic-armor'),
        steps: [
            step('delivery-bag', 'Delivery Bag'),
            { id: 'goods', label: 'Three sorts of goods for Zunari’s shop', done: THREE_GOODS },
        ],
        detail: 'Zunari’s flower swaps for another with the trader on Bomb Island, and that one with the trader on Greatfish Isle.',
        pins: SIDE_PINS['magic-armor'],
        ask: 'What does Zunari want before he hands over the Magic Armor?',
    },
    {
        id: 'heros-charm',
        title: 'Hero’s Charm',
        group: 'side',
        location: 'Windfall Island',
        done: held('heros-charm'),
        revealWhen: PENDANT_FOUND,
        steps: [
            { id: 'first-pendant', label: 'A Joy Pendant for Mrs. Marie, at the school', done: PENDANT_GIVEN },
            { id: 'cabana-deed', label: '20 more, all at once: 21 so far (Cabana Deed)', done: DEED_GIVEN },
            { id: 'charm', label: '40 in all', done: held('heros-charm') },
        ],
        pins: SIDE_PINS['heros-charm'],
        ask: 'Where can I find more Joy Pendants for Mrs. Marie?',
    },
];
