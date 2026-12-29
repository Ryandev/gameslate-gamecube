import type { Condition, Walkthrough, WalkthroughChapter, WalkthroughStep } from '@gameslate/sdk';
import { ARTIFACTS_TOLD } from '../inventory.js';
import { pickupsOf } from '../pickups.js';
import { beenIn, beenTo, placeBehind, placeNamed, STORY, storyPin, type StoryChapterId, type StoryPlace } from './story.js';

/*
 * The story as Next shows it. The Next card always shows its step's title, so a place is two steps:
 * a look round that names nothing, done once the game's own hint has named the place, then the place
 * itself. The frigate, before the first hint, and the crater, after the last, go by rooms visited and
 * the artifacts held. A place skipped or done out of order is behind once what it leads to is under
 * way (`placeBehind`); Missions still lists its upgrade (missions.ts).
 */
const FRIGATE = 'space-pirate-frigate';
const REACTOR_CORE = 25;
const CRATER = 'impact-crater';
const LAST_ROOM = 11;
const ARTIFACTS = pickupsOf('artifacts');

const lookId = (id: string): string => `before-${id}`;

function placeSteps(p: StoryPlace): WalkthroughStep[] {
    const behind = placeBehind(p);
    const named: Condition = { any: [placeNamed(p), behind] };
    return [
        /* its place shows only as a world she has been to */
        { id: lookId(p.id), title: p.before.title, text: p.before.text, locationId: p.world, done: named },
        {
            id: p.id,
            title: p.title,
            text: p.text,
            locationId: p.world,
            pinId: storyPin(p).pinId,
            done: behind,
            revealWhen: placeNamed(p),
            ...(p.needs ? { needs: [...p.needs] } : {}),
        },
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
                    done: { any: [beenIn(FRIGATE, REACTOR_CORE), beenTo('tallon-overworld')] },
                },
                {
                    id: 'leave-frigate',
                    title: 'Get back to your ship',
                    text: 'Once the fight is won you have seven minutes. A hatch by the blocked door starts the way back up, and it is a different way from the one you came.',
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
                    done: { any: [allArtifacts, inCrater] },
                    revealWhen: ARTIFACTS_TOLD,
                },
                {
                    id: 'bring-artifacts',
                    title: 'Bring them to the Artifact Temple',
                    text: 'Save at your ship first, for a hard fight comes before the way opens. Then step into the light in the middle.',
                    locationId: 'tallon-overworld',
                    pinId: 'next-artifact-temple',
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
                    done: beenIn(CRATER, LAST_ROOM),
                    revealWhen: inCrater,
                },
                /* the game keeps nothing of its last fight */
                { id: 'last-fight', title: 'Win the last fight', text: 'This is the end of it. There is no save from here on.', revealWhen: beenIn(CRATER, LAST_ROOM) },
            ],
        },
    ],
};
