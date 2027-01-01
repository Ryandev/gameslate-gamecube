import { guard, type ActorNotesReference, type Condition } from '@mabelguide/sdk';
import { flagSet, TATTLED } from '../flags.js';
import { ROOMS } from '../rooms.js';
import { REACHED_AT } from './reached.js';
import { past } from './story.js';

/*
 * The foes' pages: who is a boss, where that fight is and when it is behind, what to do about a foe
 * the disc's own numbers don't tell, and the list's filters. A foe goes by the game's own number for it.
 */

export interface Boss {
    readonly unit: number;
    readonly room: string;
    readonly beaten: Condition;
    /** who stands where the fight is, when that is another: a partner in it, or an earlier shape */
    readonly fightOf?: number;
}

const inFight = (units: readonly number[], room: string, beaten: Condition, fightOf?: number): Boss[] => units.map(unit => ({ unit, room, beaten, ...(fightOf === undefined ? {} : { fightOf }) }));

export const BOSSES: readonly Boss[] = [
    ...inFight([7], 'gor_02', flagSet(1213)),
    ...inFight([8], 'tik_02', past(21)),
    ...inFight([20], 'hei_10', past(32)),
    ...inFight([23], 'gon_11', past(55)),
    ...inFight([33, 32, 31], 'win_00', past(86), 33),
    ...inFight([34], 'mri_01', past(112)),
    ...inFight([63], 'tou_03', flagSet(2419)),
    ...inFight([64], 'tou_03', past(158)),
    ...inFight([65], 'tou_03', past(164)),
    ...inFight([76], 'jin_00', flagSet(2226)),
    ...inFight([77], 'jin_04', past(200), 79),
    ...inFight([93], 'muj_12', past(253)),
    ...inFight([99], 'muj_00', past(260)),
    ...inFight([107], 'rsh_06', past(332)),
    ...inFight([121], 'aji_14', past(373)),
    ...inFight([132], 'las_26', past(388)),
    ...inFight([135, 134, 133], 'las_09', past(391), 135),
    ...inFight([146], 'las_28', past(400)),
    ...inFight([144, 145], 'las_28', past(400), 144),
    ...inFight([150], 'las_29', past(405), 148),
    ...inFight([171], 'jon_06', flagSet(5085)),
];
export const bossOf = (unit: number): Boss | undefined => BOSSES.find(b => b.unit === unit);

/** Goombella has told of it, or it is a boss already beaten. Until then it has neither name nor picture. */
export function metWhen(unit: number): Condition {
    const boss = bossOf(unit);
    return boss ? { any: [flagSet(TATTLED + unit), boss.beaten] } : flagSet(TATTLED + unit);
}

/* what the game's code has them do, and no number on the disc says */
const MINIS_FIRST = 'While its small ones are round it nothing hurts it: beat those first.';
const SWEET_SONG = 'Its song can send you to sleep: the Feeling Fine badge keeps you awake.';
const KNOWN: ReadonlyMap<number, string> = new Map([
    [8, 'Beat both tentacles first. Then the body drops from above and lies there for two rounds: that is the time to strike.'],
    [17, 'It builds itself friends: beat it before the others.'],
    [20, 'Once he is hurt enough he calls a huge crowd. Keep hitting him and leave the crowd alone: it runs off when he falls.'],
    [23, 'Wear the Attack FX R badge: the sound of your blows weakens her. Near the end she begs for mercy. Don’t believe her.'],
    [29, MINIS_FIRST],
    [31, 'Once a third of her health is gone she brings a blizzard down on both of you, and her powders shrink you: beat her first.'],
    [34, 'When his fists come off they wait a turn before they strike: knock them down first.'],
    [43, 'A blow that doesn’t beat it lights its fuse: finish it before its next turn.'],
    [61, 'Nothing you have hurts him but his brother: let your Yoshi swallow one and spit it at the other.'],
    [62, 'Nothing you have hurts him but his brother: let your Yoshi swallow one and spit it at the other.'],
    [49, 'It makes the others stronger: beat it first.'],
    [51, 'It heals itself and the others: beat it first.'],
    [63, 'His first three blows always come in this order: fire on both of you, a bite that may poison, and a jump on top of you.'],
    [64, 'Late in the fight he hangs from the frame above, where neither jump nor hammer reaches him, and heals. Keep something in your bag for that.'],
    [65, 'Later on he poses to gather strength. His next blow is far heavier: guard.'],
    [66, 'When it gathers strength, beat it before its next turn.'],
    [69, SWEET_SONG],
    [70, `It is gone after a turn or so: strike with the hardest blow you have. ${SWEET_SONG}`],
    [86, 'It can turn into two: don’t leave it for last.'],
    [90, 'It fires another Bullet Bill each turn: beat it before you see to those.'],
    [93, 'In his last shape he drains the crowd to heal himself when he is weak: save your hardest blows for then.'],
    [99, 'Once he is down he gets up again, with a far bigger crowd behind him. Keep something for that.'],
    [103, 'Don’t touch it while sparks fly round it.'],
    [107, 'Beat the three tentacles first: with them gone, the middle has no Defense left. They grow back after a while.'],
    [115, MINIS_FIRST],
    [117, MINIS_FIRST],
    [119, 'It heals the others and weakens you: beat it first.'],
    [121, 'When his fists come off they wait a turn before they strike: knock them down first.'],
    [132, 'When he gathers strength, his biggest breath comes next: let Vivian hide you, or guard.'],
    [144, 'Bowser can take one of your commands away for a while, and Kammy heals him: beat her first.'],
    [145, 'She heals and strengthens both of them: beat her first.'],
    [146, 'With four small ones round him nothing hurts him. Break one at least, then strike.'],
    [147, 'Break these first: with four of them about, nothing hurts Grodus.'],
    [150, 'Part of the way through nothing you do hurts her. Guard, heal and hold out: that part ends by itself, and then the fight goes on.'],
    [171, 'Its breath can freeze, confuse, shrink or send you to sleep: Feeling Fine stops all but the freezing. It can heal itself a few times.'],
]);

/* the log's own words say what to do about these, so ours would only say it twice */
const LOG_SAYS: ReadonlySet<number> = new Set([2, 12, 14, 15, 30, 32, 37, 38, 44, 45, 72, 84, 85, 89, 91, 92, 106, 114, 116, 118, 125, 126, 134, 156, 157, 158, 168]);
export const logSaysHow = (unit: number): boolean => LOG_SAYS.has(unit);
export const knownAdvice = (unit: number): string | undefined => KNOWN.get(unit);

/* the log's words for her give the ending away while she is still there to be beaten */
const KEPT_QUIET: ReadonlySet<number> = new Set([150]);
export const keptQuiet = (unit: number): boolean => KEPT_QUIET.has(unit);

/* an area's own program is called by these letters; the arena has one of its own */
interface Place { readonly id: string; readonly label: string; readonly locationIds: string[] }
const areaName = (name: string): string => name.slice(0, name.indexOf(':'));

/** The places foes are met in, in the story's order. */
const WITHOUT_FOES = ['Petalburg', 'Twilight Town', 'Bowser', 'Pianta Parlor'];
export const PLACES: readonly Place[] = [...new Set(ROOMS.map(r => areaName(r.name)))]
    .filter(label => !WITHOUT_FOES.includes(label))
    .map(label => ({ id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'), label, locationIds: ROOMS.filter(r => areaName(r.name) === label).map(r => r.id) }));

/** The places a foe is listed under: the one the log names, and the areas that have a fight with it. */
export function placesOf(logPlace: string, areas: readonly string[]): string[] {
    const plain = (s: string): string => s.replace(/['’]/g, '’');
    const named = PLACES.filter(p => p.label === plain(logPlace));
    const fought = areas.flatMap(area => {
        const there = PLACES.filter(p => p.locationIds.some(id => id.startsWith(`${area}_`)));
        /* two places share an area's program: the log's word is the better one */
        return there.some(p => named.includes(p)) ? [] : there.slice(0, 1);
    });
    return [...new Set([...named, ...fought].map(p => p.id))];
}

/* nothing in a save says the pit was entered, but those who live nowhere else do */
const PIT = 'Pit of 100 Trials';
const ONLY_IN_THE_PIT = [153, 154, 155, 156, 157, 158, 159, 161, 162, 163, 164, 165, 166, 167, 168, 169, 171];
function reachedWhen({ label, locationIds }: Place): Condition {
    const steps = locationIds.flatMap(id => REACHED_AT.get(id) ?? []);
    if (steps.length > 0) return past(steps.reduce((first, step) => Math.min(first, step)));
    guard(label === PIT, () => `nothing says when ${label} is reached`);
    return { any: ONLY_IN_THE_PIT.map(unit => flagSet(TATTLED + unit)) };
}

export const BOSS_KIND = 'boss';
export const ORDINARY_KIND = 'ordinary';
export const FOES: ActorNotesReference & { readonly id: string } = {
    id: 'foes',
    title: 'Enemies',
    intro: 'A foe is named once Goombella has used her Tattle on it, as in the game’s own log, and a boss once it is beaten.',
    filters: [
        { id: 'kind', label: 'Kind', choices: [{ id: BOSS_KIND, label: 'Bosses' }, { id: ORDINARY_KIND, label: 'Ordinary enemies' }] },
        { id: 'place', label: 'Place', choices: PLACES.map(p => ({ id: p.id, label: p.label, locationIds: p.locationIds, revealWhen: reachedWhen(p) })) },
    ],
};
