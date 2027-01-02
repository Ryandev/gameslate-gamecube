import type { CatalogueMission, Condition, MissionSection } from '@mabelguide/sdk';
import { extraOf, hundredOf, shineOf } from '../shines.js';
import { AREA, type Place } from '../stages.js';
import { episodeOpen, LAST_SHINE, plazaRocket, plazaTurbo, shine, shinesHeld, sinceBoathouse, sinceEverySeventh, sinceIn, sinceLighthouse, sinceSquare, sinceYoshi } from './conditions.js';
import { COURSES, type Course, type Extra, type Spot, type Telling } from './courses.js';
import { GOLD_ASKED, goldCount, questCounters, questCounts, RED_ASKED, redCount } from './quest-counts.js';
import { episodeShown, episodeTitle, STORY_EPISODES } from './walkthrough.js';

/* The 69 Shine Sprites the ending doesn't ask for, by place; none is named before it can be had. */

const PLAZA = 'delfino-plaza';
const PLAZA_SECTION = 'Delfino Plaza';
const PLAZA_HUNDRED = 7;
const LAST_EPISODE = STORY_EPISODES + 1;
/** The counter of Shine Sprites had for blue coins (source.ts). */
export const TRADED = 'shinesTraded';
export const TRADES = 24;

const pinned = (spot: Spot | undefined): Pick<CatalogueMission, 'pins'> => (spot ? { pins: [{ locationId: spot[0], pinId: spot[1] }] } : {});
const side = (section: string, id: string, no: number, t: Telling, open: Condition): CatalogueMission => ({
    id,
    title: t.title,
    group: 'side',
    section,
    detail: t.how,
    reward: 'A Shine Sprite',
    ...(t.needs ? { needsText: t.needs } : {}),
    ...(t.redsIn ? { progress: { counter: redCount(t.redsIn), target: RED_ASKED } } : {}),
    done: shine(no),
    availableWhen: open,
    revealWhen: open,
    ...pinned(t.spot),
});
const forCoins = (mission: CatalogueMission, area: number): CatalogueMission => ({ ...mission, progress: { counter: goldCount(area), target: GOLD_ASKED } });

/* a course's red coins come out once the same episode's own Shine Sprite is held */
const extraOpen = (c: Course, e: Extra): Condition => (e.fromTheStart ? episodeOpen(c.course, c.area, e.episode) : shine(shineOf(c.course, e.episode)));

function ofCourse(c: Course): CatalogueMission[] {
    const last = c.episodes.slice(STORY_EPISODES).map(e => side(c.name, `${c.id}-${LAST_EPISODE}`, shineOf(c.course, LAST_EPISODE), { ...e, title: episodeTitle(LAST_EPISODE, e.title) }, episodeShown(c, e, LAST_EPISODE)));
    const extras = c.extras.map((e, i) => side(c.name, `${c.id}-extra-${i + 1}`, extraOf(c.course, i), { ...e, ...(e.needs === undefined && !e.fromTheStart ? { needs: `The Shine Sprite of episode ${e.episode} first.` } : {}) }, extraOpen(c, e)));
    return [...last, ...extras, forCoins(side(c.name, `${c.id}-100-coins`, hundredOf(c.course), c.hundred, sinceIn(c.area)), c.area)];
}

interface PlazaShine extends Telling {
    readonly no: number;
    readonly open: Condition;
}
const inPlaza = (pin: string): { spot: Spot } => ({ spot: [PLAZA, pin] });

const PLAZA_SHINES: readonly PlazaShine[] = [
    { no: 0x75, title: 'Something glitters on the beach', how: 'On the plaza’s beach south of the lighthouse, spray the glittering sand until a picture shows.', open: sinceSquare, ...inPlaza('shine_117_0') },
    { no: 0x5a, title: 'The long slide', how: 'East of the lighthouse a green pipe stands on a pillar in the sea. Slide down inside, steering away from the open side, and slow down for the thin beam at the end.', open: sinceSquare, ...inPlaza('way_plaza_secret_1_0') },
    { no: 0x60, title: 'The dirty bell in the west', how: 'From the roof with the flag beside the west tower, hover to its bell and spray until it is clean. The Shine Sprite comes out below, in the tower: go in by the manhole on the roof next door.', open: sinceSquare, ...inPlaza('shine_96_0') },
    { no: hundredOf(PLAZA_HUNDRED), title: '100 coins in Delfino Plaza', how: 'Go down the manholes first: the passages are lined with coins. Above ground, posters, hanging signs, windows and green birds give some when sprayed.', open: sinceSquare, ...inPlaza('shine_107_0') },
    { no: 0x5e, title: 'Break the crates', how: 'A door by the canal, left of the Shine Gate, is open now. Talk to the Pianta inside, then ground pound every crate in thirty seconds. Land on the seam between two to break both.', open: sinceIn(AREA.bianco), ...inPlaza('shine_94_0') },
    { no: 0x5f, needs: 'Win the first game in this hut.', title: 'Taller stacks in the hut', how: 'Leave the hut and go back in: the stacks are higher. Start from the top with a spin jump and work down.', open: shine(0x5e), ...inPlaza('shine_95_0') },
    { no: 0x62, needs: 'One coin.', title: 'A throw from the roof', how: 'On a roof in the north-west, by a weather vane, a Pianta throws you for a coin. Face the tower before you talk to him.', open: sinceIn(AREA.bianco), ...inPlaza('shine_98_0') },
    { no: 0x59, redsIn: 'plaza-secret-2', title: 'The pinball board', how: 'Take the boat that goes under the bridge and, where one coin hangs, hover up into the hole. Each jump off the spring flings you at the board; push left or right to land by the red coins, then drop down the middle.', open: sinceLighthouse, ...inPlaza('way_plaza_secret_2_0') },
    { no: 0x76, needs: 'Ten Shine Sprites.', title: 'The golden bird on the island', how: 'On the small island off the east beach, spray the golden bird until it falls.', open: shinesHeld(10), ...inPlaza('shine_118_0') },
    { no: 0x5b, redsIn: 'plaza-secret-3', needs: 'Yoshi, and a boat that takes him over the water.', title: 'A ride down the poison river', how: 'Yoshi can’t swim, so take him by the fruit boats, one to the next, to the little island with the campfire, and spray the slime off its pipe. Inside, steer the pad with short bursts to take the red coins: the water is deadly.', open: sinceYoshi, ...inPlaza('way_plaza_secret_4_0') },
    { no: 0x74, needs: 'The Turbo Nozzle.', title: 'Through the doors', how: 'With the Turbo Nozzle, dash west from the fountain by the big statue, through the double doors under the bell tower.', open: plazaTurbo, ...inPlaza('shine_116_0') },
    { no: 0x57, needs: 'The Turbo Nozzle.', title: 'The race track behind the police', how: 'Dash through the police station’s doors with the Turbo Nozzle. On the long water track, stay in the middle and jump a little early.', open: plazaTurbo, ...inPlaza('way_plaza_secret_5_0') },
    { no: 0x61, needs: 'The Rocket Nozzle.', title: 'The dirty bell in the east', how: 'Take the Rocket Nozzle up to the second bell tower and wash its bell.', open: plazaRocket, ...inPlaza('shine_97_0') },
    { no: 0x5d, needs: 'The Rocket Nozzle.', title: 'The mark on the lighthouse', how: 'A blast takes you onto the lighthouse. From the mark up there, blast off once more and come down on it with a ground pound.', open: plazaRocket, ...inPlaza('shine_93_0') },
    { no: 0x63, needs: 'The Rocket Nozzle.', title: 'Polish the Shine Gate', how: 'Rocket to the grass behind the gate, wash the great dull sun at its top, then rocket up to what appears.', open: plazaRocket, ...inPlaza('shine_99_0') },
    { no: 0x5c, redsIn: 'plaza-secret-4', needs: 'The Rocket Nozzle.', title: 'Red coins in the tall grass', how: 'On the north-west shore, rocket to the palms growing from the cliff, then to the ledge above them, and go into the pipe. Turn the camera to look down on the grass; enemies, a red bird and a burning Pianta hold most of the coins.', open: plazaRocket, ...inPlaza('way_plaza_secret_3_0') },
    { no: 0x58, redsIn: 'airstrip-secret-1', needs: 'Ten coins for the boat, and the Turbo Nozzle.', title: 'Back to the airstrip', how: 'After Corona Mountain has opened, a boatman in the plaza takes you to the airstrip for ten coins. Fit the Turbo Nozzle, pound the red switch and follow the trail of coins: eight red ones in two minutes.', open: sinceIn(AREA.corona), ...inPlaza('way_airstrip_secret_1_0') },
];

function plazaSide(s: PlazaShine): CatalogueMission {
    const mission = side(PLAZA_SECTION, `plaza-${s.no}`, s.no, s, s.open);
    return s.no === hundredOf(PLAZA_HUNDRED) ? forCoins(mission, AREA.plaza) : mission;
}

/** What the 24 for blue coins are told as: one job, as the hut takes any ten. */
const trades: CatalogueMission = {
    id: 'plaza-trades',
    title: 'Trade blue coins',
    group: 'side',
    section: PLAZA_SECTION,
    reward: 'A Shine Sprite each time',
    needsText: 'Ten blue coins for each.',
    pins: [{ locationId: PLAZA, pinId: 'way_ricco_harbor_0' }],
    detail: 'The raccoons in the plaza’s boathouse give a Shine Sprite for every ten blue coins, 24 in all.',
    done: { counter: TRADED, gte: TRADES },
    availableWhen: sinceBoathouse,
    revealWhen: sinceBoathouse,
    progress: { counter: TRADED, target: TRADES },
};

/** What the story asks of each place: a course's seven episodes, then the last climb. */
const STORY_SECTION = 'The story';
const storyGoal = (id: string, title: string, detail: string, no: number, open: Condition, way?: string): CatalogueMission => ({
    id: `story-${id}`,
    title,
    group: 'main',
    section: STORY_SECTION,
    detail,
    done: shine(no),
    availableWhen: open,
    revealWhen: open,
    ...(way === undefined ? {} : { pins: [{ locationId: PLAZA, pinId: way }] }),
});
/* the one way in with no pin: the game puts it in the sky */
const NO_WAY_PIN = 'noki-bay';
export const storyGoals: readonly CatalogueMission[] = [
    ...COURSES.map(c => storyGoal(c.id, `The seven episodes of ${c.name}`, 'One opens the next. The eighth is there for whoever wants more.', shineOf(c.course, STORY_EPISODES), sinceIn(c.area), c.id === NO_WAY_PIN ? undefined : `way_${c.id.replaceAll('-', '_')}_0`)),
    storyGoal('corona-mountain', 'The top of Corona Mountain', 'The way in is the cave behind the Shine Gate.', LAST_SHINE, sinceEverySeventh),
];

export const sideMissions: readonly CatalogueMission[] = [...PLAZA_SHINES.map(plazaSide), trades, ...COURSES.flatMap(ofCourse)];
export const missions: readonly CatalogueMission[] = [...storyGoals, ...sideMissions];

export const missionSections: MissionSection[] = COURSES.map(c => ({ section: c.name, revealWhen: sinceIn(c.area) }));

const ASKED = new Set(sideMissions.flatMap(m => m.progress?.counter ?? []));
/** The counts a quest asks for, of all there could be. */
export const askedCounters = questCounters.filter(c => ASKED.has(c.id));
export const askedCounts = (place: Place, scene: number, coins: Parameters<typeof questCounts>[2]): Record<string, number> => Object.fromEntries(Object.entries(questCounts(place, scene, coins)).filter(([id]) => ASKED.has(id)));
