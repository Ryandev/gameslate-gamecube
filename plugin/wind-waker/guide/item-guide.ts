import type { ReferenceEntry } from '@gameslate/sdk';
import { bottleContentId, bottleSlotId, TWW_BOTTLE_CONTENTS, TWW_BOTTLE_SLOTS } from '../items.js';
import { placeId } from '../places.js';
import { DECIPHER, SHARD_SUMMARY, SHARDS, shardSector } from './triforce.js';

/*
 * What each item does and where it is: the entry a tapped Items or Equipment slot opens (the
 * catalogue's itemGuide). Our own words, cut from the git-ignored private/wind-waker/master.md
 * and checked with `gameslate-plugin overlap`. An upgraded item counts as held through its
 * upgrade: the inventory lists the bow and the Picto Box under theirs, and the equipment row
 * draws only the best sword and shield. A place is a TWW_PLACES id (guide.test.ts).
 */

/* a detail lists what an item is for one use a line: the summary's sentences, without the stops
 * (a title's stop, as in "Mrs. Marie", ends no sentence) */
export function usesOf(summary: string): string[] {
    return summary.split(/(?<!\b(?:Mrs|Mr|Dr)\.)(?<=\.)\s+/).map(s => s.replace(/\.$/, ''));
}

export function item(
    id: string,
    title: string,
    summary: string,
    where: string,
    extra: Partial<ReferenceEntry> = {},
): ReferenceEntry {
    return { id, title, item: id, summary, where, uses: usesOf(summary), done: { has: id }, ...extra };
}

const heldWith = (...ids: string[]): Partial<ReferenceEntry> => ({
    done: { any: ids.map(id => ({ has: id })) },
});
const at = (locationId: string): Partial<ReferenceEntry> => ({ locationId });

/* in the item screen's order (pack.ts's SLOT_ORDER), then what the screen keeps elsewhere */
const items: ReferenceEntry[] = [
    item(
        'telescope',
        'Telescope',
        'Zoom in on anything too far to make out: islands, ships, lights.',
        'Your sister Aryll lends it to you as a birthday gift, at the very start on Outset Island.',
        at('outset-island'),
    ),
    item(
        'sail',
        'Sail',
        'Lets the boat catch the wind and go faster. With the wind behind you it goes fastest.',
        'Sold by Zunari in his shop on Windfall Island.',
        at('windfall-island'),
    ),
    item(
        'wind-waker',
        'Wind Waker',
        'A conductor’s baton: you play each song by swinging it in time with the beat.',
        'Your talking boat gives it to you on your first visit to Dragon Roost Island.',
    ),
    item(
        'grappling-hook',
        'Grappling Hook',
        'Swing across gaps from posts. Snatch loot from enemies. On the boat it works as a crane that hauls up sunken chests.',
        'Medli gives it to you at the top of Dragon Roost Cavern, after the Bokoblins and the Moblin guarding her are beaten.',
        at('dragon-roost-cavern'),
    ),
    item(
        'spoils-bag',
        'Spoils Bag',
        'Carries the loot enemies drop, such as feathers, jelly and seeds, for trading and potions.',
        'The chest you win from Niko’s rope-swinging challenge below deck on Tetra’s ship.',
    ),
    item(
        'boomerang',
        'Boomerang',
        'Lock on to several targets, then throw. Hits switches, stuns enemies, cuts vines and fetches what’s out of reach.',
        'The Forbidden Woods: its chest opens once Mothula is beaten.',
        at('forbidden-woods'),
    ),
    item(
        'deku-leaf',
        'Deku Leaf',
        'Glide down from high places while magic lasts, and fan out gusts that stun enemies and spin pinwheels.',
        'The Great Deku Tree gives it to you near his top, in Forest Haven.',
        { ...at('forest-haven'), reward: 'Your magic meter.' },
    ),
    item(
        'tingle-tuner',
        'Tingle Tuner',
        'Needs a linked Game Boy Advance: Tingle then drops bombs and offers other paid help.',
        'Tingle gives it to you after you open his cell in the Windfall Island jail.',
        at('windfall-island'),
    ),
    item(
        'picto-box',
        'Picto Box',
        'Stores three black-and-white pictures at a time, for Lenzo’s requests.',
        'Waiting in a chest past the crawl-space maze behind the crate in Tingle’s cell, in the Windfall jail.',
        { ...at('windfall-island'), ...heldWith('picto-box', 'deluxe-picto-box') },
    ),
    item(
        'deluxe-picto-box',
        'Deluxe Picto Box',
        'Takes pictures in full colour, which the Nintendo Gallery needs to make figurines.',
        'Lenzo on Windfall Island upgrades your Picto Box.',
        {
            ...at('windfall-island'),
            needs: ['picto-box'],
            needsText: 'His photo tasks done, and a Forest Firefly from Forest Haven brought to him.',
        },
    ),
    item(
        'iron-boots',
        'Iron Boots',
        'Too heavy for strong wind to push around. Wear them on a springboard, then take them off to be launched high.',
        'In the cave inside Ice Ring Isle, west of Forest Haven. Thaw the island with a Fire Arrow before going in.',
        { ...at('ice-ring-isle'), needs: ['magic-arrows'] },
    ),
    item(
        'magic-armor',
        'Magic Armor',
        'Wraps you in a barrier that blocks all damage while your magic drains away.',
        'Zunari on Windfall Island.',
        { ...at('windfall-island'), needsText: 'His flower-trading errand out to the island merchants, finished.' },
    ),
    item(
        'bait-bag',
        'Bait Bag',
        'Carries bait and Hyoi Pears. Bait coaxes chart notes out of fishmen and lures rats; a pear lets you steer a seagull.',
        'Sold on Beedle’s shop ship.',
    ),
    item(
        'bow',
        'Hero’s Bow',
        'Aim in first person to hit far switches and distant enemies. The same bow takes better arrows later on.',
        'Tower of the Gods; it is that tower’s treasure.',
        at('tower-of-the-gods'),
    ),
    item(
        'magic-arrows',
        'Fire and Ice Arrows',
        'Fire arrows melt ice and burn curtains; Ice arrows freeze enemies. Every shot costs some magic.',
        'The Fairy Queen gives them to you inside the Mother and Child Isles. Warp there with the Ballad of Gales.',
        {
            ...at('mother-and-child-isles'),
            ...heldWith('magic-arrows', 'light-arrows'),
            needs: ['ballad-of-gales', 'bow'],
            needsText: 'Aryll freed first.',
        },
    ),
    item(
        'light-arrows',
        'Light Arrows',
        'Kill any ordinary enemy in one shot, and are needed for the phantom swordsman’s last duel and against the marionette at the tower’s top.',
        'The last tower: a chest appears after you beat the phantom swordsman in the maze of doors.',
        at('ganons-tower-entrance'),
    ),
    item(
        'bombs',
        'Bombs',
        'Blow open cracked walls and boulders. On the boat they turn into a cannon.',
        'Niko’s second rope test, on the pirate ship moored in Windfall’s harbour beside the Bomb Shop.',
        at('windfall-island'),
    ),
    item(
        'empty-bottle',
        'Bottle',
        'Carries potions, fairies, water, soup and Forest Fireflies.',
        'Four in all: Medli’s thank-you on Dragon Roost Island; Mila, once you catch her robbing Zunari’s safe at night on Windfall; a submarine off Bomb Island, after you clear its enemies; and Beedle’s masked ship, once you hold his chart.',
    ),
    item(
        'delivery-bag',
        'Delivery Bag',
        'Carries letters, flowers, decorations and coupons.',
        'Quill, the Rito postman, gives it to you on Dragon Roost Island.',
        at('dragon-roost-island'),
    ),
    item(
        'hookshot',
        'Hookshot',
        'Fires a chain that hauls you toward what it catches. With the Iron Boots on, it pulls heavy statues down instead.',
        'The Wind Temple, after the red Wizzrobe mini-boss.',
        at('wind-temple'),
    ),
    item(
        'skull-hammer',
        'Skull Hammer',
        'Pounds peg switches flat and stuns everything nearby. Breaks armour a sword only rings off.',
        'The Forsaken Fortress on your second visit: beat the boss in the courtyard and a chest opens.',
        at('forsaken-fortress-sector'),
    ),
];

const equipment: ReferenceEntry[] = [
    item('heros-sword', 'Hero’s Sword', 'Your first blade.', 'Orca on Outset Island, after Tetra drops into the forest.', {
        ...at('outset-island'),
        ...heldWith('heros-sword', 'master-sword'),
    }),
    item(
        'master-sword',
        'Master Sword',
        'The blade that drives off evil. It is not at full power until both temples are cleared.',
        'Its pedestal in a hidden chamber, through the portal the Tower of the Gods’ bell opens.',
        at('hyrule-castle'),
    ),
    item(
        'heros-shield',
        'Hero’s Shield',
        'Blocks attacks.',
        'Grandma on Outset Island, as you leave to rescue Aryll.',
        { ...at('outset-island'), ...heldWith('heros-shield', 'mirror-shield') },
    ),
    item(
        'mirror-shield',
        'Mirror Shield',
        'Bounces light onto sun symbols and at Poes to make them solid, and turns other bright things back the way they came.',
        'The Earth Temple, in the chest you reach after the Stalfos fight.',
        at('earth-temple'),
    ),
    item(
        'power-bracelets',
        'Power Bracelets',
        'Lift huge rocks and stone heads.',
        'Inside Fire Mountain: freeze the flames round the island with an Ice Arrow before you go in.',
        { ...at('fire-mountain'), needs: ['magic-arrows'] },
    ),
    item(
        'pirates-charm',
        'Pirate’s Charm',
        'Lets the one who gave it speak to you from afar.',
        'Tetra slips it into your pocket as you are flung into the Forsaken Fortress.',
    ),
    item(
        'heros-charm',
        'Hero’s Charm',
        'Switch it on in Quest Status to see each enemy’s health bar.',
        'Mrs. Marie at the school on Windfall Island.',
        {
            ...at('windfall-island'),
            needs: ['spoils-bag'],
            needsText: '40 Joy Pendants in all, those for the Cabana Deed among them.',
        },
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
        done: { has: id },
    }));
}

/* each Triforce Shard slot: where its chart is, who reads it, where the shard lies, and the items
 * the way takes, each shown held or not (the maintainer, 2026-12-15: "like MM does") */
const shards: ReferenceEntry[] = SHARDS.map(s => ({
    id: `triforce-shard-${s.no}`,
    title: `Triforce Shard ${s.no}`,
    item: `triforce-shard-${s.no}`,
    summary: SHARD_SUMMARY,
    where: `Sunk at ${s.sunk}: haul it up with the Grappling Hook.`,
    needsText: 'Its Triforce Chart, deciphered.',
    rows: [
        { label: 'Chart', detail: s.chart },
        { label: 'Deciphering', detail: DECIPHER },
    ],
    needs: [...s.needItems],
    locationId: placeId(shardSector(s)),
    done: { has: `triforce-shard-${s.no}` },
}));

/** Each item's entry, shown when its inventory slot is tapped (the catalogue's itemGuide). */
export const ITEM_GUIDE: ReferenceEntry[] = [...items, ...bottleEntries(), ...equipment, ...shards];
