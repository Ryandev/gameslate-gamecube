/*! Derived from projectPiki/pikmin2 (CC0-1.0): the order of the ship's kit (OlimarData's items, EquipItemList) and what each piece changes (Navi, NaviWhistle, GameLightMgr and others) */
import type { CatalogueItem, CatalogueLayout, Condition, ReferenceEntry } from '@mabelguide/sdk';
import { caveFlag, hasBeen } from './flags.js';
import { AREAS } from './stages.js';
import { treasureId, unknownPin } from './treasures.js';

/*
 * What the ship makes of some treasures, as the game's own Items screen lists them: each works for
 * both captains from the moment the ship has its treasure. One he hasn't got has no name: having
 * been where it lies isn't having seen it.
 */

interface Piece {
    readonly id: string;
    /** the treasure it is made of, by its place in the game's list of them */
    readonly index: number;
    readonly name: string;
    readonly does: string;
    /** the cave it lies in and the sublevels it may be on; an area's, when it lies above ground */
    readonly place: string;
    readonly levels: readonly number[];
    /** a creature there has it */
    readonly held: boolean;
    /** the area it opens, which goes by its name once he has been there */
    readonly opens?: string;
}

const piece = (id: string, index: number, name: string, place: string, levels: readonly number[], held: boolean, does: string, opens?: string): Piece => ({ id, index, name, place, levels, held, does, ...(opens ? { opens } : {}) });

/** In the order of the game's Items screen, row by row. */
export const KIT: readonly Piece[] = [
    piece('mega-tweeter', 2, 'Mega Tweeter', 'shower-room', [7], true, 'Your whistle’s ring grows wider.'),
    piece('pluckaphone', 3, 'Pluckaphone', 'submerged-castle', [1, 2, 3, 4, 5], true, 'Your whistle pulls sprouts out of the ground, so you needn’t pluck them one by one.'),
    piece('solar-system', 4, 'Solar System', 'subterranean-complex', [9], true, 'More light around you in the dark of the caves.'),
    piece('metal-suit-z', 5, 'Metal Suit Z', 'snagret-hole', [7], true, 'Whatever hits a captain hurts less.'),
    piece('scorch-guard', 6, 'Scorch Guard', 'bulblax-kingdom', [7], true, 'Fire does nothing to a captain. It does nothing for the Pikmin.'),
    piece('anti-electrifier', 1, 'Anti-Electrifier', 'gluttons-kitchen', [6], true, 'Electricity does nothing to a captain. It does nothing for the Pikmin.'),
    piece('rush-boots', 7, 'Rush Boots', 'frontier-cavern', [8], true, 'Both captains run faster, and no wind blows them over.'),
    piece('rocket-fist', 0, 'Rocket Fist', 'frontier-cavern', [5], true, 'Punches follow one another, and the third is the big one: keep pressing the A Button.'),
    piece('treasure-gauge', 8, 'Treasure Gauge', 'hole-of-beasts', [5], true, 'A needle on the screen shows how near the next treasure is, above ground and down a cave.'),
    piece('sphere-chart', 10, 'Sphere Chart', 'emergence-cave', [2], false, 'Opens another area to land in.', 'awakening-wood'),
    piece('survey-chart', 11, 'Survey Chart', 'awakening-wood', [], false, 'Opens another area to land in.', 'perplexing-pool'),
    piece('napsack', 9, 'Napsack', 'white-flower-garden', [5], true, 'Hold the X Button a moment and you lie down: Pikmin nearby carry you home.'),
];

const levelsOf = (levels: readonly number[]): string => (levels.length > 1 ? `sublevels ${levels[0]} to ${levels.at(-1)}` : `sublevel ${levels[0]}`);

interface Lying {
    readonly been: Condition;
    readonly where: string;
    readonly pins: NonNullable<ReferenceEntry['pins']>;
}

function lying({ id, place, levels, held, index }: Piece): Lying[] {
    return AREAS.flatMap(area => {
        const treasure = treasureId('kit', index);
        /* its pin has another id once the ship has it, for it has its name then */
        const above = [{ when: { has: id }, locationId: area.id, pinId: treasure }, { locationId: area.id, pinId: unknownPin(treasure) }];
        if (area.id === place) return [{ been: hasBeen(area.id), where: `Above ground in the ${area.name}.`, pins: above }];
        const cave = area.caves.find(c => c.id === place);
        return cave ? [{ been: { flag: caveFlag(cave.id) }, where: `${cave.name}, ${levelsOf(levels)}.${held ? ' A creature has it: beat it first.' : ''}`, pins: [{ locationId: area.id, pinId: cave.id }] }] : [];
    });
}

export const kitItems: readonly CatalogueItem[] = KIT.map(p => ({ id: p.id, label: p.name, icon: p.id, revealWhen: { has: p.id } }));

/** What a tap on a piece says: two of one that opens an area, for that has its name only once he has been there.
 * One he chose to reveal says where it lies only once he has been there: the place has its own "?". */
export const kitGuide: readonly ReferenceEntry[] = KIT.flatMap(p =>
    lying(p).flatMap(({ been, where, pins }) => {
        const entry = (id: string, does: string, when?: Condition) => ({ id, title: p.name, item: p.id, summary: does, uses: [does], where, pins, done: { has: p.id }, revealWhen: been, ...(when ? { when } : {}) });
        const opens = AREAS.find(a => a.id === p.opens);
        if (!opens) return [entry(p.id, p.does)];
        return [entry(p.id, p.does, { not: hasBeen(opens.id) }), entry(`${p.id}_been`, `Opens the ${opens.name}.`, hasBeen(opens.id))];
    }),
);

const COLUMNS = 3;
export const kitLayout: CatalogueLayout = { kind: 'slotGrid', id: 'kit', title: 'The explorer’s kit', columns: COLUMNS, slots: KIT.map(p => p.id) };

/** The pieces he has: the ship makes one the moment it has the treasure. */
export const kitHeld = (treasures: ReadonlySet<string>): string[] => KIT.filter(p => treasures.has(treasureId('kit', p.index))).map(p => p.id);
