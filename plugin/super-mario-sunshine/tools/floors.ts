import type { Place } from '../stages.js';

/*
 * Where one page can't show a place: the hotel, whose storeys stand over each other in the model as
 * parts of their own, and the places with ground a player walks on under other ground.
 */

export interface Floor {
    readonly id: string;
    readonly name?: string;
    /** the heights Mario stands at on it */
    readonly from: number;
    readonly to: number;
    /** nothing over this is drawn, so what lies under a roof or another floor shows */
    readonly cut: number;
    /** the passages: only the ground under their own ceiling, out of the sea's reach though it lies lower; the game
     * paints them nearly black, so they have an outline alone */
    readonly passages?: boolean;
    /** a room: only its ground and what stands on it is drawn, not its ceiling */
    readonly roofed?: boolean;
    /** the parts of the model it shows; the outside where not said */
    readonly draws?: (part: string) => boolean;
}

const ALL: Omit<Floor, 'id'> = { from: -Infinity, to: Infinity, cut: Infinity };
const storey = (id: string, name: string, from: number, to: number, ...parts: string[]): Floor => ({ id, name, from, to, cut: Infinity, roofed: true, draws: part => parts.includes(part) });

/* a place and the passages under it, from this height down */
const over = (name: string, top: number): Floor[] => [
    { id: 'ground', from: top, to: Infinity, cut: Infinity },
    { id: name.toLowerCase(), name, from: -Infinity, to: top, cut: Infinity, passages: true },
];

/* listed from the top: at the very height a floor starts, it is the one shown */
const FLOORS: Readonly<Record<string, readonly Floor[]>> = {
    'hotel-delfino': [
        storey('attic', 'Attic', 2700, Infinity, 'Yaneura'),
        storey('3f', '3F', 1700, 2700, '300', '3Falp'),
        storey('2f', '2F', 750, 1700, '200', '2Falp'),
        storey('1f', '1F', -Infinity, 750, '100', '1Falp'),
    ],
    'delfino-plaza': over('Underground', -930),
    'ricco-harbor': over('Underground', -930),
    'noki-secret-2': [{ id: 'all', ...ALL, roofed: true }],
    'pianta-village': [
        { id: 'treetops', name: 'Treetops', from: 3500, to: Infinity, cut: Infinity },
        { id: 'village', from: -700, to: 3500, cut: 3500 },
        { id: 'underneath', name: 'Underneath', from: -Infinity, to: -700, cut: -700 },
    ],
};

export const floorsOf = (place: Place): readonly Floor[] => FLOORS[place.id] ?? [{ id: 'all', ...ALL }];
