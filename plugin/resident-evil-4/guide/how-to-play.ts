import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { beenIn, chaptersBehind } from '../marks.js';

/* How the GameCube version is played: its pad, then what the game leaves a player to find out. */

export const HOW_TO_PLAY: readonly ReferenceEntry[] = [
    {
        id: 'how-moving',
        title: 'Moving',
        rows: [
            { label: 'Walk and turn', detail: 'Push the Control Stick forward to walk, sideways to turn.', buttons: ['stick'] },
            { label: 'Run', detail: 'Hold B and push the Control Stick.', buttons: ['stick'], with: ['B'] },
            { label: 'Turn round', detail: 'Hold the Control Stick back and press B.', buttons: ['B'], with: ['stick'] },
            { label: 'Look around', detail: 'Tilt the C-Stick.', buttons: ['cstick'] },
        ],
    },
    {
        id: 'how-fighting',
        title: 'Fighting',
        rows: [
            { label: 'Aim', detail: 'Hold R. The Control Stick moves the red dot. You can’t walk while you aim.', buttons: ['R'], when: ['held'] },
            { label: 'Shoot', detail: 'Hold R and press A.', buttons: ['A'], with: ['R'] },
            { label: 'Reload', detail: 'Hold R and press B.', buttons: ['B'], with: ['R'] },
            { label: 'Knife', detail: 'Hold L and press A. It breaks crates too, and saves bullets.', buttons: ['A'], with: ['L'] },
            { label: 'Kick, open, jump, climb', detail: 'Press A when the screen offers it.', buttons: ['A'] },
        ],
        notes: ['When a scene shows two buttons, press them at once, and keep the pad in your hands: a scene can kill you.'],
    },
    {
        id: 'how-screens',
        title: 'The screens',
        rows: [
            { label: 'Attaché case', detail: 'Press Y. Turn things in it with L and R to make room.', buttons: ['Y'] },
            { label: 'The game’s map', detail: 'Press Z.', buttons: ['Z'] },
            { label: 'Options', detail: 'Press START.', buttons: ['start'] },
            { label: 'Tell Ashley to wait or follow', detail: 'Press X.', buttons: ['X'], revealWhen: chaptersBehind(4) },
        ],
        notes: ['Keys and treasures have a screen of their own, and take no room in the case.'],
    },
    {
        id: 'how-healing',
        title: 'Herbs',
        summary: 'Mix them before you use them.',
        notes: ['Green herbs heal, and two or three together heal more. A red herb does nothing alone: with a green one it heals you fully.', 'A yellow herb with a green one also makes your health bar longer, for good. So never use a green herb alone while you hold a yellow.'],
    },
    {
        id: 'how-merchant',
        title: 'The merchant',
        summary: 'He buys treasure and sells and tunes guns.',
        notes: ['Making a gun hold more also fills it for free. Do it when the gun is empty.', 'Never sell a treasure that has holes in it before its stones are in: Ref lists what fits.', 'If he is killed, that one stays dead.'],
    },
    {
        id: 'how-medallions',
        title: 'Blue medallions',
        summary: 'Fifteen to shoot: seven on the farm, eight by the church.',
        notes: ['Ten earn a free Punisher from the merchant, and all fifteen a stronger one. The Map marks each, and Inventory lists what is left.', 'They still hang there by night. Once you are in the castle there is no way back to them.'],
        revealWhen: beenIn(0x103),
    },
    {
        id: 'how-ammunition',
        title: 'Making bullets last',
        notes: ['A shot to the knee and a kick saves bullets. So does a door or a stair they can only come through one at a time.', 'Snakes hide in some crates: break them with the knife from the side.', 'Shoot nests, glitter on the ceiling and lamps: treasure falls from them.'],
    },
    {
        id: 'how-saving',
        title: 'Saving',
        notes: ['A typewriter saves the game, as often as you like. The Map marks each.', 'When you die you start again from the last door or scene, with what you had there.'],
    },
];

/* the buttons stand apart from the words, which go on from them */
const move = (id: string, title: string, sequence: string[], summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `move-${id}`, title, sequence, summary, ...(revealWhen ? { revealWhen } : {}) });
export const MOVES: ReferenceSection = {
    id: 'moves',
    title: 'Moves',
    badge: '',
    intro: 'What Leon can do with a gun up, a knife out or his feet.',
    entries: [
        move('run', 'Run', ['Hold B Button', 'Control Stick forward'], 'They walk until they are close: run past them, or to where they come one at a time.'),
        move('turn', 'Turn round', ['Control Stick back', 'B Button'], 'He faces the other way at once. Do it to run from a chainsaw.'),
        move('shoot', 'Aim and shoot', ['Hold R Button', 'Control Stick', 'A Button'], 'The red dot is where it hits. He stands still while he aims.'),
        move('reload', 'Reload', ['Hold R Button', 'B Button'], 'Do it while none is near, before the gun is empty.'),
        move('knife', 'Knife', ['Hold L Button', 'A Button'], 'Costs no bullets. Good on crates, snakes and whoever lies on the ground.'),
        move('kick', 'Kick', ['A Button'], 'Beside one who reels from a shot to the head or the knee. It knocks him down and saves bullets.'),
        move('dodge', 'Dodge and shake off', ['The two buttons on the screen'], 'Both at once, the moment they show.'),
        move('ashley', 'Tell Ashley to wait or follow', ['X Button'], 'Leave her where none can come, and call her when it is quiet.', chaptersBehind(4)),
    ],
};
