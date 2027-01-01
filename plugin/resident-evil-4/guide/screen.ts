import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { beenIn, chaptersBehind, holds } from '../marks.js';

/* The game's own screen, and what the merchant has, in our own words. */

const ASHLEY_IS_FOUND = chaptersBehind(4);
const part = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `screen-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

export const ON_SCREEN: ReferenceSection = {
    id: 'on-screen',
    title: 'On the screen',
    badge: '',
    intro: 'What each part of the game’s own screen tells you.',
    entries: [
        part('ring', 'The ring at the bottom right', 'Your health. It gets shorter as you are hurt, and turns from green to yellow to red. The name below it is who you are playing.'),
        part('number', 'The number inside it', 'The shots left in the gun in your hand, not what you carry besides. When it reads EMPTY, reload before you shoot.'),
        part('bullet', 'The picture over the number', 'What the gun in your hand fires.'),
        part('second-ring', 'The second ring', 'Ashley’s health, while she is with you. Healing items work on her too.', ASHLEY_IS_FOUND),
        part('word', 'A word at the bottom, with a button', 'What you can do right here: kick, climb, jump, push. In a scene it means now.'),
        part('dot', 'The red dot', 'Where your shot will go. The further off, the more it shakes.'),
        part('scope', 'The round view', 'The rifle’s scope. The C-Stick brings it nearer.', holds('rifle')),
        part('light', 'A beam of light from the floor', 'Something a beaten enemy left. It fades after a while, so pick it up.', beenIn(0x101)),
        part('flames', 'Blue flames', 'A merchant is close by.'),
    ],
};

const goods = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `goods-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

export const GOODS: ReferenceSection = {
    id: 'goods',
    title: 'What the merchant has',
    badge: '',
    intro: 'Besides the guns, which have a page of their own.',
    entries: [
        goods('case', 'A bigger attaché case', 'Worth having early: the rifle and the shotgun take up most of the first one. He has the next size later on.'),
        goods('maps', 'Treasure maps', 'One for each part of the game. They mark treasure on the game’s own map. The Map here shows each room’s treasure once you have been in it.'),
        goods('scopes', 'Scopes', 'For the rifles. Each fits one rifle, so look which before you pay.'),
        goods('stocks', 'Stocks', 'One for a pistol and one for the machine pistol. They take room in the case, and steady the gun.', chaptersBehind(3)),
        goods('spray', 'First aid sprays', 'They heal all of it. Herbs do the same for nothing, so buy one only before a hard fight.'),
        goods('tune-up', 'Tune-ups', 'More power, quicker shots, quicker reloading, more rounds. Put the money into the guns you’ll keep to the end.'),
        goods('no-bullets', 'No bullets', 'He never sells any. Save them: a knee and a kick, the knife for crates.'),
    ],
};
