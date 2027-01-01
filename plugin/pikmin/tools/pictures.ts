/*! Derived from projectPiki/pikmin (CC0-1.0): which model each creature is drawn from (TekiTypes' names, the bosses' shape objects), and that the second light of a surface is its shine (DGXGraphics::setMaterial) */
import { guardNotNull, type AssetOutput } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import { renderStill, type StillCut, type StillView } from '../../wind-waker/tools/still.js';
import type { ActorModel } from '../../wind-waker/tools/token.js';
import { PICTURED, pictureId } from '../guide/creature-notes.js';
import type { ModMaterial, ModStage, ModTev } from './mod-material.js';
import { readMod, type ModModel } from './mod.js';
import { modScenery } from './scenery.js';

/*
 * A picture of each creature, for Ref and its card: its own model from the player's disc, as it
 * stands at rest. Nothing here is committed.
 */

/** Where a creature's model lies, under dataDir, and how it is seen where the usual way doesn't show it. */
interface Look {
    readonly model: string;
    readonly turn?: number;
    readonly cut?: StillCut;
}
const creature = (name: string, more: Omit<Look, 'model'> = {}): Look => ({ model: `tekis/${name}/${name}`, ...more });
const boss = (name: string, more: Omit<Look, 'model'> = {}): Look => ({ model: `bosses/${name}/${name}`, ...more });
export const LOOKS: Readonly<Record<string, Look>> = {
    'Pearly Clamclamp': creature('shell'),
    'Iridescent Flint Beetle': boss('kogane'),
    Mamuta: creature('miurin'),
    'Dwarf Bulborb': creature('chappy'),
    'Spotty Bulborb': creature('swallow'),
    'Female Sheargrub': creature('kabekuiA'),
    'Male Sheargrub': creature('kabekuiB'),
    'Armored Cannon Beetle': creature('beatle'),
    /* a pole as it stands in the file: its head, from the side */
    'Burrowing Snagret': boss('snake', { turn: -90, cut: { bottom: 0.5 } }),
    Wogpole: creature('otama'),
    Honeywisp: creature('qurione'),
    'Fiery Blowhog': creature('tank'),
    'Yellow Wollywog': creature('frog'),
    Wollywog: creature('frow'),
    Breadbug: creature('collec'),
    Shearwig: creature('kabekuiC'),
    Puffstool: creature('kinoko'),
    'Beady Long Legs': boss('kumo'),
    'Spotty Bulbear': creature('swallob'),
    'Dwarf Bulbear': creature('chappb'),
    'Water Dumple': creature('namazu'),
    'Swooping Snitchbug': creature('napkid'),
    'Puffy Blowhog': creature('mar'),
    /* its model has a ball of smoke far below it */
    'Smoky Progg': creature('dororo', { cut: { bottom: 0.52 } }),
    'Candypop Bud': boss('pom'),
    'Emperor Bulblax': boss('king'),
};
const SEEN_FROM: StillView = { turn: -30, above: 18 };

/* of the chip's two lights, the plain one; the second is the shine on a wet skin */
const PLAIN_LIGHT = 4;
/* GXTevColorArg: what a stage takes of its light, and nothing */
const FROM_LIGHT = 10;
const NOTHING = 15;

const withoutShine = (stage: ModStage): ModStage => {
    const [a, b, c, d] = stage.colorIn.map(i => (i === FROM_LIGHT ? NOTHING : i));
    return stage.channel === PLAIN_LIGHT ? stage : { ...stage, colorIn: [a ?? NOTHING, b ?? NOTHING, c ?? NOTHING, d ?? NOTHING] };
};
const dulled = (tev: ModTev): ModTev => ({ ...tev, stages: tev.stages.map(withoutShine) });
const dull = (mat: ModMaterial): ModMaterial => ({ ...mat, tev: mat.tev && dulled(mat.tev) });

/** A creature as it stands at rest, its textures mixed as the game mixes them, without the shine a light would put on it. */
export function creatureModel(name: string, model: ModModel): ActorModel {
    const { triangles, textures } = modScenery(name, { ...model, materials: model.materials.map(dull) }, undefined, true);
    return {
        triangles,
        texture(key) {
            const made = textures.get(key);
            guardNotNull(made, () => `${name} has no texture ${key}`);
            return made();
        },
    };
}

export function buildPictures(disc: GcDisc): AssetOutput[] {
    return PICTURED.map(name => {
        const look = LOOKS[name];
        guardNotNull(look, () => `no model for ${name}`);
        const { model, ...view } = look;
        const picture = renderStill(creatureModel(name, readMod(disc.read(`dataDir/${model}.mod`))), { ...SEEN_FROM, ...view });
        guardNotNull(picture, () => `nothing to see of ${name}`);
        return { kind: 'image', id: pictureId(name), purpose: 'actor', encoding: { format: 'webp', lossless: true }, ...picture };
    });
}
