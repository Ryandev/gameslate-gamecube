import type { ReferenceEntry } from '@gameslate/sdk';
import { has } from './conditions.js';
import { bottleContentId, bottleSlotId, TWW_BOTTLE_CONTENTS, TWW_BOTTLE_SLOTS } from '../items.js';

/*
 * What each item does and where it is: the entry a tapped Items or Equipment slot opens (the
 * catalogue's itemGuide). Our own words, cut from the git-ignored private/wind-waker/master.md
 * and checked with `gameslate-plugin overlap`. An upgraded item counts as held through its
 * upgrade: the inventory lists the bow and the Picto Box under theirs, and the equipment row
 * draws only the best sword and shield. A place is a TWW_PLACES id (guide.test.ts).
 */

/* a detail lists what an item is for one use a line: the summary's sentences, without the stops */
export function usesOf(summary: string): string[] {
    return summary.split(/(?<=\.)\s+/).map(s => s.replace(/\.$/, ''));
}

export function item(
    id: string,
    title: string,
    summary: string,
    where: string,
    extra: Partial<ReferenceEntry> = {},
): ReferenceEntry {
    return { id, title, item: id, summary, where, uses: usesOf(summary), done: has(id), ...extra };
}

const heldWith = (...ids: string[]): Partial<ReferenceEntry> => ({
    done: { any: ids.map(has) },
});
const at = (locationId: string): Partial<ReferenceEntry> => ({ locationId });

/* in the item screen's order (pack.ts's SLOT_ORDER), then what the screen keeps elsewhere */
const items: ReferenceEntry[] = [
    item(
        'telescope',
        'Telescope',
        'Look far out to sea for islands, ships and lights.',
        'Aryll lends it to you on your birthday, at the start.',
        at('outset-island'),
    ),
    item(
        'sail',
        'Sail',
        'Puts your boat under the wind. Conduct the Wind’s Requiem to turn the wind behind you.',
        'Zunari’s stall on Windfall Island, for rupees.',
        at('windfall-island'),
    ),
    item(
        'wind-waker',
        'Wind Waker',
        'A baton for conducting songs: up, down, left, right or centre to the beat.',
        'The King of Red Lions gives it to you on the way to Dragon Roost Island.',
    ),
    item(
        'grappling-hook',
        'Grappling Hook',
        'Swing from posts over gaps. Steal spoils from enemies. At sea it becomes a crane that lifts sunken chests.',
        'Medli, in Dragon Roost Cavern, once you beat the Moblins guarding her.',
        at('dragon-roost-cavern'),
    ),
    item(
        'spoils-bag',
        'Spoils Bag',
        'Holds what enemies drop: feathers, jelly, beads and the like, for trading and potions.',
        'Niko’s rope-swinging test aboard Tetra’s ship.',
    ),
    item(
        'boomerang',
        'Boomerang',
        'Locks on to up to five targets at once. Cuts ropes and vines, and fetches what’s out of reach.',
        'The Forbidden Woods, past Mothula.',
        at('forbidden-woods'),
    ),
    item(
        'deku-leaf',
        'Deku Leaf',
        'Glide from heights while magic lasts, and blow gusts at fans and enemies.',
        'The Great Deku Tree, at the top of Forest Haven. It comes with your magic meter.',
        at('forest-haven'),
    ),
    item(
        'tingle-tuner',
        'Tingle Tuner',
        'Calls on Tingle through a Game Boy Advance link for hints and bombs.',
        'Tingle, once you free him from the jail on Windfall Island.',
        at('windfall-island'),
    ),
    item(
        'picto-box',
        'Picto Box',
        'Takes three photos at a time, for Lenzo and for figurines.',
        'In Tingle’s cell in the Windfall jail: crawl through the tunnel to the chest.',
        { ...at('windfall-island'), ...heldWith('picto-box', 'deluxe-picto-box') },
    ),
    item(
        'deluxe-picto-box',
        'Deluxe Picto Box',
        'The Picto Box in colour: a colour photo of someone lets the Nintendo Gallery carve their figurine.',
        'Lenzo on Windfall, once you finish his photo tasks and bring a Forest Firefly.',
        at('windfall-island'),
    ),
    item(
        'iron-boots',
        'Iron Boots',
        'So heavy that no wind can move you. Pressed down on springs, they launch you up when taken off.',
        'A cave on Ice Ring Isle; melt the ice with a Fire Arrow first.',
        at('ice-ring-isle'),
    ),
    item(
        'magic-armor',
        'Magic Armor',
        'A barrier that stops all harm while your magic drains.',
        'Zunari on Windfall, partway through the island trading sequence.',
        at('windfall-island'),
    ),
    item(
        'bait-bag',
        'Bait Bag',
        'Holds bait and Hyoi Pears. Bait buys chart notes from fishmen and calls rats; a pear lets you fly as a seagull.',
        'Beedle’s shop ship, for rupees.',
    ),
    item(
        'bow',
        'Hero’s Bow',
        'Arrows for eye switches, far enemies and Gohdan. Later it takes Fire, Ice and Light Arrows.',
        'The Tower of the Gods.',
        at('tower-of-the-gods'),
    ),
    item(
        'magic-arrows',
        'Fire and Ice Arrows',
        'Fire melts ice and burns wood; ice freezes enemies and lava. Each shot spends magic.',
        'The Fairy Queen, inside the Mother and Child Isles: warp there with the Ballad of Gales once Aryll is free.',
        { ...at('mother-and-child-isles'), ...heldWith('magic-arrows', 'light-arrows') },
    ),
    item(
        'light-arrows',
        'Light Arrows',
        'Destroy most foes in one shot. Puppet Ganon falls only to them.',
        'Ganon’s Tower, past Phantom Ganon in the maze.',
        at('ganons-tower-entrance'),
    ),
    item(
        'bombs',
        'Bombs',
        'Break cracked walls and boulders. From the boat they become a cannon.',
        'Niko’s second rope test aboard Tetra’s ship, moored at Windfall at night.',
        at('windfall-island'),
    ),
    item(
        'empty-bottle',
        'Bottle',
        'Holds potions, fairies, water, soup and Forest Fireflies.',
        'Four in all: Medli on Dragon Roost, catching the thief in Zunari’s shop at night on Windfall, a submarine near Bomb Island, and Beedle’s masked ship.',
    ),
    item(
        'delivery-bag',
        'Delivery Bag',
        'Holds letters and the trade goods of the island trading sequence.',
        'Quill, the Rito postman, on Dragon Roost Island.',
        at('dragon-roost-island'),
    ),
    item(
        'hookshot',
        'Hookshot',
        'Pulls you to wooden targets and pulls light things to you. With the Iron Boots on, it drags heavy statues down instead.',
        'The Wind Temple, after the Wizzrobe.',
        at('wind-temple'),
    ),
    item(
        'skull-hammer',
        'Skull Hammer',
        'Pounds stakes flat and stuns everything nearby. Breaks the Helmaroc King’s mask.',
        'The Forsaken Fortress, behind Phantom Ganon.',
        at('forsaken-fortress-sector'),
    ),
];

const equipment: ReferenceEntry[] = [
    item('heros-sword', 'Hero’s Sword', 'Your first blade.', 'Orca on Outset Island.', {
        ...at('outset-island'),
        ...heldWith('heros-sword', 'master-sword'),
    }),
    item(
        'master-sword',
        'Master Sword',
        'The blade that repels evil. It needs both sages’ songs to wake fully.',
        'Its pedestal under Hyrule Castle, beneath the sea.',
        at('hyrule-castle'),
    ),
    item(
        'heros-shield',
        'Hero’s Shield',
        'Blocks attacks; it won’t burn.',
        'Grandma on Outset Island, as you set out.',
        { ...at('outset-island'), ...heldWith('heros-shield', 'mirror-shield') },
    ),
    item(
        'mirror-shield',
        'Mirror Shield',
        'Reflects light: onto sun panels, at ghosts to make them solid, and Zelda’s arrows back at Ganondorf.',
        'The Earth Temple, from three Stalfos.',
        at('earth-temple'),
    ),
    item(
        'power-bracelets',
        'Power Bracelets',
        'Lift the heaviest rocks and stone heads.',
        'Inside Fire Mountain: freeze its lava with an Ice Arrow first.',
        at('fire-mountain'),
    ),
    item(
        'pirates-charm',
        'Pirate’s Charm',
        'Lets Tetra talk to you from far away.',
        'Tetra, on the way into the Forsaken Fortress.',
    ),
    item(
        'heros-charm',
        'Hero’s Charm',
        'Worn, it shows each enemy’s health.',
        'Mrs. Marie at the school on Windfall, for another 20 Joy Pendants after the Cabana Deed.',
        at('windfall-island'),
    ),
];

/* each bottle slot, and each content it shows, opens the bottle's entry */
function bottleEntries(): ReferenceEntry[] {
    const bottle = items.find(e => e.id === 'empty-bottle');
    if (!bottle) throw new Error('wind-waker: no bottle entry');
    return TWW_BOTTLE_SLOTS.flatMap((_, i) => [bottleSlotId(i + 1), ...TWW_BOTTLE_CONTENTS.map(c => bottleContentId(i + 1, c.id))]).map(id => ({
        ...bottle,
        id,
        item: id,
        done: has(id),
    }));
}

/** Each item's entry, shown when its inventory slot is tapped (the catalogue's itemGuide). */
export const ITEM_GUIDE: ReferenceEntry[] = [...items, ...bottleEntries(), ...equipment];
