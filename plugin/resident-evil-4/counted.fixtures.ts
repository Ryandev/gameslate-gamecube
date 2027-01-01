import { ofMaps, ofMoments, ofPack, share, stepsOf, written, type Built, type Counts } from '../gamecube/fixtures/counted.js';
import { BOSSES } from './bosses.js';
import { FOES } from './foes.js';
import { enemyFacts } from './guide/enemies.js';
import { WEAPONS } from './guide/weapons.js';
import { re4HintGraph } from './hint-graph.js';
import { RE4_KEYS } from './items.js';
import { nextFlag } from './next-flag.js';
import { catalogue, re4Pack } from './pack.js';
import { ROOMS, WITHOUT_MAP } from './rooms.js';
import { re4State, type Re4Raw } from './source.js';

/* How many of how many, for support.json: what is Resident Evil 4's own. Tests only. */

const KINDS = FOES.filter(f => f.sort !== 'boss').map(f => f.name);
const BOSS_NAMES = FOES.filter(f => f.sort === 'boss').map(f => f.name);
const KINDS_FROM = 'The ordinary kinds the game’s own numbers of its people mean';
const THE_ROOMS = 'The disc’s own list of the rooms of the story';
const actors = enemyFacts();
const pageOf = (id: string) => catalogue.reference.find(r => r.id === id)?.entries ?? [];
const titles = (id: string): string[] => pageOf(id).map(e => e.title);
const isTold = (name: string): boolean => Object.values(actors).some(a => a.name === name && a.tip !== undefined);

/* what goes in place one piece at a time, so the step says it in words (REFOUR-33) */
const IN_WORDS = ['swords', 'maze-door', 'ornaments', 'grails', 'mine-rock', 'ruins-door'];
const needing = stepsOf(re4Pack).filter(s => 'needs' in s || IN_WORDS.includes(s.id)).map(s => s.title);

/* a treasure has its place on its row of the lists, a gun on its page in Ref */
const rows = catalogue.collectibles.flatMap(list => list.entries ?? []).filter(row => row.icon !== undefined);
const isPlaced = new Set([...WEAPONS.filter(w => w.where !== undefined).map(w => w.item), ...rows.filter(row => row.where !== undefined).map(row => row.icon)]);
const isOnMap = new Set(rows.filter(row => row.pinId !== undefined).map(row => row.icon));
const lyingInOnePlace = catalogue.items.filter(({ id }) => RE4_KEYS.some(key => key.id === id) || rows.some(row => row.icon === id));

export const ofThePack = (): Counts => ({
    ...ofPack(re4Pack, { actors, hints: re4HintGraph(), isHintFor: ({ requires }, step) => (requires?.flags ?? []).includes(nextFlag(step.id)) }),
    'map.everyArea': share(ROOMS, { has: r => !WITHOUT_MAP.has(r.no), name: r => r.name, from: THE_ROOMS }),
    'map.enemyTips': share(KINDS, { has: isTold, name: name => name }),
    'map.bossTips': share(BOSS_NAMES, { has: isTold, name: name => name, from: 'Who the story’s big fights are against, by the game’s lists of who is about' }),
    'map.items': written(['Treasures', 'Keys and weapons', 'Ammunition and healing', 'Files', 'Blue medallions'], ['Eggs, fish and snakes'], 'The kinds of thing that lie in a room by the disc’s lists, and what its animals leave'),
    'map.pointsOfInterest': written(['Typewriters', 'Ladders', 'The merchant'], ['Shooting ranges', 'Levers and switches'], 'The kinds of thing that stand still in a room and that he uses'),
    'items.carried': written(catalogue.items.map(i => i.label), [], 'The guns, keys and treasures in the game’s own list of things'),
    'items.equipment': written(['His case'], ['The gun in his hands'], 'Where the game keeps what he can use'),
    'items.counts': written(['Pesetas', 'Rounds by kind', 'Grenades by kind', 'Herbs and sprays', 'Treasures of a kind', 'Medallions'], ['Rounds left in the gun he holds'], 'The numbers on the game’s own screens'),
    'items.vitals': written(['Leon’s health'], ['Ashley’s health'], 'The rings at the bottom right of the game’s screen'),
    'items.showOnMap': share(lyingInOnePlace, { has: i => isOnMap.has(i.id), name: i => i.label }),
    'items.whereToFind': share(catalogue.items, { has: i => isPlaced.has(i.id), name: i => i.label }),
    'missions.main': { have: catalogue.walkthrough?.chapters.length ?? 0 },
    'missions.optionalBosses': share(BOSSES.filter(b => 'isOptional' in b), { has: b => catalogue.missions.some(m => m.id === `beat-${b.id}`), name: b => b.id, from: 'Who somebody left alone and still finished, by shared saves' }),
    'missions.requirements': written(needing, [], 'What the game’s doors, dials and altars take'),
    'missions.collectibles': written(['Blue medallions', 'Treasures'], ['Files', 'Bottle caps'], 'What the game keeps of things to find'),
    'ref.controls': written(['Control Stick', 'C-Stick', 'A Button', 'B Button', 'X Button', 'Y Button', 'Z Button', 'L Button', 'R Button', 'START'], ['Control Pad'], 'Every button and stick of the pad'),
    'ref.howToPlay': { have: pageOf('how_to_play').flatMap(e => e.notes ?? []).length },
    'ref.moves': { have: titles('moves').length },
    'ref.people': written(titles('people'), [], 'Who speaks or is spoken of in the game’s own films'),
    'chat.knowsYourGame': written(['The place', 'His health', 'What he carries', 'The next step'], []),
    'chat.suggestions': { have: catalogue.chips.length },
});

export const ofTheMaps = (built: Built): Counts => {
    const pins = built.places.flatMap(p => (p.map?.layers ?? []).flatMap(l => l.landmarks));
    const lying = pins.filter(p => ['treasure', 'keys', 'supplies', 'files', 'medallions'].includes(p.category ?? ''));
    return {
        ...ofMaps(re4Pack, built),
        'map.clearsFound': share(lying, { has: p => p.collectedBy !== undefined, name: p => p.label }),
        'map.exits': share(pins.filter(p => p.category === 'ways'), { has: p => p.opensPlace !== undefined, name: p => p.label, from: 'The ways out in the disc’s rooms that somebody walks to' }),
    };
};
export const ofTheMoments = (moments: readonly Re4Raw[], built: Pick<Built, 'places'>): Counts => ofMoments(moments.map(raw => re4State(raw, 1)), built, { all: KINDS, from: KINDS_FROM });
