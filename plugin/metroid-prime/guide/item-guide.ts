import type { ReferenceEntry } from '@mabelguide/sdk';
import { itemGuideOf, type ItemPages, type ItemPin } from '../../metroid/item-guide.js';
import { primeItems } from '../inventory.js';
import { allPickups, namePickup, pickupId } from '../pickups.js';

/*
 * What each item does and where it lies: the page a tapped slot of the Items tab opens. Our own words;
 * the rooms are the pickup table's own, and the ways to them the doors on the disc.
 */
const FROM_THE_START = 'You have it from the start.';
const ARTIFACT = 'One of the twelve the Artifact Temple asks for.';

const PAGES: ItemPages = {
    'power-beam': ['Fires as fast as you can press. Opens blue doors. Never runs out.', FROM_THE_START],
    'ice-beam': ['Opens white doors. Freezes many creatures, and a missile then shatters them.', 'In the Antechamber of the Chozo Ruins, off the Reflecting Pool.'],
    'wave-beam': ['Opens purple doors. Its shots bend towards what you aim at. Charges the dead conduits of a door with no power.', 'In the Chapel of the Elders in Phendrana Drifts, after a fight.'],
    'plasma-beam': ['Opens red doors. Hits hardest of the four, but not far. Melts ice.', 'In Plasma Processing, at the very top of the Geothermal Core in the Magmoor Caverns.'],
    'missile-launcher': ['Fires missiles, for what a beam hardly scratches. Breaks the shield on a door. Each Missile Expansion lets you carry five more.', 'In the Hive Totem in the Chozo Ruins, after a fight.'],
    'scan-visor': ['Reads what you look at: creatures, panels, writing on the walls. Works switches and lifts.', FROM_THE_START],
    'morph-ball-bomb': ['Lays small bombs as the Morph Ball. Breaks weak walls and floors. Sets off bomb slots. A bomb under you bounces you up.', 'In the Burn Dome in the Chozo Ruins, after a fight.'],
    'power-bomb': ['One blast that fills the room. Clears rubble that other bombs can’t. Each Power Bomb Expansion lets you carry one more.', 'In the Central Dynamo of the Phazon Mines, in the electric maze under its floor.'],
    flamethrower: ['The Plasma Beam’s combo: charge it, then fire a missile, for a stream of fire. It eats missiles for as long as it burns.', 'In Storage Depot A of the Phazon Mines, behind a red door of the Mine Security Station.'],
    'thermal-visor': ['Shows heat: creatures in the dark, and the conduits of a door with no power.', 'In the Research Core in Phendrana Drifts. The lights go out as you take it.'],
    'charge-beam': ['Hold the button for a stronger shot of any beam. Draws in the energy and missiles lying near. Every missile combo starts with it.', 'In the Watery Hall in the Chozo Ruins, behind a gate that four hidden symbols open.'],
    'super-missile': ['The Power Beam’s combo: charge it, then fire a missile, for one great blast. It costs five missiles. Breaks worn statues and walls that a missile can’t.', 'High over the middle of the Observatory in Phendrana Drifts.'],
    'grapple-beam': ['Swings you across a gap from the hooks that hang over it.', 'In Storage Depot B of the Phazon Mines, behind the white door at the top of Ore Processing.'],
    'x-ray-visor': ['Sees through some walls. Shows platforms and creatures nothing else does.', 'In the Life Grove in Tallon Overworld, at the end of its tunnel.'],
    'ice-spreader': ['The Ice Beam’s combo: charge it, then fire a missile, to freeze everything round where it lands. It costs ten missiles.', 'In the Shore Tunnel in the Magmoor Caverns. A Power Bomb breaks the glass, and it lies below.'],
    'space-jump-boots': ['A second jump in the air.', 'In the Alcove, high above your ship in Tallon Overworld: the way up starts in Tallon Canyon.'],
    'morph-ball': ['Rolls you up into a ball, to go through low openings and tunnels.', 'In the Ruined Shrine in the Chozo Ruins, after a fight.'],
    'combat-visor': ['The view you have most of the time: energy, missiles, the map, and how near danger is.', FROM_THE_START],
    'boost-ball': ['A burst of speed as the Morph Ball. From side to side it takes you up a half-pipe. Turns the spinners set in some walls.', 'In Phendrana Canyon, in the tower at its far end.'],
    'spider-ball': ['Holds the Morph Ball to magnetic tracks, along walls and ceilings.', 'In the Quarantine Cave in Phendrana Drifts, after a fight.'],
    'power-suit': ['Your armour. Every suit you find after it softens blows further.', FROM_THE_START],
    'gravity-suit': ['Walk, jump and see under water as well as out of it. Softens blows more than the Varia Suit.', 'In the Gravity Chamber in Phendrana Drifts, under water.'],
    'varia-suit': ['Stands the heat that kills you without it. Softens blows.', 'In the Sunchamber in the Chozo Ruins, after a fight.'],
    'phazon-suit': ['Walk through blue Phazon unhurt. Softens blows the most.', 'In the Elite Quarters of the Phazon Mines, after a fight.'],
    wavebuster: ['The Wave Beam’s combo: charge it, then fire a missile, for a stream that finds what is near by itself. It eats missiles for as long as it runs.', 'At the top of the Tower of Light in the Chozo Ruins, past a purple door of the Ruined Shrine. Missiles knock out the tower’s blocks, and it sinks to you.'],
    'artifact-of-truth': [ARTIFACT, 'In the Artifact Temple itself.'],
    'artifact-of-strength': [ARTIFACT, 'In the Warrior Shrine, off the Monitor Station in the Magmoor Caverns.'],
    'artifact-of-elder': [ARTIFACT, 'In the Control Tower in Phendrana Drifts.'],
    'artifact-of-wild': [ARTIFACT, 'In the Sunchamber in the Chozo Ruins, when you come back to it up the Sun Tower.'],
    'artifact-of-lifegiver': [ARTIFACT, 'In the Tower Chamber in the Chozo Ruins, at the foot of the Tower of Light.'],
    'artifact-of-warrior': [ARTIFACT, 'In Elite Research in the Phazon Mines. Something in there has to be let out and beaten first.'],
    'artifact-of-chozo': [ARTIFACT, 'In the Life Grove in Tallon Overworld.'],
    'artifact-of-nature': [ARTIFACT, 'In the Lava Lake in the Magmoor Caverns, inside a pillar of stone.'],
    'artifact-of-sun': [ARTIFACT, 'In the Chozo Ice Temple in Phendrana Drifts.'],
    'artifact-of-world': [ARTIFACT, 'In the Elder Chamber, behind a white door of the Hall of the Elders in the Chozo Ruins.'],
    'artifact-of-spirit': [ARTIFACT, 'In the Storage Cave, behind a red door of Phendrana’s Edge.'],
    'artifact-of-newborn': [ARTIFACT, 'In the Phazon Mining Tunnel, deep in the Phazon Mines.'],
};

const PINS: ReadonlyMap<string, ItemPin> = new Map(
    allPickups().flatMap(({ worldId, pickup }) => {
        const { itemId } = namePickup(pickup);
        return itemId === undefined ? [] : [[itemId, { pinId: pickupId(pickup), locationId: worldId }] as const];
    }),
);

export const itemGuide: readonly ReferenceEntry[] = itemGuideOf(primeItems(), PAGES, PINS);
