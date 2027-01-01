import type { Condition, Walkthrough, WalkthroughChapter, WalkthroughStep } from '@mabelguide/sdk';
import { stepShows } from '../../metroid/pictures.js';
import { PICTURED } from '../pictures.js';
import { ARTIFACTS_TOLD } from '../inventory.js';
import { pickupsOf } from '../pickups.js';
import { beenIn, beenTo, errandDue, placeBehind, placeNamed, placeWon, REACTOR_CORE, STORY, storyPin, type Errand, type StoryChapterId, type StoryPlace } from './story.js';

/*
 * The story as Next shows it. The Next card always shows its step's title, so a place is two steps:
 * a look round that names nothing, done once the game's own hint for the place is due, then the place
 * itself. A boss's place is a third: once it has fallen, what it left is there to be picked up. The
 * frigate, before the first hint, and the crater, after the last, go by rooms visited and
 * the artifacts held. A place skipped or done out of order is behind once what it leads to is under
 * way (`placeBehind`). What a place asks for that no place gives is an errand, a step before it (PRIME-17); Missions still lists its upgrade (missions.ts).
 */
const FRIGATE = 'space-pirate-frigate';
const CRATER = 'impact-crater';
const LAST_ROOM = 11;
const ARTIFACTS = pickupsOf('artifacts');

const picture = (of: Parameters<typeof stepShows>[0]) => stepShows(of, PICTURED);
const lookId = (id: string): string => `before-${id}`;

/** What is left to do where the boss has fallen and its prize still lies. */
function prizeStep(p: StoryPlace, { title, boss }: NonNullable<StoryPlace['fightWon']>, won: Condition, behind: Condition): WalkthroughStep {
    return {
        id: `${p.id}-prize`,
        title,
        text: 'The fight here is won. What it was for is still in the room: pick it up before you go.',
        locationId: p.world,
        pinId: storyPin(p).pinId,
        done: behind,
        revealWhen: won,
        shows: [{ actor: boss }],
    };
}

/** What the place asks for, fetched first: the place itself could only send her on to where it is. */
const errandStep = (e: Errand, past: Condition): WalkthroughStep => ({
    id: e.id,
    title: e.title,
    text: e.text,
    locationId: e.world,
    pinId: storyPin(e).pinId,
    done: { any: [{ has: e.item }, past] },
    revealWhen: errandDue(e),
    ...(e.needs ? { needs: [...e.needs] } : {}),
    ...picture({ items: e.about ? [e.about] : (e.needs ?? []) }),
});

function placeSteps(p: StoryPlace): WalkthroughStep[] {
    const behind = placeBehind(p);
    const won = p.fightWon && placeWon(p.fightWon.hint);
    /* the fight won, only its prize is left here */
    const past: Condition = won ? { any: [behind, won] } : behind;
    const named: Condition = { any: [placeNamed(p), behind, ...(won ? [won] : [])] };
    return [
        /* its place shows only as a world she has been to */
        { id: lookId(p.id), title: p.before.title, text: p.before.text, locationId: p.world, done: named, ...picture({ sign: p.before.sign, items: p.before.about ? [p.before.about] : [] }) },
        ...(p.errands ?? []).map(e => errandStep(e, past)),
        {
            id: p.id,
            title: p.title,
            text: p.text,
            locationId: p.world,
            pinId: storyPin(p).pinId,
            done: past,
            revealWhen: placeNamed(p),
            ...(p.needs ? { needs: [...p.needs] } : {}),
            ...picture({ sign: storyPin(p).kind === 'lift' ? 'elevator' : undefined, items: p.needs ?? [] }),
        },
        ...(p.fightWon && won ? [prizeStep(p, p.fightWon, won, behind)] : []),
    ];
}

/** A chapter of hinted places; its title waits for its first place's turn. */
function chapterOf(id: StoryChapterId, title: string, more: readonly WalkthroughStep[] = [], revealWhen?: Condition): WalkthroughChapter {
    const places = STORY.filter(p => p.chapter === id);
    const from = STORY.findIndex(p => p.chapter === id);
    const before = STORY[from - 1];
    const reveal = revealWhen ?? (before ? { any: [placeBehind(before), ...places.map(placeNamed)] } : beenTo('tallon-overworld'));
    return { id, title, revealWhen: reveal, steps: [...places.flatMap(placeSteps), ...more] };
}

/* every beam in turn, then every visor */
const LAST_FIGHT = ['wave-beam', 'ice-beam', 'plasma-beam', 'thermal-visor', 'x-ray-visor', 'phazon-suit'];
const allArtifacts: Condition = { counter: 'artifacts', gte: ARTIFACTS };
const inCrater = beenTo(CRATER);

export const walkthrough: Walkthrough = {
    chapters: [
        {
            id: 'frigate',
            title: 'The frigate',
            locationId: FRIGATE,
            steps: [
                {
                    id: 'explore-frigate',
                    title: 'Find out what happened on the frigate',
                    text: 'Work your way down through the decks. Scan panels to open doors and start the lifts, and save when you can.',
                    pinId: 'next-explore-frigate',
                    ...picture({ sign: 'elevator' }),
                    done: { any: [beenIn(FRIGATE, REACTOR_CORE), beenTo('tallon-overworld')] },
                },
                {
                    id: 'leave-frigate',
                    title: 'Get back to your ship',
                    text: 'Once the fight is won you have seven minutes. The doors are blocked: a way opens into the ship’s ventilation shafts, and they lead back up.',
                    pinId: 'next-leave-frigate',
                    done: beenTo('tallon-overworld'),
                    revealWhen: beenIn(FRIGATE, REACTOR_CORE),
                },
            ],
        },
        chapterOf('ruins', 'Into the ruins'),
        chapterOf('fire-and-snow', 'Heat and snow'),
        chapterOf('further-in', 'Higher and further in'),
        chapterOf('under-water', 'The flooded ways'),
        chapterOf('mines', 'Down the mines'),
        chapterOf('last-doors', 'The last doors'),
        chapterOf(
            'artifacts',
            'The twelve artifacts',
            [
                {
                    id: 'find-artifacts',
                    title: 'Find the Chozo Artifacts',
                    text: 'All twelve are needed. The Items tab lists the ones you hold, and the Map marks one once its room is on the game’s own map.',
                    /* the one in the temple that asks for them */
                    ...picture({ items: ['artifact-of-truth'] }),
                    done: { any: [allArtifacts, inCrater] },
                    revealWhen: ARTIFACTS_TOLD,
                },
                {
                    id: 'bring-artifacts',
                    title: 'Bring them to the Artifact Temple',
                    text: 'Save at your ship first, for a hard fight comes before the way opens. Then step into the light in the middle.',
                    locationId: 'tallon-overworld',
                    pinId: 'next-artifact-temple',
                    ...picture({ items: ['artifact-of-truth'] }),
                    done: inCrater,
                    revealWhen: allArtifacts,
                },
            ],
            ARTIFACTS_TOLD,
        ),
        {
            id: 'crater',
            title: 'The crater',
            locationId: CRATER,
            revealWhen: inCrater,
            steps: [
                {
                    id: 'cross-crater',
                    title: 'Find the way down',
                    text: 'Keep off the glowing ground, which hurts even in your best suit. Floating platforms take you up and round, then tracks cross above it.',
                    pinId: 'next-cross-crater',
                    needs: ['phazon-suit', 'spider-ball'],
                    ...picture({ items: ['phazon-suit', 'spider-ball'] }),
                    done: beenIn(CRATER, LAST_ROOM),
                    revealWhen: inCrater,
                },
                /* the game keeps nothing of its last fight */
                {
                    id: 'last-fight',
                    title: 'Win the last fight',
                    text: 'This is the end of it. What you fight changes as you hurt it: change your beam, and then your visor, to what still works. At the very end, the glowing pools it leaves are what arms you.',
                    pinId: 'next-last-fight',
                    revealWhen: beenIn(CRATER, LAST_ROOM),
                    needs: LAST_FIGHT,
                    ...picture({ items: LAST_FIGHT }),
                },
            ],
        },
    ],
};
