/*! Derived from projectPiki/pikmin2 (CC0-1.0): the numbers of the kinds of creature (EnemyTypeID) */

/** The ones nobody expects, each by the game's own number: told of once he has met one. */
export const SURPRISES = [
    { id: 'empress', kind: 30 },
    { id: 'burrowing-snagret', kind: 34 },
    { id: 'giant-breadbug', kind: 40 },
    { id: 'emperor', kind: 53 },
    { id: 'mamuta', kind: 54 },
    { id: 'beady-long-legs', kind: 56 },
    { id: 'man-at-legs', kind: 66 },
    { id: 'raging-long-legs', kind: 69 },
    { id: 'pileated-snagret', kind: 70 },
    { id: 'ranging-bloyster', kind: 71 },
    { id: 'titan-dweevil', kind: 73 },
    { id: 'segmented-crawbster', kind: 94 },
    { id: 'waterwraith', kind: 99 },
] as const;
export type Surprise = (typeof SURPRISES)[number]['id'];
