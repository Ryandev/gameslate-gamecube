/*! Derived from doldecomp/sms (CC0-1.0): which model each creature is made of (its manager's createModelData) and the colours the program gives some of them (namekuri.cpp, wireTrap.cpp, hamukuri.cpp, elecNokonoko.cpp) */
import type { Rgba } from '../../gamecube/tev.js';
import type { StillView } from '../../wind-waker/tools/still.js';

/* What each creature's picture is drawn from: a stage's file that has its model, and how it is looked at. */

export interface CreatureModel {
    /** a stage's file the model is in */
    readonly scene: string;
    readonly model: string;
    readonly view?: Partial<StillView>;
    /** how much light falls on it, 255 for all there is, and more to lift one that is nearly black; a middling one unless said */
    readonly light?: number;
    /** how dirty it is, by the alpha of its first constant: a model painted with slime has its own colours under that */
    readonly dirt?: number;
    /** colours the program sets, by a material's name and the register */
    readonly paint?: readonly { readonly material: string; readonly register: 0 | 1 | 2; readonly colour: Rgba }[];
    /** a second file whose materials it wears */
    readonly wears?: string;
    /** a picture of the stage's that the program puts in the place of some of the model's, by their numbers */
    readonly skin?: { readonly file: string; readonly textures: readonly number[] };
}

const at = (scene: string, model: string, more: Omit<CreatureModel, 'scene' | 'model'> = {}): CreatureModel => ({ scene, model, ...more });
/* clean of slime: the constant at nothing */
const CLEAN = { dirt: 0 } as const;
/* its dirt is counted the other way round */
const CLEAN_KING = { dirt: 255 } as const;
const LIT = { light: 255 } as const;
const FIRE_TOP: Rgba = [500, -40, -70, 255];
const FIRE_NOSE: Rgba = [500, 200, 120, 255];

/** By the name of its page. Phantamanta has none: its model is only bones, and the game draws it as a shade on the floor. */
export const CREATURE_MODELS: Readonly<Record<string, CreatureModel>> = {
    'Piranha made of slime': at('bianco0', 'gatekeeper/gene_pakkun_model1', { light: 200, skin: { file: 'map/pollution/h_ma_rak.bti', textures: [0, 3] } }),
    'Swoopin’ Stu': at('bianco0', 'namekuri2/name', { dirt: 80, paint: [{ material: '_mat_body', register: 0, colour: [100, 40, 0, 169] }] }),
    'Strollin’ Stu': at('bianco0', 'hamukuri/default', CLEAN),
    'Soarin’ Stu': at('pinnaBeach3', 'hanekuri/hanekuri'),
    'Swipin’ Stu': at('pinnaBeach3', 'hanekuri/dorohane'),
    'Smolderin’ Stu': at('bianco0', 'hamukuri/default', { ...CLEAN, paint: [{ material: '_mat_body_top1', register: 0, colour: FIRE_TOP }, { material: '_mat_Lfoot1', register: 0, colour: FIRE_TOP }, { material: '_mat_Rfoot1', register: 0, colour: FIRE_TOP }, { material: '_mat_nose1', register: 0, colour: FIRE_NOSE }] }),
    'Piranha Plant': at('bianco0', 'pakkun/pakun', CLEAN),
    Piranhabon: at('bianco0', 'gorogoro/bosspaku_head', CLEAN),
    Pokey: at('bianco2', 'sambo/sambod'),
    'Pokey head': at('bianco2', 'sambohead/sambohead'),
    'Seedy Pod': at('bianco2', 'sambohead/yumbo'),
    Poink: at('bianco3', 'popo/popoh'),
    'Wind Duppy': at('bianco5', 'kazekun/kazekun', LIT),
    Bees: at('bianco5', 'beehive/bee_body'),
    Blooper: at('ricco0', 'rikugesso/geso_model1'),
    Bloopad: at('ricco0', 'mamegesso/default'),
    Klamber: at('monte2', 'kumokun/kumo_model1'),
    Pondskater: at('bianco2', 'amenbo/amenbo_model1'),
    Plurp: at('bianco2', 'tori/tori'),
    'Wire Trap': at('bianco2', 'wiretrap/wire_trap', { light: 40, paint: [{ material: '*', register: 2, colour: [210, 20, 15, 255] }] }),
    'Cheep-Cheep': at('ricco2', 'pukupuku/default'),
    'Lava Cheep-Cheep': at('coro_ex6', 'moepuku/default'),
    'Bob-omb': at('mare0', 'bombhei/nejibomb_model1', { light: 200 }),
    'Bullet Bill': at('pinnaBeach1', 'killer/killer_model1'),
    'Snooza Koopa': at('pinnaBeach2', 'tamanoko/tamanoko_model1'),
    'Electro-Koopa': at('pinnaParco1', 'dennoko/dennoko_model1', { wears: 'dennoko/dennoko_model1.bmt' }),
    Cataquack: at('mamma0', 'poihana/default'),
    Plungelo: at('mamma1', 'tyuhana/default'),
    Boo: at('delfino1', 'telesa/telesa', { light: 200 }),
    'Sleepy Boo': at('delfino1', 'debutelesa/debutelesa', { light: 200 }),
    Glorpedo: at('mare0', 'igaiga/igaiga_model1', { light: 110, skin: { file: 'map/pollution/h_ma_rak.bti', textures: [0] } }),
    'Chain Chomplet': at('monte0', 'firewanwan/wanwan'),
    'Petey Piranha': at('bianco4', 'bosspakkun/bosspaku_model'),
    'Gooper Blooper': at('ricco0', 'bgeso/bgeso_body', CLEAN),
    Wiggler: at('mamma1', 'sleepbosshanachan/demohanatyan_model'),
    'Mecha Bowser': at('pinnaBoss1', 'tinkoopa/tinkoopa_body'),
    'Monty Mole': at('mare0', 'cannon/tyorobe_model1'),
    'Great Electro-Koopa': at('monte2', 'aminoko/aminoko_model1'),
    'King Boo': at('delfinoBoss', 'btelesa/btelesa', CLEAN_KING),
    'Eely-Mouth': at('mareBoss', 'bosseel/meoto_model', { light: 700, view: { turn: 180, above: 60 } }),
    'Chain Chomp': at('monte1', 'bwanwan/bwanwan_body'),
    'Shadow Mario': at('bianco6', 'kagemario/default'),
    Bowser: at('coronaBoss', 'koopa/koopa_model'),
    'Bowser Jr.': at('coronaBoss', 'koopajr/koopajr_model'),
};
