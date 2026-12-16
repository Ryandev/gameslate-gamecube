/*
 * Every chart in the GameCube game, one row each: 41 Treasure Charts and 8 Triforce Charts. Where the
 * chart itself is, what it takes to get it, the sea square its chest is sunk in, and what the chest
 * holds. Our own words, cut from the git-ignored private/wind-waker/master-charts.md and checked with
 * `gameslate-plugin overlap`. GameCube game only (the HD remake adds charts 42-46 and swaps five
 * Triforce Charts for treasure). Numbers are the game's own, as the item screen shows them. A sunken
 * chest is lifted with the Grappling Hook on the boat, from the beam of light the chart shows.
 */

export type ChartKind = 'treasure' | 'triforce';

export interface ChartGuide {
    /** a stable kebab id: 'treasure-chart-7', 'triforce-chart-3' */
    readonly id: string;
    /** the chart's number as the game numbers it (Treasure Chart 1-41, Triforce Chart 1-8) */
    readonly no: number;
    readonly kind: ChartKind;
    /** short name for the row */
    readonly name: string;
    /** where the chart itself is found and what getting it takes, one to three sentences */
    readonly where: string;
    /** the sea square its sunken chest lies in, as the chart grid names it: letter A-G, number 1-7 */
    readonly square: string;
    /** the island or reef that square is named for */
    readonly place: string;
    /** what the sunken chest holds */
    readonly treasure: string;
    /** catalogue item ids it takes: to get the chart, then to salvage the chest */
    readonly needItems: readonly string[];
    /** true for a chart a save can lose for good (none the sources name) */
    readonly missable?: boolean;
}

/** The game's room number (1-49) of a chart-grid square: rows of seven, letters across (A-1 is 1, G-7 is 49). */
export function squareRoom(square: string): number {
    const column = 'ABCDEFG'.indexOf(square.charAt(0));
    const row = Number(square.charAt(2));
    if (!/^[A-G]-[1-7]$/.test(square)) throw new Error(`wind-waker: ${square} is not a chart square`);
    return (row - 1) * 7 + column + 1;
}

/* what the reefs, the submarines and the lookout platforms ask for is the same every time */
/* the boat's cannon fires Bombs and is fitted only once the Bombs are held (d_a_ship.cpp's
 * checkGetItem(dItemNo_BOMB_BAG_e)), and a warship takes damage from a bomb (d_a_oship.cpp) */
const REEF = 'Sail into the reef once Aryll is rescued, sink the warships, then shoot out every cannon on its walls with the boat’s cannon.';
const SILVER = 'A Silver Rupee (200).';
const HEART = 'A Piece of Heart.';

const treasure = (
    no: number,
    name: string,
    where: string,
    square: string,
    place: string,
    contents: string,
    ...needItems: string[]
): ChartGuide => ({
    id: `treasure-chart-${no}`,
    no,
    kind: 'treasure',
    name,
    where,
    square,
    place,
    treasure: contents,
    needItems: [...new Set([...needItems, 'grappling-hook'])],
});

export const TREASURE_CHARTS: readonly ChartGuide[] = [
    treasure(1, 'Chart 1: Forbidden Woods', 'Inside the Forbidden Woods, in a chest up high that an eye-plant clings to. Clear the plant with the Boomerang and float up with the Deku Leaf.', 'E-5', 'Private Oasis', SILVER, 'boomerang', 'deku-leaf'),
    treasure(2, 'Chart 2: Skull Necklaces', 'Windfall Island: hand the rich man (Maggie’s father) 20 Skull Necklaces from the Spoils Bag, once the girls are rescued from the Forsaken Fortress.', 'B-3', 'Rock Spire Isle', HEART, 'spoils-bag'),
    treasure(3, 'Chart 3: Forest Haven', 'Forest Haven: head for the island’s summit and let the Deku Leaf carry you to a chest on a ledge of its own.', 'E-3', 'Eastern Fairy Island', SILVER, 'deku-leaf'),
    treasure(4, 'Chart 4: Beedle’s shop', 'Beedle’s Special Shop Ship, anchored by Rock Spire Isle, sells it for 900 Rupees, more than the starting wallet holds.', 'D-6', 'Southern Fairy Island', HEART, 'wallet-1000'),
    treasure(5, 'Chart 5: Wind Temple', 'Inside the Wind Temple: pull the stone faces off the wall with the Hookshot in Iron Boots and beat the guards hidden behind them.', 'G-4', 'Thorned Fairy Island', HEART, 'hookshot', 'iron-boots'),
    treasure(6, 'Chart 6: the Compass room', 'Tower of the Gods, in the room with the Compass: shoot the eye above to open a hidden alcove with the chest.', 'D-4', 'Six-Eye Reef', SILVER),
    treasure(7, 'Chart 7: Battleship game', 'Windfall Island, the cannonball game across from the school: win it a second time.', 'B-1', 'Star Island', SILVER),
    treasure(8, 'Chart 8: Horseshoe Island cave', 'Horseshoe Island: finish the golf puzzle, drop into the hole and beat the Mothula and the wingless ones with it. The chest is inside.', 'A-3', 'Western Fairy Island', SILVER),
    treasure(9, 'Chart 9: Crescent Moon submarine', 'The submarine off Crescent Moon Island: go in and clear out the enemies, wave after wave.', 'A-7', 'Horseshoe Island', SILVER),
    treasure(10, 'Chart 10: Crescent Moon chest', 'Crescent Moon Island: a chest in plain view on the reef, guarded by two Blue ChuChus.', 'C-3', 'Tingle Island', SILVER),
    treasure(11, 'Chart 11: Dragon Roost Cavern', 'Dragon Roost Cavern has two chart chests (this one and chart 39). One appears when you light a torch after clearing its room; the other sits across a gap on the west side, where you swing over with the Grappling Hook.', 'E-1', 'Crescent Moon Island', HEART, 'grappling-hook'),
    treasure(12, 'Chart 12: Earth Temple mirrors', 'Earth Temple, lowest floor: in the room of mirrors, break through the west wall with the light, then beat the three Stalfos inside.', 'B-6', 'Five-Eye Reef', SILVER, 'command-melody'),
    treasure(13, 'Chart 13: Two-Eye Reef', `${REEF} Then glide across to the chest with the Deku Leaf.`, 'G-1', 'Overlook Island', 'The Secret Cave Chart, which marks every secret cave.', 'deku-leaf'),
    treasure(14, 'Chart 14: Headstone submarine', 'The submarine northeast of Headstone Island: go inside and defeat the enemies.', 'E-4', 'Tower of the Gods', SILVER),
    treasure(15, 'Chart 15: Forbidden Woods jail', 'Forbidden Woods, an optional room north of the basement: climb up with the wind lift and drop a Bomb from above onto the jail.', 'E-7', 'Angular Isles', HEART, 'bombs', 'deku-leaf'),
    treasure(16, 'Chart 16: Seven-Star platforms', 'Seven-Star Isles: climb the three lookout platforms and beat the Wizzrobes on them.', 'C-6', 'Shark Island', SILVER),
    treasure(17, 'Chart 17: Barrel game', 'Spectacle Island’s barrel-shooting game: win it a second time.', 'E-6', 'Ice Ring Isle', SILVER),
    treasure(18, 'Chart 18: Auction', 'Windfall Island auction, which runs at night only (the Song of Passing moves the clock). Win it by outbidding the rest.', 'D-2', 'Windfall Island', 'A single Rupee, as a joke.', 'song-of-passing'),
    treasure(19, 'Chart 19: Four-Eye Reef', `${REEF} Then glide across with the Deku Leaf.`, 'G-2', 'Flight Control Platform', 'The Island Hearts Chart, which marks every island with a Piece of Heart.', 'bombs', 'deku-leaf'),
    treasure(20, 'Chart 20: Earth Temple fog', 'Earth Temple, B1: the foggy room of Floormasters. Beat them all and the chest appears.', 'F-5', 'Bomb Island', HEART, 'command-melody'),
    treasure(21, 'Chart 21: Cyclops Reef', `${REEF} Then glide across with the Deku Leaf.`, 'C-4', 'Cyclops Reef', 'The Light Ring Chart.', 'bombs', 'deku-leaf'),
    treasure(22, 'Chart 22: Fairy Island submarine', 'Northern Fairy Island’s submarine: fight across the rafts, swing over on the ropes and enter the back cabin.', 'C-2', 'Spectacle Island', SILVER),
    treasure(23, 'Chart 23: Battleship record', 'Windfall Island, the cannonball game again: beat the best score.', 'A-6', 'Diamond Steppe Island', HEART),
    treasure(24, 'Chart 24: Lenzo’s secret', 'Windfall Island: enter Lenzo’s studio by the upper outer door, crawl through the wall hole, photograph Lenzo with Minenco and show it to the gossiping ladies near Zunari’s shop.', 'C-1', 'Northern Fairy Island', SILVER, 'picto-box'),
    treasure(25, 'Chart 25: Aldo’s ledge', 'Cliff Plateau Isles: the chest by Aldo’s spot, which Bombs or Fire Arrows open.', 'A-1', 'Forsaken Fortress', SILVER),
    treasure(26, 'Chart 26: Six-Eye Reef', `${REEF} The cannons here stay quiet until your return to the Forsaken Fortress is behind you. Then glide across with the Deku Leaf.`, 'D-3', 'Northern Triangle Island', 'The Octo Chart, which marks every Big Octo.', 'bombs', 'deku-leaf'),
    treasure(27, 'Chart 27: Private Oasis ledge', 'Private Oasis: the high plateau, reached with the Deku Leaf or, more easily, the Hookshot.', 'G-3', 'Star Belt Archipelago', SILVER, 'deku-leaf'),
    treasure(28, 'Chart 28: Horseshoe chest', 'Horseshoe Island: a chest on a high spot the Deku Leaf reaches, beside the golf puzzle.', 'A-5', 'Needle Rock Isle', SILVER, 'deku-leaf'),
    treasure(29, 'Chart 29: Lenzo’s balcony', 'Windfall Island: ride the windmill gondolas to the balcony above Lenzo’s studio and open the chest.', 'B-2', 'Mother and Child Isles', SILVER),
    treasure(30, 'Chart 30: Tower of the Gods knights', 'Tower of the Gods, the room with two Armos Knights: the wind symbol there calls up a chest when you play the Wind’s Requiem on it; Bombs feed the knights.', 'E-2', 'Pawprint Isle', HEART, 'winds-requiem', 'wind-waker', 'bombs'),
    treasure(31, 'Chart 31: Full moon', 'Windfall Island: in daylight, the young man on the steps wants a photo of a full moon.', 'F-6', 'Forest Haven', HEART, 'picto-box'),
    treasure(32, 'Chart 32: Three-Eye Reef', `${REEF} Then glide across with the Deku Leaf.`, 'F-7', 'Boating Course', 'The Sea Hearts Chart, which marks the sunken Pieces of Heart.', 'bombs', 'deku-leaf'),
    treasure(33, 'Chart 33: Minenco’s picture', 'Windfall Island: show Minenco a picture of herself.', 'G-7', 'Five-Star Isles', HEART, 'picto-box'),
    treasure(34, 'Chart 34: Salvage crew', 'Talk to the salvage crew near Eastern Triangle Island, after Farore’s Pearl has been placed there.', 'F-4', 'Eastern Triangle Island', SILVER),
    treasure(35, 'Chart 35: Wind Temple floor', 'Wind Temple, lowest floor: in the room opposite the Wizzrobe mini-boss, break the weak floor panels in Iron Boots.', 'B-5', 'Islet of Steel', SILVER, 'iron-boots'),
    treasure(36, 'Chart 36: Ice Ring Isle', 'Ice Ring Isle: a chest frozen in ice on the east side; a Fire Arrow thaws it.', 'G-5', 'Bird’s Peak Rock', SILVER, 'magic-arrows', 'bow'),
    treasure(37, 'Chart 37: Rock Spire grotto', 'Rock Spire Isle, in the grotto: light the torches, then beat the Keese that swarm out.', 'F-3', 'Fire Mountain', SILVER),
    treasure(38, 'Chart 38: Auction', 'Windfall Island auction, which runs at night only. A second prize you can win there.', 'A-4', 'Three-Eye Reef', HEART, 'song-of-passing'),
    treasure(39, 'Chart 39: Dragon Roost Cavern', 'Dragon Roost Cavern has two chart chests (this one and chart 11). One appears when you light a torch after clearing its room; the other sits across a gap on the west side, where you swing over with the Grappling Hook.', 'F-2', 'Dragon Roost Island', SILVER, 'grappling-hook'),
    treasure(40, 'Chart 40: Southern Fairy platforms', 'Southern Fairy Island: wreck the cannons on the lookout platforms, then glide to the far platform with the Deku Leaf.', 'C-7', 'Headstone Island', SILVER, 'deku-leaf'),
    treasure(41, 'Chart 41: Five-Eye Reef', `${REEF} Then float across the cliffs with the Deku Leaf.`, 'A-2', 'Four-Eye Reef', 'The Great Fairy Chart, which marks every Great Fairy.', 'bombs', 'deku-leaf'),
];

/** what Tingle asks for reading a Triforce Chart: a Triforce Chart row's Needs line, not its where */
export const TINGLE_FEE =
    'Tingle on Tingle Island reads each Triforce Chart for 398 Rupees; all eight come to 3,184. The starting wallet is too small, so earn a wallet upgrade first.';

const triforce = (
    no: number,
    name: string,
    where: string,
    square: string,
    place: string,
    ...needItems: string[]
): ChartGuide => ({
    id: `triforce-chart-${no}`,
    no,
    kind: 'triforce',
    name,
    where,
    square,
    place,
    treasure: `Triforce Shard ${no}.`,
    needItems: [...needItems, 'grappling-hook'],
});

export const TRIFORCE_CHARTS: readonly ChartGuide[] = [
    triforce(1, 'Islet of Steel’s chart', 'Islet of Steel: sink the warship at its mouth, sail in, climb the stairs and play the Wind’s Requiem on the wind symbol.', 'B-4', 'Greatfish Isle', 'bombs', 'wind-waker', 'winds-requiem'),
    triforce(2, 'Private Oasis’s chart', 'Private Oasis, once you hold the Cabana Deed (Mrs. Marie’s, for 20 Joy Pendants): show it at the door, shoot the ceiling bar with the Grappling Hook to put out the fire, drop down the chimney, smash the pegs in the maze with the Skull Hammer and play the Requiem at the end.', 'D-1', 'Gale Isle', 'delivery-bag', 'skull-hammer', 'wind-waker', 'winds-requiem'),
    triforce(3, 'Bird’s Peak Rock’s chart', 'Bird’s Peak Rock: climb up with the Grappling Hook, call a seagull with a Hyoi Pear and fly it into every crystal switch, then play the Requiem on the Triforce tile.', 'C-5', 'Stone Watcher Island', 'bait-bag', 'wind-waker', 'winds-requiem'),
    triforce(4, 'The Ghost Ship’s chart', 'The Ghost Ship, which sails at night and shows up at a different island with each moon. Bring the Ghost Ship Chart from Diamond Steppe Island (Hookshot up its palm tree) to board it; inside, beat the Poes and the Wizzrobe and open the chest.', 'B-7', 'Outset Island', 'hookshot'),
    triforce(5, 'The golden gunboat’s chart', 'Northwest of Needle Rock Isle: sink the golden gunboat among the patrol and lift the chest it leaves on the seabed.', 'G-6', 'Cliff Plateau Isles', 'bombs'),
    triforce(6, 'Savage Labyrinth’s chart', 'Savage Labyrinth, under Outset Island: glide to the cliff with the carved head, heave it with the Power Bracelets and fight down thirty floors, then play the Requiem on the wind symbol.', 'D-5', 'Southern Triangle Island', 'deku-leaf', 'power-bracelets', 'wind-waker', 'winds-requiem'),
    triforce(7, 'Stone Watcher Island’s chart', 'Stone Watcher Island: lift the stone head with the Power Bracelets, clear the battle rooms and the two knights, then play the Requiem on the blue emblem.', 'F-1', 'Seven-Star Isles', 'power-bracelets', 'wind-waker', 'winds-requiem'),
    triforce(8, 'Overlook Island’s chart', 'Overlook Island: Hookshot up the palm trees to the hole, clear the battle rooms, then play the Requiem on the wind crest.', 'D-7', 'Two-Eye Reef', 'hookshot', 'wind-waker', 'winds-requiem'),
];

export const CHARTS: readonly ChartGuide[] = [...TREASURE_CHARTS, ...TRIFORCE_CHARTS];
