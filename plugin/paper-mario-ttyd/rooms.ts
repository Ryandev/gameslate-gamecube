import { guard } from '@mabelguide/sdk';

/*
 * The game's rooms a player walks about in, by the game's own names for them, and what each is
 * called here: the area's name, then our own words for the room. A room's name and pins are held
 * back until it has been visited. The scenes nobody plays in (the prologue, the voyage, the flight
 * to the moon, the ending) have no map.
 */

export interface Room {
    readonly id: string;
    readonly name: string;
}

/** The US version's build. */
export const TTYD_US_BUILD = 'G8ME01.00';

const AREAS: readonly (readonly [string, string, readonly (readonly [string, string])[]])[] = [
    ['gor', 'Rogueport', [['00', 'harbor'], ['01', 'main square'], ['02', 'east side'], ['03', 'west side'], ['04', 'station']]],
    ['tik', 'Rogueport Sewers', [
        ['00', 'underground town'], ['01', 'under the east side'], ['02', 'floating platforms'], ['03', 'hidden switch'], ['04', 'paper stairs'],
        ['05', 'the Thousand-Year Door'], ['06', 'pit entrance'], ['07', 'long pipe hall'], ['08', 'pipe behind the door'], ['11', 'purple tent'],
        ['12', 'charm shop'], ['13', 'storeroom'], ['15', 'main junction'], ['16', 'lower west pipes'], ['17', 'lower east pipes'],
        ['18', 'east canal'], ['19', 'black chest'], ['20', 'canal side room'], ['21', 'spike room'],
    ]],
    ['jon', 'Pit of 100 Trials', [
        ['00', 'floors 1 to 49'], ['01', 'floors 51 to 79'], ['02', 'floors 81 to 99'], ['03', 'rest floors 10 to 40'], ['04', 'rest floors 50 to 70'],
        ['05', 'rest floors 80 and 90'], ['06', 'floor 100'],
    ]],
    ['hei', 'Petal Meadows', [
        ['00', 'stone faces'], ['01', 'bridge'], ['02', 'east field'], ['04', 'field past the first fortress'], ['06', 'far field'], ['13', 'field with a long pipe'],
    ]],
    ['hei', 'Shhwonk Fortress', [
        ['03', 'first gate'], ['05', 'second gate'], ['07', 'statue room'], ['08', 'west end'], ['09', 'west passage'], ['10', 'center'], ['11', 'east passage'], ['12', 'east end'],
    ]],
    ['nok', 'Petalburg', [['00', 'west side'], ['01', 'east side']]],
    ['gon', 'Hooktail Castle', [
        ['00', 'gatehouse'], ['01', 'drawbridge'], ['02', 'first hall'], ['03', 'hall of bones'], ['04', 'great hall'], ['05', 'stairwell'], ['06', 'prison hall'],
        ['07', 'spike ceiling'], ['08', 'tall room'], ['09', 'upper hall'], ['10', 'tower bridge'], ['11', 'top of the tower'], ['12', 'storeroom'], ['13', 'hidden room'],
    ]],
    ['win', 'Boggly Woods', [
        ['00', 'clearing'], ['01', 'path to the tree'], ['02', 'middle path'], ['03', 'far path'], ['04', 'house, main room'], ['05', 'house, bedroom'], ['06', 'edge of the woods'],
    ]],
    ['mri', 'The Great Tree', [
        ['00', 'outside'], ['01', 'entrance hall'], ['02', 'pipe room'], ['03', 'cells'], ['04', 'upper planters'], ['05', 'bubble room'], ['06', 'long hall'],
        ['07', 'shop'], ['08', 'west hive'], ['09', 'rolling walls'], ['10', 'small room'], ['11', 'east hive'], ['12', 'junction'], ['13', 'moving floor'],
        ['14', 'deepest room'], ['15', 'locked door'], ['16', 'pool'], ['17', 'cage room'], ['18', 'lower pipes'], ['19', 'windy pipes'], ['20', 'guarded pipes'],
    ]],
    ['tou', 'Glitzville', [
        ['01', 'plaza'], ['02', 'lobby'], ['03', 'arena'], ['04', 'back corridor'], ['05', 'office'], ['06', 'storage room'], ['07', 'champion’s room'],
        ['08', 'major-league locker room'], ['09', 'second major-league locker room'], ['10', 'minor-league locker room'], ['11', 'old locker room'], ['12', 'storage back room'],
        ['13', 'air duct'],
    ]],
    ['usu', 'Twilight Town', [['00', 'west side'], ['01', 'east side']]],
    ['gra', 'Twilight Trail', [
        ['00', 'gate'], ['01', 'path'], ['02', 'shed'], ['03', 'first woods'], ['04', 'deep woods'], ['05', 'woods with weak ground'], ['06', 'end of the trail'],
    ]],
    ['jin', 'Creepy Steeple', [
        ['00', 'main hall'], ['01', 'west cloister'], ['02', 'east cloister'], ['03', 'staircase'], ['04', 'belfry'], ['05', 'treasure room'], ['06', 'cellar entrance'],
        ['07', 'chest cellar'], ['08', 'parrot’s room'], ['09', 'well bottom'], ['10', 'gate tunnel'], ['11', 'weak floor'],
    ]],
    ['muj', 'Keelhaul Key', [['00', 'beach'], ['01', 'camp'], ['02', 'jungle pipe'], ['03', 'jungle path'], ['04', 'rope bridge'], ['05', 'skull rock']]],
    ['dou', 'Pirate’s Grotto', [
        ['00', 'entrance'], ['01', 'shaft'], ['02', 'spear trap'], ['03', 'floodgate'], ['04', 'lifts'], ['05', 'waterfalls'], ['06', 'turning floor'], ['07', 'black chest'],
        ['08', 'docks'], ['09', 'bobbing barrels'], ['10', 'waves'], ['11', 'lagoon'], ['12', 'west passage'], ['13', 'east passage'],
    ]],
    ['muj', 'Pirate’s Grotto', [['10', 'hidden dock'], ['11', 'ship’s hold'], ['12', 'ship’s cabin']]],
    ['rsh', 'Excess Express', [
        ['00', 'engine'], ['01', 'cabins 1 and 2'], ['02', 'cabins 3 to 5'], ['03', 'dining car'], ['04', 'cabins 6 to 8'], ['05', 'baggage car'], ['06', 'roof'], ['07', 'rear engine'],
        ['08', 'second baggage car'],
    ]],
    ['hom', 'Riverside Station', [['00', 'platform']]],
    ['eki', 'Riverside Station', [
        ['00', 'entrance'], ['01', 'bridge stairs'], ['02', 'gear room'], ['03', 'poster room'], ['04', 'duct shaft'], ['05', 'office'], ['06', 'back stairs'],
    ]],
    ['pik', 'Poshley Heights', [['00', 'station'], ['01', 'fountain square'], ['02', 'sanctum'], ['03', 'inner sanctum'], ['04', 'main street']]],
    ['bom', 'Fahr Outpost', [['00', 'pipe field'], ['01', 'village square'], ['02', 'village houses'], ['03', 'middle field'], ['04', 'field by the village']]],
    ['moo', 'The Moon', [['00', 'landing site'], ['01', 'boulder field'], ['02', 'fortress field'], ['05', 'crater field'], ['06', 'far craters'], ['07', 'near craters']]],
    ['aji', 'X-Naut Fortress', [
        ['00', 'entrance corridor'], ['01', 'elevator hall'], ['02', 'electric floor, west'], ['03', 'crane room'], ['04', 'quiz room'], ['05', 'electric floor, east'], ['06', 'potion lab'],
        ['07', 'teleporter'], ['08', 'low ceiling'], ['09', 'changing room'], ['10', 'office'], ['11', 'storage room'], ['12', 'electric floor, long'], ['13', 'conveyor belts'],
        ['14', 'launch pad'], ['15', 'shower room'], ['16', 'bedroom'], ['17', 'computer room'], ['18', 'three locks'], ['19', 'airlock'],
    ]],
    ['las', 'Palace of Shadow', [
        ['00', 'gate'], ['01', 'long stairs'], ['02', 'first hall'], ['03', 'spike hall'], ['04', 'fire bridge'], ['05', 'tall hall'], ['06', 'second hall'], ['07', 'round hall'],
        ['08', 'double hall'], ['09', 'riddle tower, outside'], ['10', 'riddle tower, inside'], ['11', 'riddle room 1'], ['12', 'riddle room 2'], ['13', 'riddle room 3'],
        ['14', 'riddle room 4'], ['15', 'riddle room 5'], ['16', 'riddle room 6'], ['17', 'riddle room 7'], ['18', 'riddle room 8'], ['19', 'way down'], ['20', 'star switches'],
        ['21', 'floating blocks'], ['22', 'turntable'], ['23', 'broken hall'], ['24', 'clouds'], ['25', 'wide gap'], ['26', 'dark dome'], ['27', 'antechamber'], ['28', 'main hall'],
        ['29', 'last chamber'], ['30', 'last stairs'],
    ]],
    ['kpa', 'Bowser', [['02', 'first stage'], ['03', 'second stage'], ['04', 'second stage, the end'], ['05', 'third stage'], ['06', 'third stage, the end']]],
    ['yuu', 'Pianta Parlor', [['00', 'plane game'], ['01', 'boat game'], ['02', 'tube game'], ['03', 'paper game']]],
];

export const ROOMS: readonly Room[] = AREAS.flatMap(([area, title, rooms]) => rooms.map(([no, name]) => ({ id: `${area}_${no}`, name: `${title}: ${name}` })));

/** The name of the area a room is in. */
export const areaOf = (id: string): string => getRoom(id).name.split(':')[0] ?? id;

const BY_ID: ReadonlyMap<string, Room> = new Map(ROOMS.map(r => [r.id, r]));

/* the train's cars are kept three times over, by day, at dusk and by night: one place each */
const TRAIN_CAR = /^(rsh_\d\d)_[abc]$/;

/** The room the game means by its own name for a map; none for a scene nobody plays in. */
export const findRoom = (map: string): Room | undefined => BY_ID.get(TRAIN_CAR.exec(map)?.[1] ?? map);

/** The folder a room's map is in on the disc. */
export const folderOf = (id: string): string => `m/${id}${id.startsWith('rsh_') ? '_a' : ''}`;

export function getRoom(id: string): Room {
    const room = BY_ID.get(id);
    guard(room !== undefined, () => `paper-mario-ttyd: no room ${id}`);
    return room;
}
