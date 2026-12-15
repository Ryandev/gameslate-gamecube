import type { ReferenceEntry, ReferenceSection } from '@gameslate/sdk';
import { usesOf } from './item-guide.js';
import { has } from './conditions.js';

/*
 * Ref: the quest screen's songs and pearls as slot sections, then the secrets worth a detour.
 * Our own words. A song's pattern is a game fact: the Wind Waker is swung to a beat (3, 4 or 6
 * to the bar, set with the Control Stick) and each beat is a direction on the C-Stick, or the
 * centre for a beat left still. The sequence names the beats as the sdk's glyphs where it has
 * one (up, down, left, right) and writes "centre" out.
 */

type Beat = 'up' | 'down' | 'left' | 'right' | 'centre';

interface Song {
    id: string;
    title: string;
    beats: Beat[];
    effect: string;
    where: string;
}

/* the Control Stick picks the time: 3/4 as it rests, 4/4 to the left, 6/4 to the right */
const TIME_HOW: Record<number, string> = {
    3: 'In 3/4: leave the Control Stick at rest.',
    4: 'In 4/4: hold the Control Stick left.',
    6: 'In 6/4: hold the Control Stick right.',
};

/* in the quest screen's order: bit i of the save's song byte (items.ts, TWW_SONGS) */
const SONGS: Song[] = [
    {
        id: 'winds-requiem',
        title: 'Wind’s Requiem',
        beats: ['up', 'left', 'right'],
        effect: 'Changes which way the wind blows. Played on a wind crest, it raises a chest.',
        where: 'A stone tablet on a tiny islet behind Dragon Roost Island: take the tunnel to the back coast and swim.',
    },
    {
        id: 'ballad-of-gales',
        title: 'Ballad of Gales',
        beats: ['down', 'right', 'left', 'up'],
        effect: 'Calls a whirlwind that carries you to another island of the sea.',
        where: 'Cyclos, once you shoot him with the Hero’s Bow while his whirlwind has you at sea.',
    },
    {
        id: 'command-melody',
        title: 'Command Melody',
        beats: ['left', 'centre', 'right', 'centre'],
        effect: 'Lets you steer a companion or certain statues yourself.',
        where: 'The Tower of the Gods: a tablet appears after you carry a stone servant to its resting place.',
    },
    {
        id: 'earth-gods-lyric',
        title: 'Earth God’s Lyric',
        beats: ['down', 'down', 'centre', 'right', 'left', 'centre'],
        effect: 'Wakes Medli as the Earth Sage. In the Earth Temple it breaks the tablets marked with music.',
        where: 'The stone seal in Headstone Island’s cave, once the Power Bracelets lift the stone head over it.',
    },
    {
        id: 'wind-gods-aria',
        title: 'Wind God’s Aria',
        beats: ['up', 'up', 'down', 'right', 'left', 'right'],
        effect: 'Wakes Makar as the Wind Sage. In the Wind Temple it breaks the tablets marked with music.',
        where: 'The stone seal in Gale Isle’s cave: walk against the gale in the Iron Boots and smash the wind’s stone head with the Skull Hammer.',
    },
    {
        id: 'song-of-passing',
        title: 'Song of Passing',
        beats: ['right', 'left', 'down'],
        effect: 'Jumps the sky forward to the following day or night.',
        where: 'Tott, the dancer by a gravestone on Windfall Island, once you show him the Wind Waker.',
    },
];

const songEntry = (s: Song): ReferenceEntry => {
    const time = TIME_HOW[s.beats.length];
    if (!time) throw new Error(`wind-waker: ${s.id} has ${s.beats.length} beats, no time for it`);
    return {
        id: s.id,
        title: s.title,
        item: s.id,
        sequence: s.beats,
        notes: [time],
        where: s.where,
        uses: usesOf(s.effect),
    };
};

const PEARL_USE =
    'Set on its goddess’s statue on a Triangle Island; all three bring up the Tower of the Gods';
const pearl = (id: string, title: string, where: string, statue: string): ReferenceEntry => ({
    id,
    title,
    item: id,
    where,
    uses: [PEARL_USE, statue],
});

export const QUEST: ReferenceSection[] = [
    {
        id: 'songs',
        title: 'Songs',
        defaultOpen: true,
        intro: 'Tap a song for its beats. Swing the C-Stick each beat; on a centre beat leave it still.',
        slots: { columns: 6 },
        entries: SONGS.map(songEntry),
    },
    {
        id: 'pearls',
        title: 'Goddess Pearls',
        defaultOpen: true,
        slots: { columns: 3 },
        entries: [
            pearl(
                'nayrus-pearl',
                'Nayru’s Pearl',
                'Jabun, the water spirit, in a sea cave behind Outset Island; blast open its stone door first.',
                'Its statue stands on Southern Triangle Island',
            ),
            pearl(
                'dins-pearl',
                'Din’s Pearl',
                'Prince Komali, after Gohma is beaten in Dragon Roost Cavern.',
                'Its statue stands on Northern Triangle Island',
            ),
            pearl(
                'farores-pearl',
                'Farore’s Pearl',
                'The Great Deku Tree, after Makar is rescued from the Forbidden Woods.',
                'Its statue stands on Eastern Triangle Island',
            ),
        ],
    },
];

const secrets: ReferenceEntry[] = [
    {
        id: 'great-fairies',
        title: 'Great Fairies',
        summary: 'Seven fairies enlarge your wallet, bomb bag, quiver and magic meter.',
        rows: [
            {
                label: 'Wallets',
                detail: 'Outset Island (bomb the boulder in the woods up the hill; glide over the broken bridge with the Deku Leaf) and Northern Fairy Island. Whichever you reach first gives the first upgrade, the other the second.',
            },
            {
                label: 'Bomb bag',
                detail: 'Eastern Fairy Island (bomb the rock blocking it) and Southern Fairy Island.',
            },
            {
                label: 'Quiver',
                detail: 'Western Fairy Island and Thorned Fairy Island. Both need the Skull Hammer on the stakes nearby.',
            },
            {
                label: 'Magic',
                detail: 'Two-Eye Reef: the fairy was swallowed by a Big Octo, so beat it to free her.',
            },
        ],
    },
    {
        id: 'fairy-queen',
        title: 'The Fairy Queen',
        summary: 'Fire and Ice Arrows, once Aryll is rescued.',
        notes: ['Within the Mother and Child Isles, behind a wall of rock; the Ballad of Gales is the only way in.'],
        needs: ['ballad-of-gales', 'bow'],
        done: { any: [has('magic-arrows'), has('light-arrows')] },
    },
    {
        id: 'triforce-charts',
        title: 'Triforce Charts',
        summary: 'Eight charts, each read by Tingle for a fee, point to a shard.',
        rows: [
            {
                label: 'Islet of Steel',
                detail: 'Blow up the warship at the entrance, sail in, and play the Wind’s Requiem at the top.',
            },
            {
                label: 'Private Oasis',
                detail: 'Once Mrs. Marie gives you the Cabana Deed: put out the fireplace with the Grappling Hook and drop into the maze below.',
            },
            {
                label: 'Bird’s Peak Rock',
                detail: 'Wear a Hyoi Pear to fly as a seagull and strike the crystal switches.',
            },
            {
                label: 'Ghost Ship',
                detail: 'It sails at night, in a different place with each moon phase. Its chart, from the warp maze on Diamond Steppe Island, lets you board.',
            },
            {
                label: 'Needle Rock Isle',
                detail: 'Sink the golden gunboat northwest of the island and salvage its chest.',
            },
            { label: 'Outset Island', detail: 'In the Savage Labyrinth, after the thirtieth fight.' },
            {
                label: 'Stone Watcher Island',
                detail: 'Lift the stone head with the Power Bracelets and clear the battle dungeon inside.',
            },
            { label: 'Overlook Island', detail: 'Hookshot up the rock and clear the battle dungeon inside.' },
        ],
    },
    {
        id: 'savage-labyrinth',
        title: 'Savage Labyrinth',
        summary:
            'A long run of fights under Outset Island, with a Triforce Chart partway down.',
        notes: [
            'Float over on the Deku Leaf to a remote clifftop, lift the big stone head there with the Power Bracelets and drop into the hole. Clear a floor’s enemies, then drop to the next. A rest floor comes after every ten fights, and you can leave there. The chart’s chest is after the thirtieth fight. A Piece of Heart waits in the chest at the bottom.',
        ],
        needs: ['power-bracelets'],
    },
    {
        id: 'joy-pendants',
        title: 'Joy Pendants',
        summary:
            'Mrs. Marie at Windfall’s school wants them: a first batch earns the Cabana Deed, a second the Hero’s Charm.',
        notes: [
            'Every Bokoblin carries one: steal it with the Grappling Hook. Some dungeon chests and pots hold them too.',
        ],
        done: has('heros-charm'),
    },
    {
        id: 'nintendo-gallery',
        title: 'Nintendo Gallery',
        summary:
            'A sculptor turns a colour pictograph into a figurine, ready the next day.',
        notes: [
            'On a tall island next to Forest Haven; a seagull (Hyoi Pear) flies into the switch that opens it. Only colour pictographs are taken, so you need the Deluxe Picto Box. Skip the wait with the Song of Passing.',
        ],
        needs: ['deluxe-picto-box'],
    },
];

/* items live on their inventory slots (ITEM_GUIDE); Ref keeps the quest screen and the secrets */
export const REFERENCE: ReferenceSection[] = [
    ...QUEST,
    {
        id: 'secrets',
        title: 'Secrets',
        intro: 'Optional, but worth the detour. Tap one for where it is.',
        entries: secrets,
    },
];
