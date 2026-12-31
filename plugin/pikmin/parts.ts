/*! Derived from projectPiki/pikmin (CC0-1.0): the ids of the ship's parts, which the game calls them by, and the five its count of needed parts leaves out (UfoPartIndex, PlayerState::getUfoParts) */
import type { Condition } from '@mabelguide/sdk';

export interface Part {
    /** the four letters the game knows it by */
    readonly id: string;
    readonly name: string;
    /** not one of the 25 the ship needs to fly home */
    readonly optional?: true;
    /** a creature holds it until it is beaten, and drops it where it falls */
    readonly held?: true;
}

export const PARTS: readonly Part[] = [
    { id: 'ust1', name: 'Bowsprit', held: true },
    { id: 'ust2', name: 'Gluon Drive' },
    { id: 'ust3', name: 'Anti-Dioxin Filter' },
    { id: 'ust4', name: 'Eternal Fuel Dynamo' },
    { id: 'ust5', name: 'Main Engine' },
    { id: 'uf01', name: 'Whimsical Radar' },
    { id: 'uf02', name: 'Interstellar Radio', held: true },
    { id: 'uf03', name: 'Guard Satellite', held: true },
    { id: 'uf04', name: 'Chronos Reactor' },
    { id: 'uf05', name: 'Radiation Canopy' },
    { id: 'uf06', name: 'Geiger Counter', held: true },
    { id: 'uf07', name: 'Sagittarius' },
    { id: 'uf08', name: 'Libra' },
    { id: 'uf09', name: 'Omega Stabilizer', held: true },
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
    { id: 'un09', name: 'Space Float', optional: true, held: true },
    { id: 'un10', name: 'Massage Machine', optional: true },
    { id: 'un11', name: 'Secret Safe', optional: true, held: true },
    { id: 'un12', name: 'Positron Generator', held: true },
    { id: 'un13', name: 'Analog Computer' },
    { id: 'un14', name: 'UV Lamp', optional: true },
];

/** The flag that holds once a part is on the ship. */
export const partFlag = (id: string): string => `part-${id}`;
export const hasPart = (id: string): Condition => ({ flag: partFlag(id) });

/** The flag that holds once he has come near it, or has it: the game tells him its name then. */
export const seenFlag = (id: string): string => `seen-${id}`;
export const partSeen = (id: string): Condition => ({ flag: seenFlag(id) });
export const isHeldAtFirst = (id: string): boolean => PARTS.some(p => p.id === id && p.held === true);
/** The flag that holds while it lies some way from where it was at first, and not on the ship. */
export const movedFlag = (id: string): string => `moved-${id}`;
export const partMoved = (id: string): Condition => ({ flag: movedFlag(id) });
/** What a part is called until he has seen it: the game's radar shows where they are, and names none. */
export const UNSEEN_PART = 'Ship part';
/** Its pins: by its name once he has seen it, one that names nothing before, and one where it lay once it has been moved. */
export const unseenPin = (id: string): string => `${id}_unseen`;
export const movedPin = (id: string): string => `${id}_moved`;
