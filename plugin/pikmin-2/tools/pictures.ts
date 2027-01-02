/*! Derived from projectPiki/pikmin2 (CC0-1.0): which archives hold the small pictures of the game's own logs, a folder for each by its name (IllustratedBook::EnemyTexMgr, ResultTexMgr::Mgr), and what the fixed larva and groink are drawn from (FixKabutoMgr, MiniHoudaiMgr) */
import { actorLabelToSlug, type AssetOutput } from '@mabelguide/sdk';
import { decodeBti, type RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { getArchiveFile, readArchive, type RarcFiles } from '../../gamecube/rarc.js';
import { CREATURE_LABELS } from '../guide/creature-notes.js';
import { faceIcon, onionIcon, pikminIcon, SHIP_ICON, WRITES_ICON } from '../icons.js';
import { KIND_NAMES } from '../kind-names.js';
import { KIT } from '../kit.js';
import { GROUND_TREASURES } from '../treasures.js';
import { ITEM_LIST, textOf, TREASURE_LIST } from './lists.js';
import { readNames } from './places.js';
import { SCREEN_ARCHIVE } from './screen.js';

/*
 * The game's small pictures of its creatures, treasures, captains and Pikmin, from the player's own disc. Nothing here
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
export const output = (id: string, purpose: 'actor' | 'icon', { width, height, pixels }: RgbaImage): AssetOutput => ({ kind: 'image', id, width, height, pixels, purpose, encoding: { format: 'webp', lossless: true } });

/* each by the archive that has it and its name there; the faces and the bubbles are on the screen's own */
const MENU = 'new_screen/eng/res_s_menu_map.szs';
const LETTER = 'user/Koono/mail_icon.szs';
const SMALL: Readonly<Record<string, Readonly<Record<string, string>>>> = {
    [SCREEN_ARCHIVE]: {
        [faceIcon('olimar')]: 'timg/orima_pk2.bti',
        [faceIcon('louie')]: 'timg/loozy_pk2.bti',
        [faceIcon('president')]: 'timg/president.bti',
        [pikminIcon('red')]: 'timg/rp_l64.bti',
        [pikminIcon('yellow')]: 'timg/yp_l64.bti',
        [pikminIcon('blue')]: 'timg/bp_l64.bti',
        [pikminIcon('purple')]: 'timg/blp_l64.bti',
        [pikminIcon('white')]: 'timg/wp_l64.bti',
    },
    [MENU]: {
        [SHIP_ICON]: 'timg/s3_rocket_kitagawa.bti',
        [onionIcon('red')]: 'timg/s3_r_onion.bti',
        [onionIcon('yellow')]: 'timg/s3_i_onion.bti',
        [onionIcon('blue')]: 'timg/s3_b_onion.bti',
    },
    [LETTER]: { [WRITES_ICON]: 'syatyou_normal/syatyou_normal000.bti' },
};
/* the captain nobody plays has his face on the Map as well */
const ON_THE_MAP: Readonly<Record<string, string>> = { [faceIcon('olimar')]: 'Olimar', [faceIcon('louie')]: 'Louie', [faceIcon('president')]: 'The president' };
const SMALL_TIMES = 4;

function smallPictures(disc: GcDisc): AssetOutput[] {
    return Object.entries(SMALL).flatMap(([archive, pictures]) => {
        const files = readArchive(disc.read(archive));
        return Object.entries(pictures).flatMap(([id, file]) => {
            const small = decodeBti(getArchiveFile(files, file));
            const image = enlarge(small, Math.max(small.width, small.height) * SMALL_TIMES);
            const label = ON_THE_MAP[id];
            return [output(id, 'icon', image), ...(label === undefined ? [] : [output(actorLabelToSlug(label), 'actor', image)])];
        });
    });
}

export function buildPictures(disc: GcDisc): AssetOutput[] {
    const creatures = readArchive(disc.read(CREATURES));
    const treasures = readArchive(disc.read(TREASURES));
    const names = { kit: readNames(textOf(disc.read(ITEM_LIST))), treasure: readNames(textOf(disc.read(TREASURE_LIST))) };
    /* two kinds of one name share a picture */
    const kinds = new Map([...CREATURE_LABELS].map(([kind, label]) => [actorLabelToSlug(label), DRAWN_AS[kind] ?? kind]));
    return [
        ...[...kinds].map(([id, kind]) => output(id, 'actor', enlarge(pictureIn(creatures, KIND_NAMES[kind] ?? ''), CREATURE_PX))),
        ...KIT.map(p => output(p.id, 'icon', enlarge(pictureIn(treasures, names.kit[p.index] ?? ''), KIT_PX))),
        /* one that is a piece of the kit has the kit's */
        ...GROUND_TREASURES.filter(t => t.list === 'treasure').map(t => output(t.id, 'icon', enlarge(pictureIn(treasures, names.treasure[t.index] ?? ''), KIT_PX))),
        ...smallPictures(disc),
    ];
}
