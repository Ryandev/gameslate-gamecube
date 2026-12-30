/*! Derived from zeldaret/tww (CC0-1.0): the figurines' save bits and halls (d_a_obj_figure.cpp's l_figure_comp and TOTAL_FIGURE_COUNT, daObjFigure_c::isFigureGet; d_snap.cpp's l_CharaData figRoom; d_a_npc_mt.cpp's l_figure_room_name) */
import type { Bytes, Condition } from '@mabelguide/sdk';
import { TWW_OFFSETS as O, TWW_SIZES } from './addresses.js';
import { SAVE_BITS_AT, SAVE_BITS_BYTES } from './save-flags.js';

/*
 * The Nintendo Gallery's figurines. Carlov makes figurine n from a colour pictograph and records it
 * in the save's event registers (dSv_event_c mFlags): figurine n is bit n % 8 of the register
 * l_figure_comp[n / 8] names, as isFigureGet reads it. The registers are whole bytes of mFlags
 * (each id is 0xNNFF: byte NN, mask 0xFF), and they don't run in order.
 *
 * The streamed set `figurines` is those 17 bytes in l_figure_comp's order, so figurine n is bit
 * n & 7 of entry n >> 3, as the sdk numbers a set's bits.
 */

export const TWW_FIGURINE_COUNT = 0x86;
/* l_figure_comp: each register's byte in mFlags, for figurines 8k to 8k + 7 */
export const FIGURINE_EVENT_BYTES: readonly number[] = [
    0x95, 0x94, 0x93, 0x92, 0x91, 0x90, 0x8f, 0x8e, 0x8d, 0x8c, 0xb1, 0x9c, 0x84, 0x83, 0x82, 0x81, 0x80,
];
export const FIGURINE_SET = 'figurines';
const BITS_PER_BYTE = 8;

/* the gallery's halls: d_a_npc_mt.cpp's l_figure_room_name, stages figureA to figureG */
const HALL_STAGES = ['figureA', 'figureB', 'figureC', 'figureD', 'figureE', 'figureF', 'figureG'] as const;
export type TwwGalleryHall = (typeof HALL_STAGES)[number];

/** Each hall's name, for what it shows; a figurine's hall is l_CharaData's figRoom (1 → figureA). */
export const TWW_HALL_NAMES: Readonly<Record<TwwGalleryHall, string>> = {
    figureA: 'The Great Sea hall',
    figureB: 'Windfall Island hall',
    figureC: 'Outset Island hall',
    figureD: 'Bosses hall',
    figureE: 'Enemies hall',
    figureF: 'Dragon Roost Island hall',
    figureG: 'Forest Haven hall',
};

export const TWW_GALLERY_HALLS: readonly { readonly stage: TwwGalleryHall; readonly name: string }[] = HALL_STAGES.map(
    stage => ({ stage, name: TWW_HALL_NAMES[stage] }),
);

export interface TwwFigurine {
    /** the figurine's number: its bit, and its message's offset from 0x37DD (getMsg) */
    readonly no: number;
    /** whose figurine it is, in our words: a character's or creature's name */
    readonly name: string;
    readonly hall: TwwGalleryHall;
    /** the name the game's own title for it contains, where ours differs (the gated disc test) */
    readonly gameName?: string;
}

/* in figurine order; a hall's figurines run together (figRoom changes at 0x0E, 0x29, 0x41, 0x53,
 * 0x61 and 0x74) */
const HALLS: readonly [first: number, hall: TwwGalleryHall, names: readonly (string | readonly [string, string])[]][] = [
    [0x00, 'figureC', ['Aryll', 'Grandma', 'Sue-Belle', 'Sturgeon', 'Orca', 'Abe', 'Rose', 'Mesa', 'Joel', 'Zill', 'Jabun', 'Wild Pig', 'Seagull', 'Crab']],
    [
        0x0e,
        'figureB',
        [
            'Tott', 'Mila', "Mila's Father", 'Maggie', "Maggie's Father", 'Cannon', 'Doc Bandam', 'Lenzo', 'Zunari',
            'Mrs. Marie', 'The Killer Bees', 'Potova & Joanna', 'Anton', 'Kreeb', 'Kamo', 'Gillian', 'Linda', 'Sam',
            'Gossack', 'Garrickson', 'Pompie & Vera', 'Missy', 'Minenco', 'Gummy', 'Kane', 'Dampa', 'Candy',
        ],
    ],
    [
        0x29,
        'figureA',
        [
            'Tetra', 'Gonzo', 'Senza', 'Nudge', 'Zuko', 'Niko', 'Mako', 'Tingle', 'Ankle', 'Knuckle', 'David, Jr.',
            'Fishman', 'Traveling Merchants', 'Old Man Ho Ho', 'Beedle', 'Salvatore', 'Loot', 'Salvage Corp.', 'Fairy',
            'Great Fairy', 'Queen of Fairies', 'Princess Zelda', 'King of Hyrule',
            ['Link & the King of Red Lions', 'the King of Red Lions'],
        ],
    ],
    [
        0x41,
        'figureF',
        [
            'Medli', 'Komali', 'Rito Chieftain', 'Quill', 'Skett & Akoot', 'Kogoli', 'Ilari', 'Hoskit', 'Namali',
            'Basht & Bisht', 'Obli', 'Willi', 'Koboli', 'Pashli', 'Baito', 'Valoo', 'Zephos & Cyclos', 'Laruto',
        ],
    ],
    [0x53, 'figureG', ['Makar', 'Olivio', 'Aldo', 'Oakin', 'Drona', 'Irch', 'Rown', 'Hollo', 'Elma', 'Linder', 'Deku Tree', 'Carlov', 'Manny', 'Fado']],
    [
        0x61,
        'figureE',
        [
            'Bokoblin', 'Miniblin', 'ChuChu', 'Rat', 'Keese & Fire Keese', 'Magtail', 'Kargaroc', 'Peahat', 'Boko Baba',
            'Morth', 'Red Bubble & Blue Bubble', 'Floor Master', 'Armos', 'Armos Knight', 'Poe', 'ReDead', 'Octorok',
            'Seahat', 'Gyorg',
        ],
    ],
    [
        0x74,
        'figureD',
        [
            /* the decomp's snap types name the three Darknuts (TN_NO_SHIELD, TN_SHIELD, TN_MIGHTY) */
            'Moblin', 'Mothula', 'Darknut', ['Darknut with a shield', 'Darknut'], 'Mighty Darknut', 'Phantom Ganon',
            'Stalfos', 'Wizzrobe', ['Wind Temple Wizzrobe', 'Wizzrobe'], 'Big Octo', 'Gohma', 'Kalle Demos', 'Gohdan',
            'Helmaroc King', 'Jalhalla', 'Molgera', 'Puppet Ganon', 'Ganondorf',
        ],
    ],
];

export const TWW_FIGURINES: readonly TwwFigurine[] = HALLS.flatMap(([first, hall, names]) =>
    names.map((n, i) =>
        typeof n === 'string' ? { no: first + i, name: n, hall } : { no: first + i, name: n[0], hall, gameName: n[1] },
    ),
);

export const figurineId = (no: number): string => `figurine-${no}`;

/* the gallery has no picture of its own: its set and counter show Carlov's figurine, the
 * sculptor who makes them (one of the 131 drawn, figurine-models.ts) */
const CARLOV_NO = 0x5e;
export const FIGURINES_ICON = figurineId(CARLOV_NO);

export const figurineCollectedBy = (no: number): Condition => ({
    bit: { set: FIGURINE_SET, index: Math.floor(no / BITS_PER_BYTE), mask: 1 << no % BITS_PER_BYTE },
});

/* mEvent's bytes inside the save bits read (save-flags.ts: one read from the stage memories) */
const EVENT_AT = O.event - SAVE_BITS_AT;
if (EVENT_AT < 0 || EVENT_AT + TWW_SIZES.dSv_event_c > SAVE_BITS_BYTES)
    throw new Error('wind-waker: the event bits fall outside the save bits read');

/** The `figurines` set, from the bytes at SAVE_BITS_AT. */
export const figurineFlagSet = (saveBits: Bytes): number[] =>
    FIGURINE_EVENT_BYTES.map(b => saveBits.readUInt8(EVENT_AT + b));

/** How many figurines the set says are made: bits past the last figurine aren't counted. */
export function figurinesMade(set: readonly number[]): number {
    if (set.length !== FIGURINE_EVENT_BYTES.length)
        throw new Error(`wind-waker: a figurine set of ${set.length} bytes, not ${FIGURINE_EVENT_BYTES.length}`);
    let made = 0;
    set.forEach((byte, i) => {
        for (let bit = 0; bit < BITS_PER_BYTE; bit++)
            if (i * BITS_PER_BYTE + bit < TWW_FIGURINE_COUNT && byte & (1 << bit)) made++;
    });
    return made;
}
