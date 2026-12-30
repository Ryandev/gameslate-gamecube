import { guardNotNull, type CatalogueItem, type Condition, type ReferenceEntry, type ReferenceSection } from '@mabelguide/sdk';
import { held } from './conditions.js';

/*
 * Ref's "The way on" (TWW-76): a card for each kind of obstacle, in the order most players meet them, in our own
 * words. What each takes is zeldaret/tww's, by the actor named beside it: facts, none of its words. The core calls a
 * card open when its `done` holds; a way's line is drawn only once its item has been held, so no card names one before.
 */

interface Way {
    readonly item: string;
    readonly says: string;
    /** what it takes beside the item */
    readonly also?: readonly Condition[];
}

interface WayOnCard {
    readonly id: string;
    readonly title: string;
    readonly summary: string;
    readonly notes?: readonly string[];
    readonly needsText: string;
    /** none: nothing Link owns decides it */
    readonly ways?: readonly [Way, ...Way[]];
}

export const WAY_ON_SECTION_ID = 'way_on';

/* the smallest meter the game gives (magicMax is 0, 16 or 32) */
const HAS_METER: Condition = { counter: 'magicMax', gte: 16 };

const CARDS: readonly WayOnCard[] = [
    {
        /* d_a_shutter: a room cleared, or a switch */
        id: 'gate_barred_doors',
        title: 'Doors with bars across them',
        summary: 'No key fits these. Beat everything in the room, or find the switch that lifts the bars.',
        notes: ['Torches to light and pots over a switch count too.'],
        needsText: 'What the room asks, not a key',
    },
    {
        /* d_a_door10 and d_a_door12 */
        id: 'gate_locked_doors',
        title: 'Locked doors',
        summary: 'Each takes one Small Key from the same dungeon, and uses it up.',
        notes: ['The big door to a dungeon’s boss has a key of its own.'],
        needsText: 'A Small Key',
    },
    {
        /* d_a_player_rope: a swing from a post */
        id: 'gate_posts',
        title: 'A gap with a post hanging over it',
        summary: 'Too far to jump. Throw a rope round the post and swing across.',
        notes: ['Stop the swing to climb the rope, or to turn and swing another way.'],
        needsText: 'A rope with a hook on it',
        ways: [{ item: 'grappling-hook', says: 'Aim at the post and fire, then let go as you swing out over the other edge.' }],
    },
    {
        /* d_a_player_fan: gliding spends magic */
        id: 'gate_wide_gaps',
        title: 'A gap too wide to swing over',
        summary: 'Glide it, from somewhere higher than the far side.',
        notes: ['Out of doors, turn the wind to blow the way you’re going first.', 'You drop when your magic runs out.'],
        needsText: 'Something to glide with, and magic',
        ways: [{ item: 'deku-leaf', says: 'Jump, then press its button in the air.', also: [HAS_METER] }],
    },
    {
        /* d_a_swpropeller: a gust turns it for good; a blow only for a moment */
        id: 'gate_pinwheels',
        title: 'Pinwheels on a post',
        summary: 'Set one spinning with a strong gust and something nearby moves or opens.',
        needsText: 'A gust of wind',
        ways: [{ item: 'deku-leaf', says: 'Stand on the ground, face it and press its button.', also: [HAS_METER] }],
    },
    {
        /* d_a_swhit0 answers to every blow, so anything that flies does it from afar */
        id: 'gate_crystals',
        title: 'Crystals out of reach',
        summary: 'Hit one and something opens, or moves. Up close your sword will do; from afar you need something that flies.',
        notes: ['Two at once may need one throw that reaches both.'],
        needsText: 'Something to throw or shoot',
        ways: [
            { item: 'boomerang', says: 'Mark up to five targets before you let go.' },
            { item: 'bow', says: 'Any arrow does it.' },
        ],
    },
    {
        /* d_a_wall and d_a_obj_ebomzo take a blast alone */
        id: 'gate_boulders',
        title: 'Boulders and cracked walls',
        summary: 'Set off a blast right beside one.',
        notes: ['A Bomb Flower growing close by will do.', 'At sea, a shot from the boat’s cannon does it too.'],
        needsText: 'A blast',
        ways: [{ item: 'bombs', says: 'Set one down against it and step back.' }],
    },
    {
        /* d_a_obj_swhammer takes the hammer alone */
        id: 'gate_stakes',
        title: 'Great stakes in the ground',
        summary: 'Your sword won’t move one. Knock it flat with something much heavier.',
        needsText: 'A very heavy blow',
        ways: [{ item: 'skull-hammer', says: 'One swing down on each.' }],
    },
    {
        /* d_a_obj_ice: AT_TYPE_FIRE_ARROW melts it */
        id: 'gate_ice',
        title: 'Things frozen in ice',
        summary: 'Fire melts it, from as far off as you can shoot.',
        needsText: 'Fire, and magic',
        ways: [{ item: 'magic-arrows', says: 'Shoot a Fire Arrow at it.', also: [HAS_METER] }],
    },
    {
        /* d_a_player_grab's checkPowerGloveEquip */
        id: 'gate_stone_heads',
        title: 'Great stone heads',
        summary: 'One often sits on a way down. You can’t shift it as you are; with far more strength you can heave it aside.',
        needsText: 'Far more strength',
        ways: [{ item: 'power-bracelets', says: 'Walk up to it and lift.' }],
    },
    {
        /* d_a_player_main's checkEquipHeavyBoots, where the wind pushes */
        id: 'gate_gales',
        title: 'Wind that blows you back',
        summary: 'Weigh yourself down and you can walk straight into it.',
        notes: ['The same weight holds down a springboard, or a switch your own won’t.'],
        needsText: 'Something heavy to wear',
        ways: [{ item: 'iron-boots', says: 'Put them on, walk through, then take them off.' }],
    },
    {
        /* d_a_obj_swlight and d_a_obj_mkie take AT_TYPE_LIGHT */
        id: 'gate_light',
        title: 'Sun marks and dark stone faces',
        summary: 'Turn a beam of light onto one and it opens, or crumbles.',
        needsText: 'Something bright enough to throw light back',
        ways: [{ item: 'mirror-shield', says: 'Stand in the beam, raise it and tilt it with the Control Stick.' }],
    },
    {
        /* d_a_player_hook; d_a_obj_homen takes AT_TYPE_HOOKSHOT */
        id: 'gate_hook',
        title: 'A target across a gap',
        summary: 'Aim at it and be pulled over. Trees will hold you too.',
        notes: ['Weighed down, you pull the thing to you instead.'],
        needsText: 'Something that pulls you across',
        ways: [{ item: 'hookshot', says: 'Aim it at the target and fire.' }],
    },
];

const opens = (w: Way): Condition => ({ all: [held(w.item), ...(w.also ?? [])] });

/** The page's section, each way under its item's own label. */
export function wayOnSection(items: readonly CatalogueItem[]): ReferenceSection {
    const labelOf = (id: string): string => {
        const label = items.find(i => i.id === id)?.label;
        guardNotNull(label, `wind-waker: no item ${id}`);
        return label;
    };
    return {
        id: WAY_ON_SECTION_ID,
        title: 'The way on',
        intro: 'What stands in your way, and what gets you past it.',
        /* a count of the cards open would say how many are still to find */
        badge: '',
        entries: CARDS.map(
            ({ id, title, summary, notes, needsText, ways }): ReferenceEntry => ({
                id,
                title,
                summary,
                needsText,
                ...(notes ? { notes: [...notes] } : {}),
                ...(ways
                    ? {
                          rows: ways.map(w => ({ label: labelOf(w.item), detail: w.says, revealWhen: held(w.item) })),
                          done: { any: ways.map(opens) },
                      }
                    : {}),
            }),
        ),
    };
}
