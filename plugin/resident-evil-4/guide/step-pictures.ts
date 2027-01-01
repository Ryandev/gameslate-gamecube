import { type StepShow, type WalkthroughStep } from '@mabelguide/sdk';
import { foeNamed } from '../foes.js';
import { pictureId } from './enemies.js';

/*
 * What a step is about, drawn over the piece of map where it is: the thing its words already name, never one that
 * comes as a surprise. A step that isn't about a thing has the place alone.
 */

const item = (id: string): StepShow => ({ item: id });

export const ABOUT: Readonly<Record<string, [StepShow, ...StepShow[]]>> = {
    emblem: [item('emblem-left-half'), item('emblem-right-half')],
    'chief-key': [item('insignia-key')],
    barn: [item('false-eye')],
    swords: [item('golden-sword'), item('platinum-sword')],
    'castle-key': [item('castle-gate-key')],
    'gallery-key': [item('gallery-key')],
    goat: [item('goat-ornament')],
    moonstone: [item('moonstone-left-half'), item('moonstone-right-half')],
    'stone-tablet': [item('stone-tablet')],
    'family-insignia': [item('salazar-family-insignia')],
    lion: [item('lion-ornament')],
    ornaments: [item('lion-ornament'), item('goat-ornament')],
    'queens-grail': [item('queens-grail')],
    'kings-grail': [item('kings-grail')],
    grails: [item('kings-grail'), item('queens-grail')],
    'mine-rock': [item('dynamite')],
    'mine-carts': [item('stone-of-sacrifice')],
    'mine-key': [item('key-to-the-mine')],
    'freezer-card': [item('freezer-card-key')],
    'cell-key': [item('storage-room-card-key')],
    /* seen from a lorry on the move: the one place without a map */
    lorry: [{ actor: pictureId(foeNamed('soldier-ganado').name) }],
    panther: [item('piece-of-the-holy-beast-panther')],
    eagle: [item('piece-of-the-holy-beast-eagle')],
    'ruins-tower': [item('piece-of-the-holy-beast-serpent')],
    'ruins-door': [item('piece-of-the-holy-beast-panther'), item('piece-of-the-holy-beast-eagle')],
    'jet-ski-key': [item('jet-ski-key')],
};

/** The pictures of a step: what it is about, else what it uses up. */
export function picturesOf(step: string, needs: readonly string[] = []): Pick<WalkthroughStep, 'shows'> {
    const [needed] = needs;
    const shows = ABOUT[step] ?? (needed === undefined ? undefined : [item(needed)]);
    return shows ? { shows } : {};
}
