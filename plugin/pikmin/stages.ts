/*! Derived from projectPiki/pikmin (CC0-1.0): the areas' numbers (StageID), the disc's build and the model and folder each area loads */

/** The disc's build id: the US version's second print. */
export const PIKMIN_US_BUILD = 'GPIE01.01';

export interface Area {
    readonly id: string;
    readonly name: string;
    /** the game's own number of it (StageID) */
    readonly stage: number;
    /** its level, under dataDir/courses */
    readonly model: string;
    /** the folder of what it places, under dataDir/stages */
    readonly places: string;
    /** the colour whose Onion stands in it until he finds it */
    readonly onion?: Colour;
}

export const AREAS: readonly Area[] = [
    { id: 'impact-site', name: 'The Impact Site', stage: 0, model: 'practice/practice.mod', places: 'practice', onion: 'red' },
    { id: 'forest-of-hope', name: 'The Forest of Hope', stage: 1, model: 'stage1/forest.mod', places: 'stage1', onion: 'yellow' },
    { id: 'forest-navel', name: 'The Forest Navel', stage: 2, model: 'stage2/cave.mod', places: 'stage2', onion: 'blue' },
    { id: 'distant-spring', name: 'The Distant Spring', stage: 3, model: 'stage3/yakusima.mod', places: 'stage3' },
    { id: 'final-trial', name: 'The Final Trial', stage: 4, model: 'laststage/garden.mod', places: 'last' },
];

export const areaOfStage = (stage: number): Area | undefined => AREAS.find(a => a.stage === stage);

/** The game's own order of the three colours. */
export const COLOURS = ['blue', 'red', 'yellow'] as const;
export type Colour = (typeof COLOURS)[number];
/** The colour he starts with: the game counts its Onion as found before he has seen it (PlayerState's constructor). */
export const FIRST_COLOUR: Colour = 'red';
