import type { CollectibleSet, Condition, ReferenceEntry } from '@mabelguide/sdk';
import { anyIn, anyOf, beenIn, holds, LEFT_CASTLE, LEFT_GARDEN, LEFT_VILLAGE, took } from '../marks.js';
import { RE4_SETS, RE4_TREASURES, type HeldItem, type TreasureSet } from '../items.js';
import { medallionPin, MEDALLIONS, medallionShot } from '../medallions.js';
import { findRoom, roomId } from '../rooms.js';

/*
 * The treasures the game keeps a record of, one of a kind each, and what fits with what. A treasure's
 * line waits for its room, for its name alone tells little and its place tells the way.
 */

interface Treasure {
    /** its number in the game's own list of things taken */
    readonly flag: number;
    readonly name: string;
    /** its room, and the same room by night */
    readonly rooms: readonly [number, ...number[]];
    readonly item: number;
    readonly where: string;
    /** out of reach before the rest of its list is */
    readonly shut?: Condition;
}

const VILLAGE: readonly Treasure[] = [
    { flag: 6, name: 'Pearl Pendant', rooms: [0x103, 0x113], item: 10, where: 'Hanging in the well. Shoot the stick that props the lid open first, then the pendant: in the water it is worth far less.' },
    { flag: 7, name: 'Beerstein', rooms: [0x103, 0x113], item: 11, where: 'In a crate in the fenced yard: jump down to it from the barn’s upper floor.' },
    { flag: 13, name: 'Red Catseye', rooms: [0x106], item: 12, where: 'In the nest in the tree by the last house. Shoot it down.' },
    { flag: 23, name: 'Elegant Mask', rooms: [0x107], item: 0, where: 'In the wet tunnel, behind the boarded window on the left.' },
    { flag: 14, name: 'Brass Pocket Watch', rooms: [0x105], item: 13, where: 'In the second well, outside the big house. Close the lid first, as with the first well.' },
    { flag: 5, name: 'Elegant Headdress', rooms: [0x102, 0x112], item: 2, where: 'On the tunnel’s roof: shoot what glitters.' },
    { flag: 1, name: 'Green Catseye', rooms: [0x108, 0x118], item: 2, where: 'In the stone with the dial, behind the church. Light the three signs that are cut on the graves, and no others.' },
    { flag: 4, name: 'Antique Pipe', rooms: [0x10a, 0x11a], item: 6, where: 'In the nest in the tall tree in the swamp.' },
    { flag: 8, name: 'Gold Bangle w/ Pearls', rooms: [0x10b, 0x11b], item: 3, where: 'In a nest on the path to the boat.' },
    { flag: 24, name: 'Green Gem', rooms: [0x10d], item: 9, where: 'In the merchant’s cave on the lake: push the crates, climb on the hut’s roof and break the barrels.' },
    { flag: 15, name: 'Amber Ring', rooms: [0x10c], item: 6, where: 'On the beam in the river, in front of the cave.' },
    { flag: 21, name: 'Red Gem', rooms: [0x11d], item: 13, where: 'At the end of the path, behind a boarded window: break the boards.' },
    { flag: 22, name: 'Purple Gem', rooms: [0x11e], item: 13, where: 'In the bucket that hangs near the two huts. Shoot it down.' },
    { flag: 16, name: 'Yellow Catseye', rooms: [0x10f], item: 7, where: 'In the tunnel’s last chest, below where the cable car stops.' },
];

const CASTLE: readonly Treasure[] = [
    { flag: 37, name: 'Gold Bangle', rooms: [0x202], item: 3, where: 'In the chest behind the small building.' },
    { flag: 38, name: 'Green Gem', rooms: [0x201], item: 7, where: 'High on the wall. Turn round after the man on the balcony has spoken, look up and shoot it down.' },
    { flag: 40, name: 'Butterfly Lamp', rooms: [0x205], item: 14, where: 'In the chest in the room with the valve.' },
    { flag: 39, name: 'Elegant Mask', rooms: [0x204], item: 1, where: 'In the chest on the far balcony. Swing over by the two chandeliers.' },
    { flag: 43, name: 'Red Gem', rooms: [0x20b], item: 7, where: 'In a chest at a dead end of the hedge maze.' },
    { flag: 44, name: 'Mirror w/ Pearls & Rubies', rooms: [0x20b], item: 13, where: 'In the cupboard beside the merchant, in the bedroom past the maze.' },
    { flag: 41, name: 'Hourglass w/ gold decor', rooms: [0x20c], item: 5, where: 'In the dining room’s chest, behind the grille. A cage comes down as you reach it.' },
    { flag: 95, name: 'Gold Bangle', rooms: [0x20e], item: 2, where: 'In the chest in the room with the family insignia.' },
    { flag: 42, name: 'Elegant Perfume Bottle', rooms: [0x20a], item: 0, where: 'In a small chest in the locked house by the fountain. It takes two to open.', shut: LEFT_GARDEN },
    { flag: 45, name: 'Illuminados Pendant', rooms: [0x222], item: 1, where: 'In the chest that comes up when the second stone dragon falls.' },
    { flag: 46, name: 'Elegant Chessboard', rooms: [0x212], item: 0, where: 'In the cupboard past the drill.' },
    { flag: 47, name: 'Purple Gem', rooms: [0x211], item: 9, where: 'On one of the statues along the corridor. Shoot what glitters.' },
    { flag: 48, name: 'Butterfly Lamp', rooms: [0x213], item: 1, where: 'In the chest up the ladder outside the corridor’s window.' },
    { flag: 49, name: 'Crown', rooms: [0x229], item: 0, where: 'On the body at the bottom of the pit.' },
    { flag: 50, name: 'Royal Insignia', rooms: [0x21d], item: 5, where: 'On the stone lift at the end, past the crushers.' },
    { flag: 52, name: 'Staff of Royalty', rooms: [0x21a], item: 4, where: 'In the stone coffin under the platform. Mind the wolf traps.' },
    { flag: 51, name: 'Gold Bangle', rooms: [0x227], item: 5, where: 'In a chest on the ledge below the way to the second lift.' },
];

const ISLAND: readonly Treasure[] = [
    { flag: 53, name: 'Golden Lynx', rooms: [0x301], item: 0, where: 'In the chest behind the wall in the right-hand tunnel. Shoot the red barrel to break it.' },
    { flag: 54, name: 'Red Stone of Faith', rooms: [0x304], item: 1, where: 'In the silver case on the floor below the screens.' },
    { flag: 55, name: 'Brass Pocket Watch', rooms: [0x306], item: 2, where: 'In a crate under the stairs, by the typewriter.' },
    { flag: 56, name: 'Green Stone of Judgment', rooms: [0x315], item: 3, where: 'In the silver case against the house’s north wall.' },
    { flag: 57, name: 'Elegant Headdress', rooms: [0x318], item: 0, where: 'On the beam in front of the big chair. Shoot it down.' },
    { flag: 58, name: 'Blue Stone of Treason', rooms: [0x31d], item: 0, where: 'At the right-hand end of the passage under the tent.' },
    { flag: 59, name: 'Pearl Pendant', rooms: [0x325], item: 0, where: 'On the stone behind the ladder, down in the side room.' },
];

export const TREASURE_LISTS = [
    { id: 'treasures-village', counter: 'treasuresVillage', title: 'Treasures of the village', treasures: VILLAGE, shut: LEFT_VILLAGE, revealWhen: anyOf(beenIn(0x103), beenIn(0x101)) },
    { id: 'treasures-castle', counter: 'treasuresCastle', title: 'Treasures of the castle', treasures: CASTLE, shut: LEFT_CASTLE, revealWhen: beenIn(0x202) },
    { id: 'treasures-island', counter: 'treasuresIsland', title: 'Treasures of the island', treasures: ISLAND, shut: null, revealWhen: beenIn(0x300) },
] as const;

const roomName = (no: number): string => findRoom(no)?.name ?? '';
/* the disc's name for a thing leads to its picture */
const pictureOf = (name: string): string | undefined => RE4_TREASURES.find(t => t.name === name)?.id;

/** A row stays while it can be found, and for good once it is. */
const whileInReach = (found: Condition, shut: Condition | null): { when?: Condition } => (shut ? { when: anyOf(found, { not: shut }) } : {});

function treasureList({ id, counter, title, treasures, shut, revealWhen }: (typeof TREASURE_LISTS)[number]): CollectibleSet {
    return {
        id,
        title,
        noun: 'treasure',
        /* a treasure's name tells nothing of the story, and the case names what fits it */
        namesSafe: true,
        counter,
        revealWhen,
        entries: treasures.map(t => {
            const icon = pictureOf(t.name);
            return {
                id: `treasure-${t.flag}`,
                name: t.name,
                locationId: roomId(t.rooms[0]),
                locationName: roomName(t.rooms[0]),
                collectedBy: took(t.flag),
                ...whileInReach(took(t.flag), t.shut ?? shut),
                where: t.where,
                pinId: `item_${t.item}`,
                revealWhen: anyIn(t.rooms.map(beenIn)),
                ...(icon ? { icon } : {}),
            };
        }),
    };
}

const PLACES = { farm: 'Farm', church: 'Church and graveyard' } as const;

export const collectibles: CollectibleSet[] = [
    {
        id: 'medallions',
        title: 'Blue medallions',
        noun: 'blue medallion',
        counter: 'medallions',
        revealWhen: beenIn(0x103),
        entries: MEDALLIONS.map((m, i) => ({
            id: `medallion-${i + 1}`,
            name: `Medallion ${i + 1}`,
            locationId: roomId(m.rooms[0]),
            locationName: PLACES[m.place],
            collectedBy: medallionShot(m),
            ...whileInReach(medallionShot(m), LEFT_VILLAGE),
            pinId: medallionPin(m),
            revealWhen: anyIn(m.rooms.map(beenIn)),
        })),
    },
    ...TREASURE_LISTS.map(treasureList),
];

/* what each made treasure is good for, and where its stones are, each told once its place has been seen */
interface SetNotes {
    readonly summary: string;
    readonly stones: Readonly<Record<string, ReadonlyArray<readonly [room: number, detail: string]>>>;
}

const SET_NOTES: Readonly<Record<string, SetNotes>> = {
    Beerstein: {
        summary: 'Three catseyes fit it. Keep it until it has all three: whole, it sells for far more than its parts.',
        stones: {
            'Red Catseye': [[0x106, 'In a nest at the house in the ravine.']],
            'Green Catseye': [[0x108, 'Behind the church, in the stone with the dial.']],
            'Yellow Catseye': [[0x10f, 'In a chest below where the cable car stops.']],
        },
    },
    'Elegant Mask': {
        summary: 'Three gems fit it. There are two masks in the game, and a set of gems for each.',
        stones: {
            'Green Gem': [[0x10d, 'On the hut in the merchant’s cave on the lake.'], [0x201, 'High on the castle hall’s wall.']],
            'Red Gem': [[0x11d, 'At the end of the left-hand path.'], [0x20b, 'In the hedge maze.']],
            'Purple Gem': [[0x11e, 'Hanging by the right-hand path’s huts.'], [0x211, 'On a statue in the hall of two statues.']],
        },
    },
    'Butterfly Lamp': {
        summary: 'Three eyes fit it, one of each colour. There are two lamps. The blue eye is the rare one: never sell it alone.',
        stones: {
            'Green Eye': [[0x205, 'Left by the castle’s insects.']],
            'Red Eye': [[0x205, 'Left by the castle’s insects.']],
            'Blue Eye': [[0x205, 'Left by the castle’s insects, seldom. Their nest in the drawbridge hall drops one.']],
        },
    },
    Crown: {
        summary: 'A jewel and an insignia fit it. Whole, it is one of the best things to sell.',
        stones: {
            'Crown Jewel': [[0x221, 'Left by what hunts you in the drains, only if you beat it.']],
            'Royal Insignia': [[0x21d, 'On the stone lift past the crushers.']],
        },
    },
    'Golden Lynx': {
        summary: 'Three stones fit it, all on the island.',
        stones: {
            'Red Stone of Faith': [[0x304, 'Below the wall of screens.']],
            'Green Stone of Judgment': [[0x315, 'In the house in the tunnel.']],
            'Blue Stone of Treason': [[0x31d, 'In the passage under the camp’s tent.']],
        },
    },
};

const heldAs = (names: readonly string[]) => RE4_TREASURES.filter(t => names.includes(t.name));

/** What fits with what, an entry for each treasure made for stones. */
export const TREASURE_SETS: readonly ReferenceEntry[] = RE4_SETS.flatMap(set => {
    const [, name] = set.bare;
    const notes = SET_NOTES[name];
    const [bare] = heldAs([name]);
    if (!notes || !bare) return [];
    const forms = heldAs([name, ...set.fitted.map(([, n]) => n)]).map(t => holds(t.id));
    const stones = heldAs(set.stones.map(([, n]) => n)).map(t => holds(t.id));
    const seen = Object.values(notes.stones).flatMap(places => places.map(([room]) => beenIn(room)));
    return [
        {
            id: `set-${bare.id}`,
            title: name,
            icon: bare.id,
            summary: notes.summary,
            /* a stone found first is a reason to know of it, and a place that holds one too */
            revealWhen: anyIn([...forms, ...stones, ...seen]),
            rows: Object.entries(notes.stones).flatMap(([label, places]) => places.map(([room, detail]) => ({ label, detail, revealWhen: beenIn(room) }))),
        },
    ];
});

const usesOfSale = (t: HeldItem): string => (/^(Spinel|Velvet Blue|Emerald|Ruby)$/.test(t.name) ? 'It fits nothing: sell every one.' : 'It fits nothing: sell it when you like.');

/** The stones a treasure still takes: its stage's letters are its stones' first ones. */
function stillTakes({ bare, stones, fitted }: TreasureSet, no: number): string[] {
    const names = stones.map(([, name]) => name);
    if (no === bare[0]) return names;
    const stage = fitted.findIndex(([n]) => n === no);
    /* the crown's two stages with one thing are named in words, in its stones' order */
    if (stones.length === 2) return names.filter((_, i) => i !== stage);
    const letters = /\((.*)\)/.exec(fitted[stage]?.[1] ?? '')?.[1]?.split(',') ?? [];
    return names.filter(name => !letters.some(l => name.startsWith(l)));
}

const listed = (names: readonly string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', the ')} and the ${names.at(-1)}` : (names[0] ?? ''));

/** What a held treasure is for, on its own slot. */
export const treasureGuide = (): ReferenceEntry[] =>
    RE4_TREASURES.map(t => {
        const set = RE4_SETS.find(s => [s.bare, ...s.fitted, ...s.stones].some(([no]) => t.nos.includes(no)));
        const isStone = set?.stones.some(([no]) => t.nos.includes(no)) ?? false;
        const isWhole = set !== undefined && set.fitted.at(-1)?.[0] === t.nos[0];
        const [, name] = set?.bare ?? [0, ''];
        const summary = !set ? usesOfSale(t) : isStone ? `Fits the ${name}. Sell it only when you have none to put it in.` : isWhole ? 'Whole. Nothing more fits it: sell it.' : `Keep it: it still takes the ${listed(stillTakes(set, t.nos[0] ?? -1))}. Whole, it sells for far more.`;
        return { id: `about-${t.id}`, item: t.id, title: t.name, summary };
    });

