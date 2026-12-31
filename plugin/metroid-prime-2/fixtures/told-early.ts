import { namesMatcher } from '@mabelguide/sdk';
import { STORY, type StoryPlace } from '../guide/story.js';
import { PRIME2_KEYS, PRIME2_UPGRADES } from '../items.js';
import { PRIME2_WORLDS } from '../worlds.js';
import { drawnText, type BuiltMaps } from './drawn.js';
import { everywhere, Play } from './play.js';

/* who waits at the end of a way: never named anywhere, before or after */
export const FOES = [
    'Dark Samus', 'Emperor Ing', 'Amorbis', 'Chykka', 'Quadraxis', 'Splinter', 'Alpha Splinter', 'Bomb Guardian', 'Jump Guardian', 'Dark Missile Trooper',
    'Boost Guardian', 'Grapple Guardian', 'Spider Guardian', 'Power Bomb Guardian', 'Alpha Blogg', 'Blogg', 'Caretaker', 'U-Mos', 'Phazon',
];
const DARK = ['Dark Aether', 'Sky Temple Grounds', 'Dark Agon Wastes', 'Dark Torvus Bog', 'Ing Hive', 'dark side'];
const CHAPTER_WORDS = ['desert', 'bog', 'fortress'];

/** What the play shows of a thing it hasn't met: a line a text, empty when nothing is told early. */
export function toldEarly(play: Play, maps: BuiltMaps, named: readonly StoryPlace[], isDark: (world: string, room: number) => boolean): string[] {
    const state = play.state();
    const held = new Set(state.inventory);
    /* the first talk in the Great Temple tells her of it */
    const metDark = play.hints[4] !== 0 || [...play.been].some(([world, rooms]) => [...rooms].some(room => isDark(world, room)));
    const metWorld = (id: string) => (play.been.get(PRIME2_WORLDS.find(w => w.id === id)?.id ?? 'temple-grounds')?.size ?? 0) > 0;
    /* the lift's own pin names the world past it, as the game's map does; those are told by their rooms */
    const lifted = new Set(PRIME2_WORLDS.flatMap(w => Object.entries(w.lifts).flatMap(([room, to]) => (play.been.get(w.id)?.has(Number(room)) ? [to] : []))));
    const sent = new Set(named.flatMap(p => [p.world, ...p.title.includes('Transport to') ? [PRIME2_WORLDS.find(w => p.title.includes(w.name))?.id ?? p.world] : []]));
    const rooms = new Set(named.map(p => p.name));
    const wait = namesMatcher([
        ...FOES,
        ...(metDark ? [] : DARK),
        ...(['agon-wastes', 'torvus-bog', 'sanctuary-fortress'] as const).flatMap((id, i) => (metWorld(id) || lifted.has(id) || sent.has(id) ? [] : [PRIME2_WORLDS.find(w => w.id === id)?.name ?? '', CHAPTER_WORDS[i] ?? ''])),
        ...[...PRIME2_UPGRADES, ...PRIME2_KEYS].filter(i => !held.has(i.id)).map(i => i.name),
    ]);
    const laterRoom = namesMatcher(STORY.map(p => p.name).filter(n => !rooms.has(n) && !STORY.some(p => p.name === n && play.been.get(p.world)?.has(p.room))));
    /* "Undertemple Access", once told, is no word of the Undertemple */
    const longest = [...rooms].sort((a, b) => b.length - a.length);
    const withoutNamed = (text: string) => longest.reduce((left, name) => left.replaceAll(name, '...'), text);
    return (['found', 'left'] as const).flatMap(level =>
        drawnText(state, level, maps)
            .filter(({ text }) => wait(text) || laterRoom(withoutNamed(text)))
            .map(({ where, text }) => `${level}: ${where}: ${text}`),
    );
}

/** The whole story in its order, looked at before and after each place, then every room visited with nothing held. */
export function sweep(maps: BuiltMaps, isDark: (world: string, room: number) => boolean): string[] {
    const told: string[] = [];
    const play = new Play().visit('temple-grounds', 0);
    const look = (named: readonly StoryPlace[], at: string) => told.push(...toldEarly(play, maps, named, isDark).map(t => `${at}: ${t}`));
    look([], 'landing');
    play.visit('temple-grounds', 17);
    for (const [i, p] of STORY.entries()) {
        /* a batch is named in one moment */
        const named = STORY.filter((q, j) => j <= i || (q.together !== undefined && q.together === p.together));
        look(named, `before ${p.id}`);
        for (const e of p.errands ?? []) play.fetch(e);
        play.do(p);
        if (p.upgrade) play.take(p.world, p.upgrade.object);
    }
    look(STORY, 'after all');
    told.push(...toldEarly(everywhere(), maps, [], isDark).map(t => `everywhere: ${t}`));
    return told;
}
