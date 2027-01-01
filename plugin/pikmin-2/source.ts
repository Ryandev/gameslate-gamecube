import type { GameState, NpcActor } from '@mabelguide/sdk';
import type { GamePlugin } from '@mabelguide/sdk/plugin';
import { BEST_SET } from './best.js';
import { CAVE_SET, caveMarks } from './cave-treasures.js';
import { countPink, LEVEL_SET } from './challenge.js';
import { BIG_ONES, SURPRISES } from './creatures.js';
import { enemiesOf } from './foes.js';
import { kitHeld } from './kit.js';
import { isMarkedIn } from './guide/big-ones.js';
import { keptOnce } from '../pikmin/areas-left.js';
import { STATE } from './addresses.js';
import { beatenFlag, beenFlag, berryCounter, caveCounter, caveFlag, DAY_COUNTER, DEBT_COUNTER, fieldCounter, GROWTH, grownCounter, groundCounter, insideCounter, LEVEL_COUNTER, metFlag, onionFlag, openFlag, PARTNER_COUNTER, PINK_COUNTER, POD_COUNTER, POKOS_COUNTER, sprayCounter, seenFlag, sprayFlag, SPRAYS, TREASURES_COUNTER, workFlag } from './flags.js';
import { readKept, type KeptWork } from './kept.js';
import { NEXT_FLAGS, pickNext, type Pikmin } from './next.js';
import { PIKMIN2_GAME_ID, readPikmin2Raw, type Captain, type Pikmin2Raw, type Place, type Story } from './read.js';
import type { AreaLeft } from './works.js';
import { areaOfCourse, AREAS, BULBMIN, COLOURS, PIKMIN2_US_BUILD } from './stages.js';
import { gotFlag, GROUND_TREASURES } from './treasures.js';

export const PIKMIN2_MENUS_ID = 'menus';
/** What the company owes when the story begins, in Pokos. */
export const DEBT = 10_000;

const ONLY_ROOM = 0;
const FULL_TURN = 360;
const SECOND_MS = 1000;

type Counters = Record<string, number>;
type Flags = Record<string, boolean>;

function areasState({ areas }: Story, counters: Counters, flags: Flags): void {
    AREAS.forEach((area, i) => {
        const his = areas[i];
        if (!his) return;
        flags[openFlag(area.id)] = his.open;
        flags[beenFlag(area.id)] = his.visited;
        counters[groundCounter(area.id)] = his.ground;
        area.caves.forEach(({ id }, k) => {
            flags[caveFlag(id)] = his.caves[k]?.visited === true;
            counters[caveCounter(id)] = his.caves[k]?.found ?? 0;
        });
    });
}

function pikminState({ onions, met, inside }: Story, counters: Counters, flags: Flags): void {
    COLOURS.forEach((colour, c) => {
        const known = (met & (1 << c)) !== 0;
        flags[metFlag(colour)] = known;
        flags[onionFlag(colour)] = (onions & (1 << c)) !== 0;
        /* a colour he has never met isn't named */
        if (!known) return;
        const grown = inside[c] ?? [];
        counters[insideCounter(colour)] = grown.reduce((sum, n) => sum + n, 0);
        GROWTH.forEach((growth, g) => (counters[grownCounter(colour, growth)] = grown[g] ?? 0));
    });
}

const isMet = ({ foes }: Story, kind: number): boolean => foes[kind]?.beaten === true || foes[kind]?.cost === true;

function storyState(story: Story, day: number): { counters: Counters; flags: Flags } {
    const counters: Counters = { [DAY_COUNTER]: day, [POKOS_COUNTER]: story.pokos, [TREASURES_COUNTER]: story.treasures.size };
    const flags: Flags = {};
    if (!story.debtPaid) counters[DEBT_COUNTER] = Math.max(0, DEBT - story.pokos);
    for (const { id } of GROUND_TREASURES) flags[gotFlag(id)] = story.treasures.has(id);
    areasState(story, counters, flags);
    pikminState(story, counters, flags);
    for (const { id, kind } of SURPRISES) flags[seenFlag(id)] = isMet(story, kind);
    for (const { id, kind } of BIG_ONES) flags[beatenFlag(id)] = story.foes[kind]?.beaten === true;
    SPRAYS.forEach((spray, i) => {
        const his = story.sprays[i];
        flags[sprayFlag(spray)] = his?.made === true;
        /* the game shows neither the sprays nor their berries before it tells of them */
        if (!his?.made) return;
        counters[sprayCounter(spray)] = his.count;
        counters[berryCounter(spray)] = his.berries;
    });
    return { counters, flags };
}

function headingOf({ facing }: Captain): number {
    const turned = ((facing / (2 * Math.PI)) * FULL_TURN) % FULL_TURN;
    return turned < 0 ? turned + FULL_TURN : turned;
}

const nameOf = (index: number, story: Story): string => (index === 0 ? 'Olimar' : story.debtPaid ? 'The president' : 'Louie');

function hereCounters(place: Place, story: Story, played: Captain | undefined): Counters {
    const counters: Counters = { healthMax: place.full };
    if (played) counters.health = Math.max(0, played.health);
    const other = place.captains.find(c => c !== played);
    if (other) counters[PARTNER_COUNTER] = Math.max(0, other.health);
    COLOURS.forEach((colour, c) => {
        if ((story.met & (1 << c)) !== 0) counters[fieldCounter(colour)] = place.field[c] ?? 0;
    });
    /* none is told as none: the row that names them asks for one */
    counters[fieldCounter('bulbmin')] = place.field[BULBMIN] ?? 0;
    if (place.cave) {
        counters[LEVEL_COUNTER] = place.cave.level;
        counters[POD_COUNTER] = place.cave.pod;
        /* the game adds the pod's to the cave's own count when he is out; its list ticks them now, and the two agree */
        counters[caveCounter(place.cave.cave.id)] = (caveCounts(story).get(place.cave.cave.id) ?? 0) + place.cave.pod;
    } else counters.dayLeft = Math.round(place.secondsLeft) * SECOND_MS;
    return counters;
}

/** The captain nobody has the pad on, as someone to find on the Map. */
function partnerOf(place: Place, story: Story, played: Captain | undefined): NpcActor[] {
    return place.captains.flatMap((c, i) => (c === played ? [] : [{ id: `captain-${i}`, label: nameOf(i, story), x: c.at[0], y: c.at[1], z: c.at[2], roomId: ONLY_ROOM }]));
}

const caveCounts = ({ areas }: Story): ReadonlyMap<string, number> => new Map(AREAS.flatMap((a, i) => a.caves.map((c, k): [string, number] => [c.id, areas[i]?.caves[k]?.found ?? 0])));

/** What to do next, as one flag of many: none in the menus, but for the choice of areas. */
function nextFlags({ state, place }: Pikmin2Raw, story: Story): Flags {
    const choosing = state === STATE.select;
    const all = (c: number): number => (choosing ? 0 : (place?.field[c] ?? 0)) + (story.inside[c] ?? []).reduce((sum, n) => sum + n, 0);
    const [blue, red, yellow, purple, white] = COLOURS.map((_, c) => all(c));
    const has: Pikmin = { blue: blue ?? 0, red: red ?? 0, yellow: yellow ?? 0, purple: purple ?? 0, white: white ?? 0 };
    const found = caveCounts(story);
    const next =
        choosing || place
            ? pickNext({
                  area: choosing ? undefined : place?.area,
                  cave: choosing ? undefined : place?.cave?.cave,
                  open: new Set(AREAS.filter((_, i) => story.areas[i]?.open).map(a => a.id)),
                  onions: new Set(COLOURS.filter((_, c) => (story.onions & (1 << c)) !== 0)),
                  has,
                  onShip: id => story.treasures.has(id),
                  found: id => found.get(id) ?? 0,
              })
            : undefined;
    return Object.fromEntries(NEXT_FLAGS.map(flag => [flag, flag === next]));
}

export type Keeper = (area: AreaLeft) => readonly KeptWork[];
export const keeper = (): Keeper => keptOnce(({ data, sizes }) => readKept(data, sizes));

/** Which gates, bridges, paper bags and clogs are dealt with, in the areas he has been to. */
function worksState({ story, place }: Pikmin2Raw, keep: Keeper): Flags {
    const left = (story?.left ?? []).map(area => ({ area: areaOfCourse(area.stage), works: keep(area) }));
    const flags: Flags = {};
    for (const { area, works } of [...left, ...(place ? [{ area: place.area, works: place.works }] : [])]) {
        if (area) for (const { spot, done } of works) flags[workFlag(area.id, spot)] = done;
    }
    return flags;
}

const MENU_STATES: ReadonlySet<number> = new Set([STATE.select, STATE.areaResult, STATE.caveResult, STATE.log]);
const FILM_STATES: ReadonlySet<number> = new Set([STATE.dayEnd, STATE.caveDayEnd, STATE.film, STATE.ending]);

/** What goes with the memory card: kept from one read to the next, as it isn't read each time. */
type OnCard = Pick<Pikmin2Raw, 'best' | 'levels'>;

export function pikmin2State(raw: Pikmin2Raw, asOf: number, keep: Keeper = keeper(), { best = [], levels = [] }: OnCard = raw): GameState {
    const { state, story, place } = raw;
    const { counters, flags: told } = story ? storyState(story, raw.day) : { counters: {}, flags: {} };
    if (levels.some(n => n !== 0)) counters[PINK_COUNTER] = countPink(levels);
    const flags = { ...told, ...worksState(raw, keep), ...(story ? nextFlags(raw, story) : {}) };
    const nowhere = { provenance: { source: 'ram' as const, asOf }, locationId: PIKMIN2_MENUS_ID, position: null, objectives: {}, flags, ...(story ? { inventory: kitHeld(story.treasures), flagSets: { [BEST_SET]: [...best], [LEVEL_SET]: [...levels], [CAVE_SET]: caveMarks(story.treasures) } } : {}) };
    if (state === null || state === STATE.file) return { phase: 'title', ...nowhere };
    if (MENU_STATES.has(state)) return { phase: 'menu', ...nowhere, counters };
    if (FILM_STATES.has(state)) return { phase: 'cutscene', ...nowhere, counters };
    if (!story || !place) return { phase: 'loading', ...nowhere };
    const played = place.captains.find(c => c.played) ?? place.captains[0];
    const phase = raw.film ? ('cutscene' as const) : ('in_stage' as const);
    const all = { ...counters, ...hereCounters(place, story, played) };
    /* a cave's floors are put together anew each time: he is in it, and nowhere on a map */
    if (place.cave) return { phase, ...nowhere, locationId: place.cave.cave.id, counters: all };
    if (!played) return { phase: 'loading', ...nowhere, locationId: place.area.id };
    const [x, y, z] = played.at;
    return { phase, ...nowhere, locationId: place.area.id, position: { x, y, z, headingDeg: headingOf(played), roomId: ONLY_ROOM }, counters: all, npcs: partnerOf(place, story, played), ...(place.foes ? { enemies: enemiesOf(place.foes, { isMet: kind => isMet(story, kind), isMarked: kind => isMarkedIn(place.area, kind) }) } : {}) };
}

export const pikmin2Source: GamePlugin = {
    gameId: PIKMIN2_GAME_ID,
    stateSchemaVersion: 2,
    capabilities: ['location', 'stats', 'inventory', 'map_2d'],
    supportedBuildIds: new Map([[PIKMIN2_US_BUILD, { region: 'Pikmin 2 (US, GPVE01)' }]]),
    executableHints: [],
    createSession: memory => {
        const keep = keeper();
        let card: OnCard | undefined;
        /* Challenge Mode may have been played, or another card be in, since the card was read */
        let away = true;
        return {
            poll: () => {
                const raw = readPikmin2Raw(memory, away);
                if (raw?.best) [card, away] = [raw, false];
                else if (raw && (raw.state === null || raw.state === STATE.file)) away = true;
                return raw ? pikmin2State(raw, Date.now(), keep, card) : null;
            },
            close: () => undefined,
        };
    },
};
