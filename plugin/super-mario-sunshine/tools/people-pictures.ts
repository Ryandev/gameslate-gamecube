/*! Derived from doldecomp/sms (CC0-1.0): which model each person is made of (the NPC managers' createModelData, TMario::initModel, TEnemyMario's), which joint holds each part (TNpcModelData, TMarioCap), and the colours the program gives (TColorChangeInfo) */
import { actorLabelToSlug, guard, guardNotNull, type AssetOutput } from '@mabelguide/sdk';
import { decodeBti, type RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { readJ3d, type J3dModel, type ModelVertex } from '../../gamecube/j3d.js';
import type { ShownMap } from '../../gamecube/j3d-material.js';
import { getArchiveFile, readArchive, type RarcFiles } from '../../gamecube/rarc.js';
import { renderStill, type StillView } from '../../wind-waker/tools/still.js';
import type { ActorModel } from '../../wind-waker/tools/token.js';
import { personIcon } from '../icons.js';
import { drawnModel, dressed } from './creature-pictures.js';
import type { CreatureModel } from './creature-models.js';

/* The people's pictures, drawn from the game's own models on the player's disc: each from the head to the chest. */

interface Part {
    readonly model: string;
    readonly joint: string;
    /** pictures it takes from the body, by their number */
    readonly borrows?: readonly number[];
}
export interface PersonModel extends Omit<CreatureModel, 'scene' | 'view'> {
    readonly file: string;
    readonly parts?: readonly Part[];
    /** pictures of the stage's the program puts in the place of some of the body's, by their number */
    readonly skins?: Readonly<Record<number, string>>;
    /** how the game holds it, where its model lies down: three rows of four */
    readonly held?: readonly number[];
    readonly view: Partial<StillView>;
}

const scene = (name: string): string => `data/scene/${name}.szs`;
const NO_MAP = 0xff;
/* his spine's own length is the model's x: on a back that stands, x is up */
const ON_A_BACK = [0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0] as const;
const PLAZA = scene('dolpic0');
const face = (bottom: number, left = 0.3, right = 0.7): Partial<StillView> => ({ cut: { bottom, left, right } });

export const PEOPLE_MODELS: Readonly<Record<string, PersonModel>> = {
    mario: { file: 'data/mario.szs', model: 'bmd/ma_mdl1', parts: [{ model: 'bmd/ma_cap1', joint: 'jnt_head', borrows: [0] }], dirt: 0, view: face(0.5) },
    fludd: { file: 'data/mario.szs', model: 'watergun2/body/wg_mdl1', parts: [{ model: 'watergun2/normal_wg/normal_wg', joint: 'nozzle_center' }], held: ON_A_BACK, view: { turn: 40, above: 10 } },
    peach: { file: PLAZA, model: 'peach/peach_model', parts: [{ model: 'peach/peach_hair_ponytail', joint: 'kubi' }], view: face(0.35, 0.2, 0.8) },
    toadsworth: { file: PLAZA, model: 'kinojii/kinoji_body', view: face(0.68, 0.02, 0.98) },
    raccoons: { file: scene('dolpic5'), model: 'raccoondog/tanuki', view: face(0.55, 0.15, 0.85) },
    piantas: { file: scene('delfino1'), model: 'montem/mom_model', skins: { 11: 'montemcommon/i_mom_mino_rgba.bti' }, dirt: 0, paint: [{ material: '_hand_mat', register: 0, colour: [100, 255, 300, 255] }], view: {} },
    nokis: { file: scene('mamma4'), model: 'marem/marem', dirt: 0, paint: [{ material: '_body', register: 0, colour: [370, 290, 170, 255] }, { material: '_mat1', register: 1, colour: [-60, 450, 250, 255] }, { material: '_mat1', register: 2, colour: [320, 70, 100, 255] }], parts: [{ model: 'marem/maremmakigai_a', joint: 'koshi' }], view: {} },
    racer: { file: scene('mamma4'), model: 'map/map/pad/monteman_model', view: {} },
    shadow: { file: scene('bianco6'), model: 'kagemario/default', view: face(0.5, 0.2, 0.8) },
    son: { file: scene('coronaBoss'), model: 'koopajr/koopajr_model', view: face(0.7, 0.1, 0.9) },
    bowser: { file: scene('coronaBoss'), model: 'koopa/koopa_model', view: face(0.7, 0.1, 0.9) },
};

/* those with a mark on the Map, by its name: the page's picture serves there too */
const MARKED: Readonly<Record<string, string>> = { peach: 'Peach', toadsworth: 'Toadsworth', raccoons: 'Raccoon', racer: 'Il Piantissimo' };

const onJoint = (m: readonly number[], c: ModelVertex): ModelVertex => {
    const row = (i: number): number => (m[i] ?? 0) * c.x + (m[i + 1] ?? 0) * c.y + (m[i + 2] ?? 0) * c.z + (m[i + 3] ?? 0);
    return { ...c, x: row(0), y: row(4), z: row(8) };
};

/** A model that can be dirty looks its slime up first: its own picture is in the lowest map but that one. */
const underSlime: ShownMap = ({ stages }) => {
    const maps = stages.map(s => s.texMap);
    return maps.filter(m => m !== maps[0]).reduce((low, m) => Math.min(low, m), NO_MAP);
};

/** The body and each part where its joint holds it, as one model. */
export function personModel(files: RarcFiles, { model, skins = {}, parts = [], held, ...look }: PersonModel): ActorModel {
    const open = (name: string, dress?: string) => {
        const file = getArchiveFile(files, `${name}.bmd`);
        return readJ3d(dress === undefined ? file : dressed(file, getArchiveFile(files, dress)), look.dirt === undefined ? undefined : underSlime);
    };
    const bare = open(model, look.wears);
    const skinOf = (i: number): string | undefined => skins[i];
    const first: J3dModel = { ...bare, texture(i) {
        const file = skinOf(i);
        return file === undefined ? bare.texture(i) : { ...bare.texture(i), image: decodeBti(getArchiveFile(files, file)) };
    } };
    const all = [{ place: undefined, drawn: drawnModel(first, look) }, ...parts.map(p => {
        const place = first.jointPlaces[first.joints.indexOf(p.joint)];
        guardNotNull(place, () => `${model} has no joint ${p.joint}`);
        const part = open(p.model);
        const worn = { ...part, texture: (i: number) => (p.borrows?.includes(i) ? first.texture(i) : part.texture(i)) };
        return { place, drawn: drawnModel(worn, { dirt: look.dirt, paint: look.paint }) };
    })];
    const stood = (place: readonly number[] | undefined, v: ModelVertex): ModelVertex => {
        const inBody = place ? onJoint(place, v) : v;
        return held ? onJoint(held, inBody) : inBody;
    };
    return {
        triangles: all.flatMap(({ place, drawn }, i) => drawn.triangles.map(t => ({
            ...t,
            v: [stood(place, t.v[0]), stood(place, t.v[1]), stood(place, t.v[2])] as const,
            texture: t.texture === undefined ? undefined : `${i} ${t.texture}`,
        }))),
        texture(key) {
            const [i = '', own = ''] = key.split(' ');
            const part = all[Number(i)];
            guard(part !== undefined, () => `no part ${i}`);
            return part.drawn.texture(own);
        },
    };
}

export function drawPerson(files: RarcFiles, person: PersonModel): RgbaImage {
    const still = renderStill(personModel(files, person), { turn: -24, above: 6, ...person.view });
    guardNotNull(still, () => `${person.model} draws nothing`);
    return still;
}

/** Each person's picture, for the page and, where they have a mark, for the Map. */
export function buildPeoplePictures(disc: GcDisc): AssetOutput[] {
    /* a file at a time: together they don't fit */
    return [...new Set(Object.values(PEOPLE_MODELS).map(m => m.file))].flatMap(file => {
        const files = readArchive(disc.read(file));
        return Object.entries(PEOPLE_MODELS).filter(([, m]) => m.file === file).flatMap(([id, person]) => {
            const image = drawPerson(files, person);
            const picture = (as: string, purpose: 'icon' | 'actor'): AssetOutput => ({ kind: 'image', id: as, ...image, purpose, encoding: { format: 'webp', lossless: true } });
            const mark = MARKED[id];
            return [picture(personIcon(id), 'icon'), ...(mark === undefined ? [] : [picture(actorLabelToSlug(mark), 'actor')])];
        });
    });
}
