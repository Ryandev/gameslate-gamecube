import type { Condition, Walkthrough, WalkthroughChapter, WalkthroughStep } from '@mabelguide/sdk';
import { anyIn, chaptersBehind } from '../marks.js';
import { roomId } from '../rooms.js';
import { picturesOf } from './step-pictures.js';
import { STORY, type StoryChapter } from './story.js';

/*
 * The walkthrough from the story's list. A step is behind by its own mark, by the mark of any step
 * after it in its chapter, or by the chapter's end: the easier the game, the fewer of its doors and
 * keys it asks for, and what was used up is no longer held. A step that `stands` can still be to do
 * when what comes after it is done, so nothing past it says it, or a step before it, is behind.
 */

function provenBy(steps: StoryChapter['steps'], i: number): Condition[] {
    const standing = steps.findIndex((s, k) => k >= i && s.stands);
    return steps.slice(i, standing < 0 ? undefined : standing + 1).map(s => s.mark);
}

function stepsOf({ steps }: StoryChapter, isOver: Condition): WalkthroughStep[] {
    return steps.map(({ id, title, text, room, needs, pin, when }, i): WalkthroughStep => ({
        id,
        title,
        text,
        locationId: roomId(room),
        done: anyIn([...provenBy(steps, i), isOver]),
        ...(when ? { when } : {}),
        ...(needs ? { needs: [...needs] } : {}),
        ...(pin ? { pinId: pin } : {}),
        ...picturesOf(id, needs),
    }));
}

const chapterId = (no: string): string => `chapter-${no.toLowerCase()}`;

function chapterOf(chapter: StoryChapter, i: number): WalkthroughChapter {
    const { no, title } = chapter;
    return {
        id: chapterId(no),
        title: i < STORY.length - 1 ? `Chapter ${no}: ${title}` : `${no} chapter: ${title}`,
        ...(i > 0 ? { revealWhen: chaptersBehind(i) } : {}),
        steps: stepsOf(chapter, chaptersBehind(i + 1)),
    };
}

export const walkthrough: Walkthrough = { chapters: STORY.map(chapterOf) };
