/*! Derived from projectPiki/pikmin (CC0-1.0): the ids of the ship's parts, which the game calls them by, and the five its count of needed parts leaves out (UfoPartIndex, PlayerState::getUfoParts) */
import type { Condition } from '@mabelguide/sdk';

export interface Part {
    /** the four letters the game knows it by */
    readonly id: string;
    readonly name: string;
    /** not one of the 25 the ship needs to fly home */
    readonly optional?: true;
}

export const PARTS: readonly Part[] = [
    { id: 'ust1', name: 'Bowsprit' },
    { id: 'ust2', name: 'Gluon Drive' },
    { id: 'ust3', name: 'Anti-Dioxin Filter' },
    { id: 'ust4', name: 'Eternal Fuel Dynamo' },
    { id: 'ust5', name: 'Main Engine' },
    { id: 'uf01', name: 'Whimsical Radar' },
    { id: 'uf02', name: 'Interstellar Radio' },
    { id: 'uf03', name: 'Guard Satellite' },
    { id: 'uf04', name: 'Chronos Reactor' },
    { id: 'uf05', name: 'Radiation Canopy' },
    { id: 'uf06', name: 'Geiger Counter' },
    { id: 'uf07', name: 'Sagittarius' },
    { id: 'uf08', name: 'Libra' },
    { id: 'uf09', name: 'Omega Stabilizer' },
    { id: 'uf10', name: 'Ionium Jet #1' },
    { id: 'uf11', name: 'Ionium Jet #2' },
    { id: 'un01', name: 'Shock Absorber' },
    { id: 'un02', name: 'Gravity Jumper' },
    { id: 'un03', name: "Pilot's Seat" },
    { id: 'un04', name: 'Nova Blaster', optional: true },
    { id: 'un05', name: 'Automatic Gear' },
    { id: 'un06', name: 'Zirconium Rotor' },
    { id: 'un07', name: 'Extraordinary Bolt' },
    { id: 'un08', name: 'Repair-type Bolt' },
    { id: 'un09', name: 'Space Float', optional: true },
    { id: 'un10', name: 'Massage Machine', optional: true },
    { id: 'un11', name: 'Secret Safe', optional: true },
    { id: 'un12', name: 'Positron Generator' },
    { id: 'un13', name: 'Analog Computer' },
    { id: 'un14', name: 'UV Lamp', optional: true },
];

/** The flag that holds once a part is on the ship. */
export const partFlag = (id: string): string => `part-${id}`;
export const hasPart = (id: string): Condition => ({ flag: partFlag(id) });
