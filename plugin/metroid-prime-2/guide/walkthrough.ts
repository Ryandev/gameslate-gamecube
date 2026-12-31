import { guardNotNull, type Condition, type Walkthrough, type WalkthroughChapter, type WalkthroughStep } from '@mabelguide/sdk';
import { hintDone, hintRaised } from '../../metroid/hints.js';
import { SKY_KEYS_TOLD } from '../inventory.js';
import { pickupsOf } from '../pickups.js';
import { pickedUp, placeBehind, placeNamed, placeWon, STORY, storyPin, WAY_OUT, type Errand, type StoryChapterId, type StoryPlace } from './story.js';

/*
 * The story as Next shows it: a step a place, one more before it where the game has named none yet,
 * and one after a boss that leaves its prize lying. The Next card always shows its step's title.
 */
const GATEWAY = 'sky-temple-gateway';
const LAST_HINT = 43;

const errandStep = (e: Errand, p: StoryPlace, behind: Condition): WalkthroughStep => ({
    id: e.id,
    title: e.title,
    text: e.text,
    locationId: e.world,
    pinId: storyPin(e),
    done: { any: [pickedUp(e.world, e.upgrade.object), behind] },
    revealWhen: placeNamed(p),
    ...(e.needs ? { needs: [...e.needs] } : {}),
});

function placeSteps(p: StoryPlace): WalkthroughStep[] {
    const behind = placeBehind(p);
    const named = placeNamed(p);
    const pinId = storyPin(p);
    /* the fight won, only its prize is left here */
    const won = p.prize === undefined ? undefined : placeWon(p);
    return [
        ...(p.before ? [{ id: `before-${p.id}`, title: p.before.title, text: p.before.text, locationId: 'temple-grounds', done: { any: [named, behind] } }] : []),
        ...(p.errands ?? []).map(e => errandStep(e, p, behind)),
        {
            id: p.id,
            title: p.title,
            text: p.text,
            locationId: p.world,
            pinId,
            done: won ? { any: [behind, won] } : behind,
            revealWhen: named,
            ...(p.needs ? { needs: [...p.needs] } : {}),
        },
        ...(won && p.prize !== undefined
            ? [{ id: `${p.id}-prize`, title: p.prize, text: 'The fight here is won. What it was for is still in the room: pick it up before you go.', locationId: p.world, pinId, done: behind, revealWhen: won }]
            : []),
    ];
}

const stepsOf = (id: StoryChapterId): WalkthroughStep[] => STORY.filter(p => p.chapter === id).flatMap(placeSteps);

/** A chapter; its title waits for its first place's turn. */
function chapterOf(id: StoryChapterId, title: string, steps = stepsOf(id)): WalkthroughChapter {
    const first = STORY.find(p => p.chapter === id);
    guardNotNull(first, `no place in ${id}`);
    return { id, title, ...(first === STORY[0] ? {} : { revealWhen: placeNamed(first) }), steps };
}

const allKeys: Condition = { counter: 'skyTempleKeys', gte: pickupsOf('sky-temple-keys') };
const gateway = STORY.find(p => p.id === GATEWAY);
guardNotNull(gateway, 'the last door is no place of the story');

const findKeys: WalkthroughStep = {
    id: 'find-sky-temple-keys',
    title: 'Find the Sky Temple Keys',
    text: 'Nine of them are hidden on the dark side, in caches only the Dark Visor shows. The Items tab lists the ones you have, and the Map marks one once its room is on the game’s own map.',
    needs: ['dark-visor'],
    done: { any: [allKeys, placeBehind(gateway)] },
    revealWhen: SKY_KEYS_TOLD,
};

/* the game keeps nothing of its very last fight */
const wayOut: WalkthroughStep = {
    id: WAY_OUT.id,
    title: 'Get out',
    text: 'It is all coming down, and there is a clock on it. Run back the way you came: one more fight stands between you and the way home.',
    locationId: WAY_OUT.world,
    pinId: storyPin(WAY_OUT),
    revealWhen: hintDone(LAST_HINT),
};

export const walkthrough: Walkthrough = {
    chapters: [
        chapterOf('marines', 'The marines’ trail'),
        chapterOf('desert', 'Into the desert'),
        chapterOf('desert-dark', 'The desert’s dark side'),
        chapterOf('bog', 'Down to the bog'),
        chapterOf('bog-dark', 'The bog’s dark side'),
        chapterOf('fortress', 'The fortress in the cliffs'),
        chapterOf('fortress-dark', 'The fortress’s dark side'),
        { ...chapterOf('end', 'The last temple', [findKeys, ...stepsOf('end'), wayOut]), revealWhen: hintRaised(gateway.hint ?? LAST_HINT) },
    ],
};
