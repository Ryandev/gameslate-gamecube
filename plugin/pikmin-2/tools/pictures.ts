/*! Derived from projectPiki/pikmin2 (CC0-1.0): which archives hold the small pictures of the game's own logs, a folder for each by its name (IllustratedBook::EnemyTexMgr, ResultTexMgr::Mgr), and what the fixed larva and groink are drawn from (FixKabutoMgr, MiniHoudaiMgr) */
import { actorLabelToSlug, type AssetOutput } from '@mabelguide/sdk';
import { decodeBti, type RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { getArchiveFile, readArchive, type RarcFiles } from '../../gamecube/rarc.js';
import { CREATURE_LABELS } from '../guide/creature-notes.js';
import { KIND_NAMES } from '../kind-names.js';
import { KIT } from '../kit.js';
import { ITEM_LIST, textOf } from './lists.js';
import { readNames } from './places.js';

/*
 * The game's small pictures of its creatures and of the kit, from the player's own disc. Nothing here
 * is committed. Each is drawn at a whole multiple of its size, so its pixels stay as they are.
 */

const CREATURES = 'user/Yamashita/enemytex/arc.szs';
const TREASURES = 'user/Matoba/resulttex/us/arc.szs';
/* these stay in one spot, and have no picture of their own: the game makes them of the walking one's model and colours */
const DRAWN_AS: Readonly<Record<number, number>> = { 96: 75, 97: 78 };
/* the creatures' are 40 or 80 wide, the treasures' 32 */
export const CREATURE_PX = 160;
export const KIT_PX = 128;

/** A picture made as wide as asked, each of its pixels a square of the same size. */
export function enlarge({ width, height, pixels }: RgbaImage, wide: number): RgbaImage {
    const times = wide / Math.max(width, height);
    if (!Number.isInteger(times)) throw new Error(`a picture of ${width} by ${height} doesn't go into ${wide} a whole number of times`);
    const [w, h] = [width * times, height * times];
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const from = (Math.floor(y / times) * width + Math.floor(x / times)) * 4;
            out.set(pixels.subarray(from, from + 4), (y * w + x) * 4);
        }
    }
    return { width: w, height: h, pixels: out };
}

const pictureIn = (files: RarcFiles, folder: string): RgbaImage => decodeBti(getArchiveFile(files, `${folder.toLowerCase()}/texture.bti`));
const output = (id: string, purpose: 'actor' | 'icon', { width, height, pixels }: RgbaImage): AssetOutput => ({ kind: 'image', id, width, height, pixels, purpose, encoding: { format: 'webp', lossless: true } });

export function buildPictures(disc: GcDisc): AssetOutput[] {
    const creatures = readArchive(disc.read(CREATURES));
    const treasures = readArchive(disc.read(TREASURES));
    const names = readNames(textOf(disc.read(ITEM_LIST)));
    /* two kinds of one name share a picture */
    const kinds = new Map([...CREATURE_LABELS].map(([kind, label]) => [actorLabelToSlug(label), DRAWN_AS[kind] ?? kind]));
    return [
        ...[...kinds].map(([id, kind]) => output(id, 'actor', enlarge(pictureIn(creatures, KIND_NAMES[kind] ?? ''), CREATURE_PX))),
        ...KIT.map(p => output(p.id, 'icon', enlarge(pictureIn(treasures, names[p.index] ?? ''), KIT_PX))),
    ];
}
