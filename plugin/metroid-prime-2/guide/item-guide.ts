import type { ReferenceEntry } from '@mabelguide/sdk';
import { itemGuideOf, type ItemPages, type ItemPin } from '../../metroid/item-guide.js';
import { prime2Items } from '../inventory.js';
import { namePickup, pickupId, pickupsIn } from '../pickups.js';
import { PRIME2_WORLD_IDS } from '../worlds.js';

/*
 * What each item does and where it lies, or who gives it: the page a tapped slot of the Items tab opens.
 * Our own words; the rooms are the pickup table's own, and the ways to them the doors on the disc.
 */
const FROM_THE_START = 'You have it from the start.';
const AGON_KEY = 'One of the three that open the heart of the Dark Agon Temple.';
const TORVUS_KEY = 'One of the three that open the heart of the Dark Torvus Temple.';
const HIVE_KEY = 'One of the three that open the heart of the Hive Temple.';
const SKY_KEY = 'One of the nine the Sky Temple Gateway asks for.';
const inCache = (place: string): string => `${place}. It is in a cache that only the Dark Visor shows.`;
const gate = (colour: string): string => `Scan ${colour} gate and it opens.`;

const PAGES: ItemPages = {
    'power-beam': ['Fires as fast as you can press. Opens blue doors. Never runs out.', FROM_THE_START],
    'dark-beam': ['Opens black doors, and wakes the portals that want dark. Hurts creatures of light most. Uses dark ammo.', 'In Storage D in the Agon Wastes, past the Main Reactor.'],
    'light-beam': ['Opens white doors, and wakes the portals that want light. Hurts creatures of the dark side most. Uses light ammo.', 'In Ing Cache 1, off the Feeding Pit in Dark Agon.'],
    'annihilator-beam': ['Fires light and dark together, and its shots find their target. Opens grey doors. Uses both kinds of ammo.', 'In the Hive Temple, after a fight.'],
    'super-missile': ['The Power Beam’s combo: charge it, then fire a missile, for one great blast. It costs five missiles. Breaks a green shield on a door.', 'In the Torvus Temple, from the pirates who hold it.'],
    darkburst: ['The Dark Beam’s combo: charge it, then fire a missile, and a rift opens that pulls things in. It costs five missiles and a lot of dark ammo.', 'In Mining Station B in the Agon Wastes.'],
    sunburst: ['The Light Beam’s combo: charge it, then fire a missile, for a slow ball of light that burns what it nears. It costs five missiles and a lot of light ammo.', 'In the Grand Windchamber in the Temple Grounds.'],
    'sonic-boom': ['The Annihilator Beam’s combo: charge it, then fire a missile, and it strikes at once. It costs five missiles and a lot of both ammos.', 'In Ing Cache 2, behind a grey door in Dark Agon.'],
    'combat-visor': ['The view you have most of the time: energy, missiles, the map, and how near danger is.', FROM_THE_START],
    'scan-visor': ['Reads what you look at: creatures, panels, writing on the walls. Works switches.', FROM_THE_START],
    'dark-visor': ['Shows what slips between light and dark: hidden platforms, creatures and caches.', 'In the Dark Torvus Temple, after a fight.'],
    'echo-visor': ['Shows sound. A lock made of sound gives away what to shoot.', 'In the Aerie, at the top of Sanctuary Fortress, after a fight.'],
    'varia-suit': ['The armour you land in.', FROM_THE_START],
    'dark-suit': ['The air of Dark Aether hurts you far less.', 'In the Dark Agon Temple, after a fight.'],
    'light-suit': ['The air of Dark Aether no longer hurts you at all, nor does its dark water. Step into the beam at an energy controller to travel to another.', 'The keeper of the Great Temple gives it to you, once the energy of all three lands is back.'],
    'morph-ball': ['Rolls you up into a ball, to go through low openings and tunnels.', FROM_THE_START],
    'boost-ball': ['A burst of speed as the Morph Ball. From side to side it takes you up a half-pipe. Turns the wheels set in some walls.', 'In the Dark Torvus Arena, after a fight.'],
    'spider-ball': ['Holds the Morph Ball to magnetic tracks, along walls and ceilings.', 'In Dynamo Works in Sanctuary Fortress, after a fight.'],
    'morph-ball-bomb': ['Lays small bombs as the Morph Ball. Breaks weak walls and floors. Sets off bomb slots. A bomb under you bounces you up.', 'In the Agon Temple, after a fight.'],
    'charge-beam': ['Hold the button for a stronger shot of any beam. Draws in the energy and ammo lying near. Every missile combo starts with it.', FROM_THE_START],
    'grapple-beam': ['Swings you across a gap from the hooks that hang over it.', 'In the Sacrificial Chamber under Dark Torvus, after a fight.'],
    'space-jump-boots': ['A second jump in the air.', 'In the Judgment Pit in Dark Agon, after a fight.'],
    'gravity-boost': ['Move under water as well as out of it. In deep water, short bursts carry you up.', 'In Hydrochamber Storage under Torvus Bog, past a fight.'],
    'seeker-launcher': ['Hold the missile button to mark up to five targets, then let go. Breaks a purple shield on a door, and the locks that come five at a time.', 'In the Hall of Honored Dead, near your ship.'],
    'screw-attack': ['After a second jump, spin on through the air, up to five times. Bounces you up between walls made for it. Cuts through most creatures.', 'In the Vault in Sanctuary Fortress, across the Grand Abyss.'],
    'power-bomb': ['One blast that fills the room. Clears rubble that other bombs can’t, and breaks a yellow shield on a door. Each Power Bomb Expansion lets you carry one more.', 'In the Undertemple, on the dark side under Torvus Bog, after a fight.'],
    'missile-launcher': ['Fires missiles, for what a beam hardly scratches. Breaks a red shield on a door. Each Missile Expansion lets you carry five more.', 'By the marines’ ship in the GFMC Compound.'],
    'violet-translator': [gate('a violet'), 'The keeper of the Great Temple gives it to you as you first meet.'],
    'amber-translator': [gate('an amber'), 'From the Agon Energy Controller, when you first get there.'],
    'emerald-translator': [gate('an emerald'), 'From the Torvus Energy Controller, when you first get there.'],
    'cobalt-translator': [gate('a cobalt'), 'From the Sanctuary Energy Controller, when you first get there.'],
    'energy-transfer-module': ['Draws the stolen energy out of a dark temple’s controller, and gives it back on the side of light.', 'The keeper of the Great Temple gives it to you as you first meet.'],
    'dark-agon-key-1': [AGON_KEY, 'In the Trial Tunnel, which opens off the temple itself.'],
    'dark-agon-key-2': [AGON_KEY, 'High up in the Doomed Entry.'],
    'dark-agon-key-3': [AGON_KEY, 'In the Battleground. Its guards come in waves.'],
    'dark-torvus-key-1': [TORVUS_KEY, 'High on the wall of the Dark Torvus Arena.'],
    'dark-torvus-key-2': [TORVUS_KEY, 'In Undertemple Access, where the portal of the Hydrodynamo Shaft comes out.'],
    'dark-torvus-key-3': [TORVUS_KEY, 'Over the Venomous Pond, behind a black door of the Portal Chamber.'],
    'ing-hive-key-1': [HIVE_KEY, 'Behind a wall of the Culling Chamber, where the portal of the Hall of Combat Mastery comes out.'],
    'ing-hive-key-2': [HIVE_KEY, 'In the middle of the great sphere in the Hive Gyro Chamber.'],
    'ing-hive-key-3': [HIVE_KEY, 'In the Aerial Training Site, off Central Hive West Transport.'],
    'sky-temple-key-1': [SKY_KEY, inCache('In the Battleground in Dark Agon')],
    'sky-temple-key-2': [SKY_KEY, inCache('In the Dark Oasis in Dark Agon')],
    'sky-temple-key-3': [SKY_KEY, inCache('In the Poisoned Bog in Dark Torvus')],
    'sky-temple-key-4': [SKY_KEY, inCache('In the Dungeon under Dark Torvus')],
    'sky-temple-key-5': [SKY_KEY, inCache('In the Hive Entrance in the Ing Hive')],
    'sky-temple-key-6': [SKY_KEY, inCache('In Hive Dynamo Works in the Ing Hive')],
    'sky-temple-key-7': [SKY_KEY, inCache('In the Ing Reliquary in the Sky Temple Grounds')],
    'sky-temple-key-8': [SKY_KEY, inCache('In the Defiled Shrine in the Sky Temple Grounds')],
    'sky-temple-key-9': [SKY_KEY, inCache('In the Accursed Lake in the Sky Temple Grounds')],
};

/* what she starts with, and the translators a keeper gives her, are no pickups, so they have no mark */
const PINS: ReadonlyMap<string, ItemPin> = new Map(
    PRIME2_WORLD_IDS.flatMap(worldId =>
        pickupsIn(worldId).flatMap(p => {
            const { itemId } = namePickup(p);
            return itemId === undefined ? [] : [[itemId, { pinId: pickupId(p), locationId: worldId }] as const];
        }),
    ),
);

export const itemGuide: readonly ReferenceEntry[] = itemGuideOf(prime2Items(), PAGES, PINS);
