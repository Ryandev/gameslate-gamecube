/*! Derived from zeldaret/tww (CC0-1.0): the object names (d_stage.cpp's l_objectName) and stage names of where each step of the story happens */
import { guardNotNull } from '@mabelguide/sdk';
import { SHARDS, shardSector } from './triforce.js';

/*
 * Where each step of the walkthrough is: the place whose map it's pinned on, and what on the
 * player's own disc marks the spot there. Names only: the position is read from the disc as the map
 * is built (tools/step-pins.ts), so none is written here (data-licensing.md).
 */

/** What marks a step's spot in its place's rooms. */
export type Spot =
    /** a doorway into a stage: the room's collision, or a hole Link drops through; `exit`: only the
     * room's exit of that number, for a stage with two doors to one place */
    | { door: string; exit?: number }
    /** where the game puts an object or a person, by its name in the stage files; `every`: at each of
     * them; `layers`: only as these layers of the room place them, for someone who moves with the story */
    | { actor: string; every?: true; layers?: string }
    /** a way in that's neither: where the game starts one of its stage's events, by its number */
    | { event: number }
    /** a chest, by its save table and number */
    | { chest: readonly [table: number, no: number] }
    /** every spot a Triforce Chart's shard may lie at */
    | { chartSpots: number }
    /** the middle of the island */
    | { island: true };

export interface StepSpot {
    /** the place's name (stages.ts) */
    readonly place: string;
    /** the sea's sector to sail to for it, marked on the whole Great Sea */
    readonly island: string;
    /** tried in order: the first the rooms have is the pin */
    readonly find: readonly Spot[];
    /** for a spot behind a door the player may be on either side of (a boss in a room of its own):
     * the way to it, marked too on the map of the place before, so the goal is in sight from either side of the door */
    readonly way?: { readonly place: string; readonly find: readonly Spot[] };
}

/** A step's pin, on its place's map. */
export const stepPinId = (step: string): string => `next_${step}`;
/** The mark at the way to a step's place, beside the step's own pin in it. */
export const wayPinId = (step: string): string => `${stepPinId(step)}_way`;
/** The same spot's pin for a quest's Show on map, which is there whatever Next is (TWW-71). */
export const spotPinId = (step: string): string => `spot_${step}`;
export const chartStepId = (no: number): string => `chart_${no}`;
export const shardStepId = (no: number): string => `shard_${no}`;

const ISLAND: Spot = { island: true };
const door = (stage: string): Spot => ({ door: stage });
/** the sea stage's event ("fall") that takes Link through the waterfall into Makar's cave */
const THROUGH_THE_WATERFALL: Spot = { event: 0x38 };
const actor = (name: string): Spot => ({ actor: name });

/** On an island: its own spot, or the island where the disc has none for it. */
const on = (island: string, ...find: Spot[]): StepSpot => ({ place: island, island, find: [...find, ISLAND] });
/** Inside a place reached from an island. */
const inside = (place: string, island: string, ...find: Spot[]): StepSpot => ({ place, island, find });

const DRAGON_ROOST = 'Dragon Roost Island';
const FOREST_HAVEN = 'Forest Haven';
const FORTRESS = 'Forsaken Fortress Sector';
const TOWER = 'Tower of the Gods Sector';

const cavern = (stage: string) => inside('Dragon Roost Cavern', DRAGON_ROOST, door(stage));
const woods = (stage: string) => inside('Forbidden Woods', FOREST_HAVEN, door(stage));
const haven = (name: string) => inside('Forest Haven Interior', FOREST_HAVEN, actor(name));
const tower = (spot: Spot) => inside('Tower of the Gods', TOWER, spot);
const earth = (stage: string) => inside('Earth Temple', 'Headstone Island', door(stage));
const wind = (stage: string) => inside('Wind Temple', 'Gale Isle', door(stage));
/** A boss where the game puts it in its own room, and the door to that in the place before. */
const boss = (room: string, name: string, before: StepSpot): StepSpot => ({ place: room, island: before.island, find: [actor(name)], way: { place: before.place, find: before.find } });
const rematch = (stage: string, room: string, name: string) => boss(room, name, inside("Ganon's Tower Entrance", TOWER, door(stage)));

/** The sword's chamber, from inside the castle, and the castle's front door for one still outside. */
const SWORD_CHAMBER: StepSpot = { ...inside('Hyrule Castle Interior', TOWER, door('kenroom')), way: { place: 'Hyrule Castle', find: [door('Hyroom')] } };

/** Where the light stands that takes him up to the sea, and the castle's front door for one still inside. */
const CASTLE_LIGHT: StepSpot = { place: 'Hyrule Castle', island: TOWER, find: [actor('Ghrwp')], way: { place: 'Hyrule Castle Interior', find: [door('Hyrule')] } };
/** The castle's lower door, out to the barrier's side. */
const CASTLE_BACK_DOOR: Spot = { door: 'Hyrule', exit: 1 };

/* the way in to each chart, where the island has a doorway of its own */
const CHART_DOORS: ReadonlyMap<number, string> = new Map([[1, 'ShipD'], [3, 'TF_03'], [6, 'Cave09'], [7, 'TF_01'], [8, 'TF_02']]);
const chartSpot = (no: number, island: string): StepSpot => {
    const stage = CHART_DOORS.get(no);
    return stage === undefined ? on(island) : on(island, door(stage));
};

/** The steps with no pin, and the place each is at: no disc says where on it. The Ghost Ship is at the
 * island tonight's moon picks, and the moon comes from the save's day and hour (dKy_moon_type_chk),
 * which the pack doesn't read: a mark at any one island would be wrong most nights. */
export const UNMARKED_STEPS: ReadonlyMap<string, string> = new Map([[chartStepId(4), 'The Great Sea']]);

/** Each step's spot, by the step's id. */
export const STEP_SPOTS: ReadonlyMap<string, StepSpot> = new Map([
    ['telescope', on('Outset Island', actor('Ls1'))],
    ['sword', on('Outset Island', door('Ojhous'))],
    ['fairy_woods', on('Outset Island', door('A_mori'))],
    ['shield', on('Outset Island', door('LinkRM'))],
    /* Outset loads layers 2 and 3 from the scene in the woods until Link sails with the pirates (getLayerNo) */
    ['pirates_charm', on('Outset Island', { actor: 'Zl1', layers: '23' })],
    ['sneak_in', inside('Forsaken Fortress Exterior (1st visit)', FORTRESS, door('Mjtower'))],
    ['sail', on('Windfall Island', actor('Rsh1'))],
    ['wind_waker', on(DRAGON_ROOST)],
    ['winds_requiem', on(DRAGON_ROOST, actor('Hr'))],
    ['delivery_bag', on(DRAGON_ROOST, door('Atorizk'))],
    ['cavern', inside('Dragon Roost Cavern Entrance', DRAGON_ROOST, door('M_NewD2'))],
    ['grappling_hook', cavern('M_Dra09')],
    ['gohma', boss('Dragon Roost Cavern Gohma Boss Room', 'Btd', cavern('M_DragB'))],
    ['dins_pearl', on(DRAGON_ROOST)],
    ['deku_leaf', haven('itemDek')],
    ['boomerang', woods('kinMB')],
    ['kalle_demos', boss('Forbidden Woods Kalle Demos Boss Room', 'Bkm', woods('kinBOSS'))],
    ['farores_pearl', haven('De1')],
    ['greatfish_isle', on('Greatfish Isle')],
    ['password', on('Windfall Island', door('Obombh'))],
    ['bombs', on('Windfall Island', actor('Pirates'))],
    ['nayrus_pearl', on('Outset Island', door('Pjavdou'), actor('Ajav'))],
    ['place_dins_pearl', on('Northern Triangle Island', actor('Doguu'))],
    ['place_farores_pearl', on('Eastern Triangle Island', actor('Doguu'))],
    ['place_nayrus_pearl', on('Southern Triangle Island', actor('Doguu'))],
    ['command_melody', tower(actor('Hsh'))],
    ['bow', tower(door('SirenMB'))],
    ['gohdan', boss('Tower of the Gods Gohdan Boss Room', 'Bst', tower(door('SirenB')))],
    ['master_sword', inside('Hyrule Castle Interior', TOWER, door('kenroom'))],
    ['castle_way_out', CASTLE_LIGHT],
    ['skull_hammer', on(FORTRESS, { chest: [0, 16] })],
    ['helmaroc', boss('Forsaken Fortress Tower (2nd visit)', 'Bdk', inside(FORTRESS, FORTRESS, door('M2tower')))],
    ['fortress_top', inside('Forsaken Fortress Tower (2nd visit)', FORTRESS, door('M2ganon'))],
    ['sword_chamber', SWORD_CHAMBER],
    ['castle_left_again', CASTLE_LIGHT],
    /* the wind god waits at several places, so each is marked, on the whole sea */
    ['ballad_of_gales', inside('The Great Sea', 'Mother and Child Isles', { actor: 'Ytrnd00', every: true })],
    ['fire_and_ice_arrows', on('Mother and Child Isles')],
    ['power_bracelets', on('Fire Mountain', door('MiniKaz'))],
    ['earth_gods_lyric', on('Headstone Island', door('Edaichi'))],
    ['medli', on(DRAGON_ROOST, actor('Md1'))],
    ['mirror_shield', earth('M_DaiMB')],
    ['jalhalla', boss('Earth Temple Jalhalla Boss Room', 'big_pow', earth('M_DaiB'))],
    ['iron_boots', on('Ice Ring Isle', door('MiniHyo'))],
    ['wind_gods_aria', on('Gale Isle', door('Ekaze'))],
    ['makar', on(FOREST_HAVEN, THROUGH_THE_WATERFALL)],
    ['hookshot', wind('kazeMB')],
    ['molgera', boss('Wind Temple Molgera Boss Room', 'Bwd', wind('kazeB'))],
    ['bigger_wallet', on('Northern Fairy Island', door('Fairy01'))],
    ['cabana_deed', on('Windfall Island', door('Nitiyou'))],
    ['ghost_ship_chart', on('Diamond Steppe Island', door('WarpD'))],
    ...SHARDS.filter(s => !UNMARKED_STEPS.has(chartStepId(s.no))).map((s): [string, StepSpot] => [chartStepId(s.no), chartSpot(s.no, s.chartAt)]),
    ['free_tingle', on('Windfall Island', door('Pnezumi'))],
    ['charts', on('Tingle Island', actor('Tc'))],
    ...SHARDS.map((s): [string, StepSpot] => [shardStepId(s.no), on(shardSector(s), { chartSpots: s.no })]),
    ['castle_basement', SWORD_CHAMBER],
    /* the tower's own door: the barrier's spot is the middle of its ring, under the castle, and it is cut from the edge (d_a_obj_barrier.cpp) */
    ['return_to_hyrule', { ...inside('Hyrule Castle', TOWER, door('GanonA')), way: { place: 'Hyrule Castle Interior', find: [CASTLE_BACK_DOOR] } }],
    ['gohma_again', rematch('GanonB', 'Gohma Rematch', 'Btd')],
    ['kalle_demos_again', rematch('GanonD', 'Kalle Demos Rematch', 'Bkm')],
    ['jalhalla_again', rematch('GanonE', 'Jalhalla Rematch', 'big_pow')],
    ['molgera_again', rematch('GanonC', 'Molgera Rematch', 'Bwd')],
    ['light_arrows', inside("Ganon's Tower Maze", TOWER, { chest: [8, 0] })],
    ['puppet_ganon', boss("Ganon's Tower Puppet Ganon", 'Bgn', inside("Ganon's Tower Stairs To Puppet Ganon", TOWER, door('GanonK')))],
    ['ganondorf', inside("Ganon's Tower - Rooftop", TOWER, actor('Gnd'))],
] satisfies Array<[string, StepSpot]>);

export function getStepSpot(step: string): StepSpot {
    const spot = STEP_SPOTS.get(step);
    guardNotNull(spot, `wind-waker: step ${step} has no spot`);
    return spot;
}
