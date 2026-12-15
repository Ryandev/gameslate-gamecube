import type { ReferenceEntry, ReferenceSection } from '@gameslate/sdk';
import { usesOf } from './item-guide.js';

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
        effect: 'Turns the wind to blow the way you face. Played on a wind crest, it raises a chest.',
        where: 'The carved stone at the Wind Shrine, on Dragon Roost Island’s back side.',
    },
    {
        id: 'ballad-of-gales',
        title: 'Ballad of Gales',
        beats: ['down', 'right', 'left', 'up'],
        effect: 'A whirlwind carries you to one of nine places across the sea.',
        where: 'Cyclos, once an arrow hits him in one of his whirlwinds at sea.',
    },
    {
        id: 'command-melody',
        title: 'Command Melody',
        beats: ['left', 'centre', 'right', 'centre'],
        effect: 'Take control of a partner or a statue and move it yourself.',
        where: 'The Tower of the Gods: a tablet appears once a stone figure is back in its place.',
    },
    {
        id: 'earth-gods-lyric',
        title: 'Earth God’s Lyric',
        beats: ['down', 'down', 'centre', 'right', 'left', 'centre'],
        effect: 'Awakens Medli to her role as Earth Sage. In the Earth Temple it breaks the marked tablets.',
        where: 'The tablet inside Headstone Island, under the stone head the bracelets lift.',
    },
    {
        id: 'wind-gods-aria',
        title: 'Wind God’s Aria',
        beats: ['up', 'up', 'down', 'right', 'left', 'right'],
        effect: 'Awakens Makar to his role as Wind Sage. In the Wind Temple it breaks the marked tablets.',
        where: 'The tablet inside Gale Isle, reached in the Iron Boots.',
    },
    {
        id: 'song-of-passing',
        title: 'Song of Passing',
        beats: ['right', 'left', 'down'],
        effect: 'Turns day to night or night to day, wherever the sky is in view.',
        where: 'Tott, the dancer on Windfall’s hill, once he sees the Wind Waker.',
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
    'Set on its goddess’s statue on a Triangle Island; all three raise the Tower of the Gods';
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
                'Jabun, the water spirit, hiding in a cave at the back of Outset Island.',
                'Its statue stands on Southern Triangle Island',
            ),
            pearl(
                'dins-pearl',
                'Din’s Pearl',
                'Prince Komali, once Gohma falls in Dragon Roost Cavern.',
                'Its statue stands on Northern Triangle Island',
            ),
            pearl(
                'farores-pearl',
                'Farore’s Pearl',
                'The Great Deku Tree, once Makar is saved from the Forbidden Woods.',
                'Its statue stands on Eastern Triangle Island',
            ),
        ],
    },
];

const secrets: ReferenceEntry[] = [
    {
        id: 'great-fairies',
        title: 'Great Fairies',
        summary: 'Seven fairies grow your wallet, bomb bag, quiver and magic.',
        rows: [
            {
                label: 'Wallet to 1000',
                detail: 'Outset Island: bomb the boulder in the woods on the hill.',
            },
            {
                label: 'Wallet to 5000',
                detail: 'Northern Fairy Island, open once the Forbidden Woods are done.',
            },
            {
                label: 'Bomb bag',
                detail: 'Eastern Fairy Island (bomb the rock) and Southern Fairy Island (bomb or burn the wooden wall).',
            },
            {
                label: 'Quiver',
                detail: 'Western Fairy Island and Thorned Fairy Island: pound the stakes nearby with the Skull Hammer.',
            },
            {
                label: 'Magic doubled',
                detail: 'Two-Eye Reef: the fairy is inside the Big Octo there.',
            },
        ],
    },
    {
        id: 'fairy-queen',
        title: 'The Fairy Queen',
        summary: 'Fire and Ice Arrows, once Aryll is rescued.',
        notes: ['Inside the Mother and Child Isles, reached only by the Ballad of Gales.'],
        needs: ['ballad-of-gales', 'bow'],
        done: { any: [{ has: 'magic-arrows' }, { has: 'light-arrows' }] },
    },
    {
        id: 'triforce-charts',
        title: 'Triforce Charts',
        summary: 'Eight charts, each read by Tingle for 398 rupees, show where a shard lies.',
        rows: [
            { label: 'Islet of Steel', detail: 'Inside the warship blocking it.' },
            {
                label: 'Private Oasis',
                detail: 'The maze under the chimney, once Mrs. Marie gives you the Cabana Deed.',
            },
            {
                label: 'Bird’s Peak Rock',
                detail: 'Hold a Hyoi Pear to fly as a seagull and press the switches.',
            },
            {
                label: 'Ghost Ship',
                detail: 'Board it on the night its chart shows; the chart is in Diamond Steppe Island’s warp maze.',
            },
            { label: 'Needle Rock Isle', detail: 'On a golden warship near the island.' },
            { label: 'Outset Island', detail: 'The Savage Labyrinth, on its 30th floor.' },
            {
                label: 'Stone Watcher Island',
                detail: 'Lift the stone head with the bracelets and fight through.',
            },
            { label: 'Overlook Island', detail: 'Hookshot up and fight through.' },
        ],
    },
    {
        id: 'savage-labyrinth',
        title: 'Savage Labyrinth',
        summary:
            'Over fifty floors of fights under Outset Island, with a Triforce Chart on the way down.',
        notes: [
            'The entrance is on the far east cliff: glide there with the Deku Leaf or hookshot across, then lift the stone head with the bracelets. Every tenth floor has hearts; nothing else drops. Floor 30 holds the chart; past it you need the Mirror Shield, and a Piece of Heart waits at the bottom.',
        ],
        needs: ['power-bracelets'],
    },
    {
        id: 'joy-pendants',
        title: 'Joy Pendants',
        summary:
            'Mrs. Marie at Windfall’s school trades them for the Cabana Deed, then the Hero’s Charm.',
        notes: [
            'Twenty for each. Chuchus, Bokoblins and Moblins drop them; grab them with the Grappling Hook.',
        ],
        done: { has: 'heros-charm' },
    },
    {
        id: 'nintendo-gallery',
        title: 'Nintendo Gallery',
        summary:
            'Carlov on Windfall carves a figurine of anyone you photograph in colour, one a day.',
        notes: ['Needs the Deluxe Picto Box. Pass a day with the Song of Passing while you wait.'],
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
