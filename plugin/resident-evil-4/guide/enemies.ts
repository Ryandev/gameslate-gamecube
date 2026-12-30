import type { Condition, ReferenceEntry } from '@mabelguide/sdk';
import { anyIn, anyOf, beenIn, chaptersBehind, doneIn, doorOpened, holds, told } from '../marks.js';

/*
 * Who is met and how to beat them, in a line or two to read mid-fight. Each is told only once the room
 * it is first met in has been entered, or, for the story's own people, once the fight is on or over.
 */

interface Foe {
    readonly id: string;
    readonly name: string;
    readonly met: Condition;
    readonly tip: string;
    readonly weak: string;
}

const FOES: readonly Foe[] = [
    { id: 'village-ganado', name: 'Village Ganado', met: beenIn(0x101), weak: 'Head and knees', tip: 'Shoot the head or a knee, then run up and kick: it hits everyone near. Back off before they are round you.' },
    { id: 'dr-salvador', name: 'Dr. Salvador', met: anyOf(beenIn(0x103), chaptersBehind(1)), weak: 'Head', tip: 'One touch of the chainsaw kills. Keep a room’s length away, shoot the head, and knock him down with the shotgun when he gets close.' },
    { id: 'del-lago', name: 'Del Lago', met: chaptersBehind(3), weak: 'Mouth and head', tip: 'Harpoons only, and they never run out. Throw when it comes at you head on, and steer round the trees while it tows you.' },
    { id: 'las-plagas', name: 'Las Plagas', met: beenIn(0x10c), weak: 'The growth itself', tip: 'By night, some grow one from the neck when the head goes. It hates light: one flash grenade kills every one that is out.' },
    { id: 'el-gigante', name: 'El Gigante', met: beenIn(0x119), weak: 'The growth on its back', tip: 'Shoot from afar until it bends over, then climb up and cut. Press what the screen asks when it charges. If you freed the dog, it helps.' },
    { id: 'colmillos', name: 'Colmillos', met: beenIn(0x118), weak: 'Anywhere, close up', tip: 'Dogs with something in their backs. Let them come to you and use the shotgun. If one has you down, press fast.' },
    { id: 'bella-sisters', name: 'Bella Sisters', met: beenIn(0x11d), weak: 'Head', tip: 'Two chainsaws at once. Stun both with a flash grenade, get up high, and blow up the barrels beside them.' },
    { id: 'bitores-mendez', name: 'Bitores Mendez', met: anyOf(holds('false-eye'), doorOpened(8), beenIn(0x200)), weak: 'His spine, then his chest', tip: 'Shoot the bent back until he comes apart. The half that is left swings from the beams: bring it down and shoot close up.' },
    { id: 'castle-ganado', name: 'Castle Ganado', met: beenIn(0x202), weak: 'Head and knees', tip: 'Shields stop bullets: use a grenade, or the shotgun to break them. Shoot the archers first.' },
    { id: 'leader-zealot', name: 'Leader Zealot', met: beenIn(0x207), weak: 'Head', tip: 'The one in red often holds what you need. He would sooner run than fight, so chase him with the rifle.' },
    { id: 'garrador', name: 'Garrador', met: beenIn(0x208), weak: 'The growth on his back', tip: 'He’s blind. Walk, don’t run. Shoot a bell, wait till he strikes at it, and shoot his back.' },
    { id: 'novistador', name: 'Novistador', met: anyOf(beenIn(0x209), beenIn(0x20a)), weak: 'Anywhere, close up', tip: 'Look for the shimmer, the bright eyes and the breath. The shotgun knocks fliers out of the air. The eyes they leave fit a lamp.' },
    { id: 'armadura', name: 'Armadura', met: anyOf(told(38), chaptersBehind(10)), weak: 'What comes out of the helmet', tip: 'Shoot the helmet off, then stun what crawls out with a flash grenade: it dies at once.' },
    { id: 'verdugo', name: 'Verdugo', met: chaptersBehind(11), weak: 'Anywhere, while frozen', tip: 'Freeze it with a tank of nitrogen, then use the hardest shots you have. Or only run until the lift comes. A rocket ends it.' },
    { id: 'ramon-salazar', name: 'Ramon Salazar', met: told(131), weak: 'The big eye, then himself', tip: 'Shoot the eye and the shell opens. Then aim at him. Stay upstairs, and run from the jaws.' },
    { id: 'soldier-ganado', name: 'Soldier Ganado', met: beenIn(0x301), weak: 'Head and knees', tip: 'Crossbows, stun rods and rockets. Use walls and doors, and let red barrels do the work.' },
    { id: 'hammer-ganado', name: 'Hammer Ganado', met: beenIn(0x306), weak: 'Head', tip: 'Armour covers the body. Shoot the head or the legs, and never stand still in front of the hammer.' },
    { id: 'jj', name: 'J.J.', met: beenIn(0x303), weak: 'Head', tip: 'Wait behind a wall while his gun turns, then shoot in the pause. The rifle or a magnum makes it short.' },
    { id: 'regenerator', name: 'Regenerator', met: told(51), weak: 'The growths inside, seen through the infrared scope', tip: 'What you shoot off grows back. Shoot every growth the infrared scope shows. Without it, fire hurts them, and they are slow.' },
    { id: 'iron-maiden', name: 'Iron Maiden', met: anyOf(told(77), chaptersBehind(15)), weak: 'The growths inside, one on its back', tip: 'It grows back too, and has spikes. Never within arm’s reach. Shoot a leg off, and the growth on its back shows.' },
    { id: 'u-3', name: 'U-3', met: beenIn(0x31d), weak: 'What comes out of it', tip: 'In the cages, only drive it off. On the ground, keep moving, lead it past the barrels, and shoot when it comes up.' },
    { id: 'jack-krauser', name: 'Jack Krauser', met: anyOf(holds('piece-of-the-holy-beast-serpent'), doneIn(0x31c, 4), told(83)), weak: 'His legs, when his arm covers him', tip: 'The knife hurts him more than you’d think. When the arm goes up as a shield, shoot his feet.' },
    { id: 'osmund-saddler', name: 'Osmund Saddler', met: told(54), weak: 'The eyes on the legs, then the big one', tip: 'Shoot the leg eyes until he falls, then climb up and cut. Barrels and beams help. The special rocket ends it.' },
];

export const ENEMIES: readonly ReferenceEntry[] = FOES.map(f => ({
    id: `foe-${f.id}`,
    title: f.name,
    summary: f.tip,
    rows: [{ label: 'Weak spot', detail: f.weak }],
    revealWhen: f.met,
}));

export const ANY_FOE_MET: Condition = anyIn(FOES.map(f => f.met));
