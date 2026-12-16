import { TWW_FIGURINES } from './figurines.js';

/*
 * Where each verified figurine was seen on the gallery's own stands (README, Verification): the
 * run whose save made it, with its subject on its stand, and the run whose save left that stand
 * empty. A run is named by its folder (its state log is `<run>/watch.jsonl`, kept on the gaming
 * PC, never committed); a shot by the screenshot's label in that run. TWW_VERIFIED_FIGURINES is
 * these figurines: a figurine reads made or not only once it has a sighting both ways.
 */

export interface FigurineSighting {
    /** the run whose save made the figurine, and the shot that shows it on its stand */
    readonly made: { readonly run: string; readonly shot?: string };
    /** a run whose save left it unmade, and the shot that shows its stand empty */
    readonly empty: { readonly run: string; readonly shot?: string };
}

/* runs fd2-<hall>-even and fd2-<hall>-odd (2026-12-15): each hall from its door, its even
 * figurines made in one save and its odd in the other; the frames were matched by heading, so
 * no shot is named */
const DOOR_RUNS: readonly number[] = [
    /* The Great Sea hall */
    0x29, 0x2a, 0x2b, 0x2c, 0x2d, 0x2e, 0x2f, 0x30, 0x31, 0x32, 0x33, 0x34, 0x38, 0x3a, 0x3e, 0x3f,
    /* Windfall Island hall */
    0x0e, 0x15, 0x16, 0x18, 0x19, 0x1a, 0x1b, 0x21, 0x22, 0x23, 0x24,
    /* Outset Island hall */
    0x00, 0x01, 0x02, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d,
    /* Bosses hall */
    0x75, 0x76, 0x77, 0x78, 0x79, 0x7d, 0x80, 0x81, 0x82, 0x83, 0x85,
    /* Enemies hall */
    0x65, 0x66, 0x67, 0x69, 0x6b,
    /* Dragon Roost Island hall */
    0x42, 0x44, 0x45, 0x46, 0x48, 0x4a, 0x4b, 0x4c, 0x4e, 0x4f, 0x50, 0x51, 0x52,
    /* Forest Haven hall */
    0x53, 0x54, 0x5d, 0x5f, 0x60,
];

/** The hall's letter, as the runs name it: figureB → B. */
export const hallLetter = (no: number): string => {
    const f = TWW_FIGURINES.find(x => x.no === no);
    if (!f) throw new Error(`wind-waker: ${no} is no figurine`);
    return f.hall.slice(-1);
};

const doorSighting = (no: number): FigurineSighting => {
    const [mine, other] = no % 2 === 0 ? ['even', 'odd'] : ['odd', 'even'];
    return { made: { run: `fd2-${hallLetter(no)}-${mine}` }, empty: { run: `fd2-${hallLetter(no)}-${other}` } };
};

/* runs walk-<hall><set> (2026-12-16, verify/wind-waker-gallery-walk-3.steps): each hall's
 * remaining stands split into sparse sets, no two near each other in one save; Link walks in
 * and looks round from two places. Runs look-<hall><set> (verify/wind-waker-gallery-door-look-1.steps)
 * load the same saves and look from the door without a step, for the front stands the walk passes
 * beside and the columns the set leaves empty in front. "<run> <shot>" made, then empty. */
const WALK_RUNS: readonly (readonly [number, string, string])[] = [
    /* The Great Sea hall */
    [0x35, 'walk-A0v3 78-s2-r1', 'walk-A2v3 84-s2-r3'],
    [0x36, 'walk-A1v3 81-s2-r2', 'walk-A2v3 78-s2-r1'],
    [0x37, 'look-A1 17-s0-c', 'look-A0 17-s0-c'],
    [0x39, 'walk-A2v3 81-s2-r2', 'walk-A0v3 81-s2-r2'],
    [0x3b, 'look-A0 30-s0-l1', 'look-A2 30-s0-l1'],
    [0x3c, 'walk-A1v3 46-s1-r3', 'walk-A2v3 46-s1-r3'],
    [0x3d, 'walk-A2v3 81-s2-r2', 'walk-A0v3 84-s2-r3'],
    [0x40, 'walk-A0v3 81-s2-r2', 'walk-A2v3 78-s2-r1'],
    /* Outset Island hall */
    [0x03, 'walk-C0v3 60-s2-c', 'walk-C1v3 60-s2-c'],
    [0x04, 'walk-C1v3 66-s2-l2', 'walk-C0v3 60-s2-c'],
    /* Bosses hall */
    [0x74, 'walk-D0v3 78-s2-r1', 'walk-D1v3 78-s2-r1'],
    [0x7a, 'walk-D1v3 78-s2-r1', 'walk-D2v3 81-s2-r2'],
    [0x7b, 'walk-D0v3 46-s1-r3', 'walk-D1v3 46-s1-r3'],
    [0x7c, 'walk-D1v3 84-s2-r3', 'walk-D0v3 84-s2-r3'],
    [0x7e, 'walk-D1v3 78-s2-r1', 'walk-D0v3 43-s1-r2'],
    [0x7f, 'walk-D0v3 81-s2-r2', 'walk-D1v3 81-s2-r2'],
    [0x84, 'walk-D0v3 78-s2-r1', 'walk-D1v3 22-s1-c'],
    /* Enemies hall */
    [0x61, 'walk-E3v3 84-s2-r3', 'walk-E1v3 84-s2-r3'],
    [0x62, 'walk-E0v3 63-s2-l1', 'walk-E2v3 63-s2-l1'],
    [0x63, 'walk-E2v3 60-s2-c', 'walk-E4v3 60-s2-c'],
    [0x64, 'look-E1 30-s0-l1', 'look-E3 30-s0-l1'],
    [0x68, 'walk-E0v3 78-s2-r1', 'walk-E2v3 78-s2-r1'],
    [0x6a, 'walk-E0v3 60-s2-c', 'walk-E4v3 60-s2-c'],
    [0x6c, 'look-E2 17-s0-c', 'look-E0 17-s0-c'],
    [0x6d, 'walk-E1v3 60-s2-c', 'walk-E2v3 60-s2-c'],
    [0x6e, 'walk-E2v3 60-s2-c', 'walk-E0v3 60-s2-c'],
    [0x6f, 'look-E3 20-s0-r1', 'look-E0 20-s0-r1'],
    [0x70, 'walk-E4v3 81-s2-r2', 'walk-E0v3 81-s2-r2'],
    [0x71, 'walk-E4v3 78-s2-r1', 'walk-E0v3 78-s2-r1'],
    [0x72, 'look-E1 20-s0-r1', 'look-E0 20-s0-r1'],
    [0x73, 'walk-E3v3 78-s2-r1', 'walk-E2v3 60-s2-c'],
    /* Dragon Roost Island hall */
    [0x41, 'walk-F1v3 78-s2-r1', 'walk-F0v3 81-s2-r2'],
    [0x43, 'walk-F0v3 60-s2-c', 'walk-F1v3 81-s2-r2'],
    [0x47, 'walk-F1v3 84-s2-r3', 'walk-F0v3 81-s2-r2'],
    [0x49, 'walk-F0v3 84-s2-r3', 'walk-F1v3 81-s2-r2'],
    [0x4d, 'walk-F0v3 63-s2-l1', 'walk-F1v3 63-s2-l1'],
    /* Forest Haven hall */
    [0x55, 'walk-G0v3 81-s2-r2', 'walk-G3v3 81-s2-r2'],
    [0x56, 'walk-G1v3 78-s2-r1', 'walk-G3v3 78-s2-r1'],
    [0x57, 'walk-G4v3 78-s2-r1', 'walk-G3v3 81-s2-r2'],
    [0x58, 'walk-G0v3 81-s2-r2', 'walk-G1v3 81-s2-r2'],
    [0x59, 'walk-G3v3 81-s2-r2', 'walk-G4v3 81-s2-r2'],
    [0x5a, 'look-G2 30-s0-l1', 'look-G1 17-s0-c'],
    [0x5b, 'walk-G1v3 60-s2-c', 'walk-G0v3 81-s2-r2'],
    [0x5c, 'walk-G3v3 60-s2-c', 'walk-G0v3 60-s2-c'],
    [0x5e, 'look-G2 20-s0-r1', 'look-G1 20-s0-r1'],
    /* Windfall Island hall */
    [0x0f, 'walk-B3v3 81-s2-r2', 'walk-B2v3 78-s2-r1'],
    [0x10, 'walk-B4v3 81-s2-r2', 'walk-B2v3 84-s2-r3'],
    [0x11, 'walk-B2v3 81-s2-r2', 'walk-B1 22-s1-c'],
    [0x12, 'walk-B1 40-s1-r1', 'walk-B2v3 78-s2-r1'],
    [0x13, 'walk-B3v3 78-s2-r1', 'walk-B4v3 81-s2-r2'],
    [0x14, 'walk-B4v3 78-s2-r1', 'walk-B2v3 81-s2-r2'],
    [0x17, 'walk-B0v3 81-s2-r2', 'walk-B4v3 84-s2-r3'],
    [0x1c, 'walk-B0v3 84-s2-r3', 'walk-B1 43-s1-r2'],
    [0x1d, 'walk-B1 40-s1-r1', 'walk-B2v3 78-s2-r1'],
    [0x1e, 'walk-B2v3 78-s2-r1', 'walk-B4v3 84-s2-r3'],
    [0x1f, 'walk-B0v3 60-s2-c', 'walk-B2v3 63-s2-l1'],
    [0x20, 'walk-B2v3 60-s2-c', 'walk-B1 22-s1-c'],
    [0x25, 'walk-B3v3 60-s2-c', 'walk-B4v3 60-s2-c'],
    [0x26, 'walk-B4v3 78-s2-r1', 'walk-B3v3 81-s2-r2'],
    [0x27, 'walk-B0v3 78-s2-r1', 'walk-B4v3 81-s2-r2'],
    [0x28, 'walk-B1 43-s1-r2', 'walk-B2v3 78-s2-r1'],
];

const shotOf = (s: string): { run: string; shot: string } => {
    const [run = '', shot = ''] = s.split(' ');
    return { run, shot };
};

export const TWW_FIGURINE_SIGHTINGS: ReadonlyMap<number, FigurineSighting> = new Map<number, FigurineSighting>([
    ...DOOR_RUNS.map((no): [number, FigurineSighting] => [no, doorSighting(no)]),
    ...WALK_RUNS.map(([no, made, empty]): [number, FigurineSighting] => [no, { made: shotOf(made), empty: shotOf(empty) }]),
]);
