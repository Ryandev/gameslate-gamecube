import { actorLabelToSlug, guardNotNull, type ActorFacts, type Catalogue, type Condition, type GameState, type HintGraph, type ReferenceEntry, type StatusStripView, type Walkthrough } from '@mabelguide/sdk';

/*
 * What is the same in Pikmin and Pikmin 2, in our own words: the moves and the parts of the screen
 * both have, how the creatures of both are beaten, the chat's questions, and how a hint and a page
 * of the list of creatures are made.
 */

const entry = (kind: string) => (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `${kind}-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });
export const screenPart = entry('screen');

/** A move, with the buttons it takes in the order they are pressed. */
export const move = (id: string, title: string, buttons: string[], summary: string, revealWhen?: Condition): ReferenceEntry => ({ ...entry('move')(id, title, summary, revealWhen), sequence: buttons });

/** What bars the way, and what gets him past it. `opens`: once he has what it takes. */
export const inTheWay = (id: string, title: string, { summary, needsText, opens, revealWhen }: { readonly summary: string; readonly needsText: string; readonly opens: Condition; readonly revealWhen?: Condition }): ReferenceEntry => ({ ...entry('way')(id, title, summary, revealWhen), needsText, done: opens });
export const WAY_ON_TEXT = { title: 'What is in the way', intro: 'What gets you past each. One you can deal with is ticked.' } as const;

/** The line at the top of Inventory. */
export const dayLine = (day: number | undefined, label: string): StatusStripView | null => (day === undefined ? null : { label, icon: 'day' });

export const SCREEN = {
    sun: screenPart('sun', 'The sun, along the top', 'How far the day has gone. When it reaches the last dot on the right, the day ends.'),
    load: screenPart('load', 'Two numbers over something carried', 'The upper one is how many it takes, the lower how many are at it. It moves once the lower is as high as the upper.'),
    health: screenPart('health', 'A circle over a creature', 'What it has left. It is only there while the creature is hurt or in a fight.'),
} as const;

/** The moves either game has, in the order they are told. */
export const MOVES_OF_BOTH = {
    throw: move('throw', 'Throw one at a time', ['A Button'], 'Again and again. On a creature’s back they hold on; on its legs they are shaken off.'),
    up: move('up', 'Throw up to a ledge', ['A Button'], 'Stand close under it first. Yellow ones get highest.'),
    swarm: move('swarm', 'Send everyone', ['C-Stick'], 'Push it at them: the whole group goes at once.'),
    steer: move('steer', 'Go round an edge', ['Hold C-Stick'], 'Push it away from the water or the drop, and the group walks beside you, not behind you.'),
    call: move('call', 'Call them off', ['Hold B Button'], 'Keep the ring over them. They drop what they do, so do it before a creature shakes or bites.'),
    rescue: move('rescue', 'Put out a fire, or save one from the water', ['B Button'], 'Keep the ring over those that burn or drown.'),
    sort: move('sort', 'Take one colour along', ['X Button', 'then B Button'], 'The group splits up by colour. Then whistle over those you want.'),
    pluck: move('pluck', 'Pluck', ['A Button'], 'Stand beside a sprout.'),
    punch: move('punch', 'Punch', ['A Button'], 'With no Pikmin beside you. It does for something small.'),
} as const;

export const HOW_TO_BEAT = {
    snagret: 'A bird’s head on a snake, out of the ground by your feet. Throw at the head while it is stuck or pecks, and call everyone off before it goes down again.',
    mamuta: 'It minds its own until it is hit. It beats Pikmin into the ground, where they come up again as flowers: pluck them and go on.',
    longLegs: 'Only the round body can be hurt, and it is high: throw yellow Pikmin. Stay near the middle, and move when a foot lifts.',
    emperor: 'Buried but for its face. When the tongue comes out, let it lick up a bomb rock: it lies stunned, and that is when everyone strikes the face.',
} as const;

/** The chat's questions about a day in either game. */
export function dayQuestions(game: string, when: Condition) {
    const about = (id: string, label: string, asks: string): Catalogue['chips'][number] => ({ id, label, prompt: `In ${game} I am in {location}. ${asks}`, when });
    return {
        whatNow: about('what-now', 'What can I do with the Pikmin I have?', 'With the Pikmin I have now, what is worth doing here, and what should wait?'),
        whomToBring: about('whom-to-bring', 'Whom do I bring?', 'How many Pikmin, and of which colours, do I bring for what is left here?'),
        beatIt: about('beat-it', 'How do I beat what is near me?', 'How do I beat the creatures near me with the Pikmin I have?'),
        grow: about('grow', 'How do I grow Pikmin faster?', 'What is the quickest way to more Pikmin with what I have now?'),
    };
}

/** The creatures the Map shows, each kind once; one he hasn't met is left out, for the Map has no name for it either. */
export function creaturesNear({ enemies = [] }: GameState, notMet: string): string[] {
    const many = new Map<string, number>();
    for (const { label } of enemies) if (label !== notMet) many.set(label, (many.get(label) ?? 0) + 1);
    return many.size === 0 ? [] : [`Creatures in this area: ${[...many].map(([name, n]) => (n === 1 ? name : `${name} (${n})`)).join(', ')}`];
}

export interface CreaturePage {
    readonly title: string;
    /** the built picture it shows */
    readonly picture: string | undefined;
    readonly how: string;
    readonly areas: readonly string[];
    readonly where?: string;
    readonly seenWhen: Condition;
    readonly isBoss: boolean;
}

/** One creature of the list in Ref, by the name its card on the Map is found by. */
export const creaturePage = ({ title, picture, how, areas, where, seenWhen, isBoss }: CreaturePage): [string, ActorFacts] => [
    actorLabelToSlug(title),
    { name: title, ...(picture === undefined ? {} : { picture }), ...(where === undefined ? {} : { where: [where] }), seenWhen, tip: how, filters: { area: [...areas], ...(isBoss ? { kind: ['boss'] } : {}) } },
];
export const BOSSES_ONLY = { id: 'kind', label: 'Kind', choices: [{ id: 'boss', label: 'Bosses' }] };

/** Two of a hint's three steps: a nudge, then the place or the one trick. The third is what Next itself says. */
export type Hint = readonly [nudge: string, more: string];

/** What Next says while a flag holds; `ending`: of the step whose id ends so, where the flag has several. */
export function stepText(walkthrough: Walkthrough, flag: string, ending = ''): string {
    const step = walkthrough.chapters.find(c => c.id === 'next')?.steps.find(s => s.id.endsWith(ending) && JSON.stringify(s.when).includes(`"${flag}"`));
    guardNotNull(step, () => `Next has no step for ${flag}`);
    return step.text;
}

/** It answers only while Next is its step, which the state says by these flags. */
export const hintFor = (flags: readonly string[], locationIds: readonly string[], [nudge, more]: Hint, whole: string, unless: readonly string[] = []): HintGraph['hints'][number] => ({
    id: `hint_${flags.join('_')}`,
    locationIds: [...locationIds],
    requires: { flags: [...flags] },
    excludes: unless.length === 0 ? {} : { flags: [...unless] },
    reveals: [],
    isPlotSpoiler: false,
    tiers: { '1': nudge, '2': more, '3': whole },
});

/** One line for each hint. */
export const hintFile = ({ hints, ...head }: HintGraph): string => `${JSON.stringify(head).slice(0, -1)},"hints":[\n${hints.map(h => JSON.stringify(h)).join(',\n')}\n]}\n`;
