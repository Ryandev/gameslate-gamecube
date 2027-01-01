import fs from 'node:fs';
import { actorLabelToSlug, evaluate, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { openGcDisc } from '../../gamecube/disc.js';
import { getArchiveFile, readArchive } from '../../gamecube/rarc.js';
import { cardPicture, isDark } from '../../gamecube/rim.js';
import { stateWith } from '../fixtures/story.js';
import { COURSES } from '../guide/courses.js';
import { metWhen, DARK, NO_PICTURE, PAGES } from '../guide/creature-notes.js';
import { shineOf } from '../shines.js';
import { YOSHI_ITEM } from '../icons.js';
import { AREA, episodesOf, findPlace } from '../stages.js';
import { CREATURE_MODELS, type CreatureModel } from './creature-models.js';
import { buildCreaturePictures, dressed, painted, yoshiPicture } from './creature-pictures.js';
import { sceneNodes, stageScenes } from './scene.js';

const DISC = findLocalEnv('SUNSHINE_DISC');
/* not a budget: it reads every stage of the disc */
const TIMEOUT_MS = 240_000;

function discFile(file: string): InputFile {
    const fd = fs.openSync(file, 'r');
    return { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => {
        const out = new Uint8Array(length);
        return out.subarray(0, fs.readSync(fd, out, 0, length, offset));
    } };
}

/** What a stage's scene calls each: the creature itself, or what sends it. */
const SCENE_NAMES: Readonly<Record<string, readonly string[]>> = {
    'Piranha made of slime': ['GateKeeper'],
    'Swoopin’ Stu': ['NameKuriManager', 'DiffusionNameKuriManager'],
    'Strollin’ Stu': ['HamuKuri', 'HamuKuriManager', 'BossDangoHamuKuri', 'DangoHamuKuriManager'],
    'Soarin’ Stu': ['HaneHamuKuri', 'HaneHamuKuri2'],
    'Swipin’ Stu': ['DoroHaneKuri'],
    'Smolderin’ Stu': ['FireHamuKuri'],
    'Piranha Plant': ['StayPakkun'],
    Piranhabon: ['GorogoroManager'],
    Pokey: ['HanaSambo'],
    'Pokey head': ['SamboHead', 'SamboHeadManager'],
    'Seedy Pod': ['Yumbo'],
    Poink: ['PopoManager'],
    'Wind Duppy': ['Kazekun'],
    Bees: ['BeeHive'],
    Blooper: ['Gesso', 'LandGesso'],
    Bloopad: ['MameGesso'],
    Klamber: ['Kumokun'],
    Pondskater: ['Amenbo'],
    Plurp: ['Kukku'],
    'Wire Trap': ['WireTrap'],
    'Cheep-Cheep': ['TabePuku', 'TobiPukuLaunchPad'],
    'Lava Cheep-Cheep': ['MoePukuLaunchPad'],
    'Bob-omb': ['BombHeiManager'],
    'Bullet Bill': ['KillerManager', 'CoasterKillerManager'],
    'Snooza Koopa': ['TamaNoko'],
    'Electro-Koopa': ['ElecNokonoko', 'AmiNoko'],
    Cataquack: ['PoiHana', 'PoiHanaRed', 'SleepPoiHana'],
    Plungelo: ['ChuuHanaManager'],
    Boo: ['LoopTelesa', 'BoxTelesa', 'SeeTelesa'],
    'Sleepy Boo': ['DebuTelesa'],
    Glorpedo: ['IgaigaManager'],
    'Chain Chomplet': ['FireWanwan'],
    'Petey Piranha': ['BossPakkun'],
    'Gooper Blooper': ['BossGesso'],
    Wiggler: ['BossHanachan'],
    'Mecha Bowser': ['TinKoopa'],
    'Monty Mole': ['Cannon'],
    'Great Electro-Koopa': ['AmiKing'],
    Phantamanta: ['BossManta'],
    'King Boo': ['BossTelesa'],
    'Eely-Mouth': ['BossEel'],
    'Chain Chomp': ['BossWanwan'],
    'Shadow Mario': ['EMario'],
    Bowser: ['Koopa'],
    'Bowser Jr.': ['KoopaJr'],
};
/** What a scene has beside them that looks like a creature, and why no page tells of it. */
const NOT_TOLD: Readonly<Record<string, string>> = {
    KBossPakkun: 'the sleeper on the windmill, who is Petey (SUNSHINE-27)',
    SleepBossHanachan: 'Wiggler asleep, an episode before he is fought',
    SamboFlower: 'a flower: its seed is the Pokey head',
    BalloonKoopaJr: 'a balloon to shoot, in the shape of Bowser’s son',
    SurfGesoGreen: 'a Blooper to ride',
    SurfGesoRed: 'a Blooper to ride',
    SurfGesoYellow: 'a Blooper to ride',
    TelesaSlot: 'King Boo’s reels',
    MapObjRootPakkun: 'the root Petey tears out of the ground',
    MarioModokiTelesa: 'a Boo in Shadow Mario’s shape, who goes by that name until he shows himself',
    DemoCannon: 'the cannon Mario rides',
    LimitKoopaJr: 'the same son of Bowser’s',
};
/** The plaza's step that comes before any course. */
const SQUARE_CLEANED = 0x384;
/** Fought in a stage of its own, which the disc gives no episode: the episode its way opens in, by the guide. */
const IN_AN_ARENA: Readonly<Record<string, Readonly<Record<string, number>>>> = {
    'Petey Piranha': { bianco: 2 },
    'Gooper Blooper': { ricco: 1 },
    'Mecha Bowser': { pinna: 1 },
    'King Boo': { sirena: 5 },
    /* what his reels send */
    'Strollin’ Stu': { sirena: 5 },
    Poink: { sirena: 5 },
    Blooper: { sirena: 5 },
    'Bob-omb': { sirena: 5 },
    'Eely-Mouth': { noki: 4 },
};

const words = (bytes: string, n: number, more: number[] = []): number[] => [...bytes].map(c => c.charCodeAt(0)).concat([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255], more);
/** A J3D file of blocks that hold one byte each, eight of them. */
function fakeJ3d(...blocks: readonly (readonly [name: string, fill: number])[]): Uint8Array {
    const body = blocks.flatMap(([name, fill]) => words(name, 16, Array.from({ length: 8 }, () => fill)));
    const head = [...words('J3D2bmd3', 32 + body.length), 0, 0, 0, blocks.length, ...Array.from({ length: 16 }, () => 0)];
    return Uint8Array.from([...head, ...body]);
}

describe('the pictures of the enemies', () => {
    it('SUNSHINE-28: each page but one has a model to draw it from, and no model is of nobody', () => {
        expect(Object.keys(CREATURE_MODELS).sort()).toEqual(PAGES.map(p => p.name).filter(n => !NO_PICTURE.includes(n)).sort());
    });

    it('SUNSHINE-28: one dressed in another file’s materials keeps its shape', () => {
        const made = dressed(fakeJ3d(['INF1', 1], ['MAT3', 2], ['TEX1', 3]), fakeJ3d(['MAT3', 8], ['TEX1', 9]));
        expect(made).toEqual(fakeJ3d(['INF1', 1], ['MAT3', 8], ['TEX1', 9]));
        expect(() => dressed(fakeJ3d(['INF1', 1]), fakeJ3d(['MAT3', 8]))).toThrow(/1 of 2 blocks/);
    });

    it('SUNSHINE-28: the program’s own colours go on the named material alone, and clean is clean', () => {
        const mat: Parameters<typeof painted>[0] = { name: 'nose', tev: { stages: [], registers: [[1, 1, 1, 1], [2, 2, 2, 2]], konst: [[3, 3, 3, 3], [4, 4, 4, 4]] } };
        const paint: CreatureModel['paint'] = [{ material: 'nose', register: 1, colour: [9, 9, 9, 9] }];
        expect(painted(mat, { dirt: 0, paint })).toEqual({ stages: [], registers: [[1, 1, 1, 1], [9, 9, 9, 9]], konst: [[3, 3, 3, 0], [4, 4, 4, 4]] });
        expect(painted({ ...mat, name: 'foot' }, { paint })).toEqual(mat.tev);
    });
});

describe.skipIf(!DISC)('the player’s own disc', () => {
    const disc = () => openGcDisc(discFile(DISC ?? ''));

    it('SUNSHINE-28: has each where its page says, from the episode it says', { timeout: TIMEOUT_MS }, () => {
        const image = disc();
        const course = new Map<number, string>(Object.entries(AREA).map(([id, area]) => [area, id]));
        const first = new Map<string, Record<string, number>>();
        const all = new Set<string>();
        stageScenes(image.read('data/stageArc.bin')).forEach((scenes, stage) => scenes.forEach((scene, n) => {
            const place = findPlace(stage, n);
            if (!scene || !place) return;
            const types = new Set(sceneNodes(getArchiveFile(readArchive(image.read(`data/scene/${scene}.szs`)), 'map/scene.bin')).map(x => x.type));
            for (const t of types) all.add(t);
            const [episode] = episodesOf(place, n) ?? [];
            const id = course.get(place.area) ?? '';
            if (episode === undefined) return;
            for (const [name, known] of Object.entries(SCENE_NAMES)) {
                if (!known.some(t => types.has(t))) continue;
                const seen = first.get(name) ?? {};
                first.set(name, { ...seen, [id]: Math.min(seen[id] ?? Infinity, episode + 1) });
            }
        }));
        /* each chase is its course's seventh, which the page says in words */
        const told = PAGES.filter(p => p.name !== 'Shadow Mario');
        expect(Object.fromEntries(told.map(p => [p.name, p.lives]))).toEqual(Object.fromEntries(told.map(({ name }) => [name, { ...first.get(name), ...IN_AN_ARENA[name] }])));
        /* every name above is one the disc has */
        expect([...Object.values(SCENE_NAMES).flat(), ...Object.keys(NOT_TOLD)].filter(t => !all.has(t))).toEqual([]);
        /* a creature's list is its name and "Manager": each list leads to one told, or to one that isn't for a reason */
        const roots = [...Object.values(SCENE_NAMES).flat(), ...Object.keys(NOT_TOLD)].map(t => t.replace(/Manager$/, ''));
        const unknown = [...all].filter(t => /(Kuri|Pakkun|Geso|Gesso|Telesa|Koopa|noko|Noko|Puku|hana|Hana|Wanwan|wan|Sambo|Killer|Hei|Kukku|kun|Trap|Eel|Manta|Keeper|Cannon|King)$/.test(t) && !roots.includes(t));
        expect(unknown).toEqual([]);
    });

    it('SUNSHINE-40: whoever stands in a scene has met each creature it has', { timeout: TIMEOUT_MS }, () => {
        const image = disc();
        const arena = new Map(Object.values(IN_AN_ARENA).flatMap(at => Object.entries(at)));
        const idOf = new Map<number, string>(Object.entries(AREA).map(([id, area]) => [area, id]));
        let looked = 0;
        const unmet = stageScenes(image.read('data/stageArc.bin')).flatMap((scenes, stage) => scenes.flatMap((scene, n) => {
            const place = findPlace(stage, n);
            if (!scene || !place) return [];
            const types = new Set(sceneNodes(getArchiveFile(readArchive(image.read(`data/scene/${scene}.szs`)), 'map/scene.bin')).map(x => x.type));
            const course = COURSES.find(c => c.area === place.area);
            /* what the episode asks for, and nothing more: not even the mark of having been here */
            const first = (episodesOf(place, n)?.[0] ?? (place.id.endsWith('-arena') ? (arena.get(idOf.get(place.area) ?? '') ?? 1) - 1 : 0));
            const won = course ? [SQUARE_CLEANED, ...Array.from({ length: first }, (_, i) => shineOf(course.course, i + 1))] : [];
            const state = stateWith(won, [stage, n]);
            return PAGES.filter(p => SCENE_NAMES[p.name]?.some(t => types.has(t))).flatMap(p => {
                looked++;
                return evaluate(metWhen(p), state) === 'met' ? [] : [`${place.id} ${n}: ${p.name}`];
            });
        }));
        expect(looked).toBeGreaterThan(PAGES.length);
        expect(unmet).toEqual([]);
    });

    it('SUNSHINE-14: has Yoshi’s model, which makes his picture', () => {
        const made = yoshiPicture(disc());
        if (made.kind !== 'image') throw new Error('no picture');
        expect(made).toMatchObject({ id: YOSHI_ITEM, purpose: 'icon' });
        const pixels = Array.from({ length: made.width * made.height }, (_, i) => made.pixels.subarray(i * 4, i * 4 + 4)).filter(p => (p[3] ?? 0) > 200);
        const green = pixels.filter(([r = 0, g = 0, b = 0]) => g > r * 1.3 && g > b * 1.3);
        expect(green.length / pixels.length).toBeGreaterThan(0.3);
    });

    it('SUNSHINE-28, SUNSHINE-42: gives every picture, each with something on it, and the dark ones a rim on the Map alone', { timeout: TIMEOUT_MS }, () => {
        const made = buildCreaturePictures(disc());
        expect(made.map(o => o.id).sort()).toEqual([...PAGES.map(p => p.name).filter(n => !NO_PICTURE.includes(n)), ...DARK.map(n => `card ${n}`)].map(actorLabelToSlug).sort());
        for (const o of made) {
            if (o.kind !== 'image') throw new Error(`${o.id} is no picture`);
            const drawn = o.pixels.filter((v, i) => i % 4 === 3 && v > 200).length;
            expect(drawn / (o.width * o.height), o.id).toBeGreaterThan(0.1);
            const colours = new Set(Array.from({ length: o.width * o.height }, (_, i) => `${o.pixels[i * 4]},${o.pixels[i * 4 + 1]},${o.pixels[i * 4 + 2]}`));
            expect(colours.size, o.id).toBeGreaterThan(20);
        }
        /* as the game draws them, those with a rim on the Map are the dark ones */
        const drawn = made.flatMap(o => (o.kind === 'image' && !DARK.map(actorLabelToSlug).includes(o.id) ? [o] : []));
        expect(drawn.filter(isDark).map(o => o.id).sort()).toEqual(DARK.map(n => cardPicture(n, DARK)).sort());
    });
});
