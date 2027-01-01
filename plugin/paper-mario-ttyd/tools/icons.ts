/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the icon list's layout (include/driver/icondrv.h) and the partners' numbers in it (include/icon_ids.h) */
import { Bytes, guard, type AssetOutput } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { readTpl } from '../../resident-evil-4/tools/tpl.js';
import { fitIcon } from '../../wind-waker/tools/icons.js';
import { BADGES, BOOTS, CRYSTAL_STARS, HAMMERS, ITEMS, KEY_ITEMS, PARTNERS, TRICKS } from '../items.js';
import { BOXES, COLLECTED } from '../guide/map-pictures.js';
import { LOGO, MARIO_FACE, SCREEN } from '../guide/screen.js';
import { drawCharacter } from './foe-pictures.js';
import type { ItemText } from './names.js';
import { readPaperModel } from './paper-model.js';
import { drawScreen, trimmed } from './screen.js';

/* The menus' pictures of what Mario has, from the player's own disc. Nothing here is committed. */

const LIST = 'icon.bin';
const PICTURES = 'icon.tpl';
/* the title screen's pictures, and the English logo among them */
const TITLE = 'mariost.tpl';
const LOGO_AT = 21;
/* a record is its kind, size and count, then the number of its first picture */
const FIRST_PICTURE_AT = 8;
/* by a partner's own number, from the first; Yoshi has seven colours */
const PARTNER_ICONS = [0x15d, 0x15e, 0x15f, 0x160, 0x167, 0x168, 0x169];
/* the stars have no picture as things, but each stands for the move it gives, in the order they are found */
const STAR_ICONS = [0x19f, 0x1a0, 0x1a2, 0x1a4, 0x1a5, 0x1a1, 0x1a3];

/* a chest or a block as it stands before he touches it */
const BOX_POSE = 'S_1';

const pictureOf = (id: string, { width, height, pixels }: Pick<RgbaImage, 'width' | 'height' | 'pixels'>): AssetOutput => ({ kind: 'image', id, width, height, pixels, purpose: 'icon', encoding: { format: 'webp', lossless: true } });

export function buildIcons(disc: GcDisc, items: readonly ItemText[]): AssetOutput[] {
    const list = new Bytes(disc.read(LIST));
    const pictures = readTpl(disc.read(PICTURES));
    const icons = new Map<string, number | undefined>([...PARTNERS.map((p, i) => [p.id, PARTNER_ICONS[i]] as const), ...CRYSTAL_STARS.map((s, i) => [s.id, STAR_ICONS[i]] as const)]);
    for (const { id, no } of [...TRICKS, ...BOOTS, ...HAMMERS, ...KEY_ITEMS, ...ITEMS, ...BADGES]) if (!icons.has(id)) icons.set(id, items[no]?.icon);
    for (const { icon, picture } of [...COLLECTED, MARIO_FACE]) icons.set(icon, picture);
    const boxes = BOXES.map(({ icon, model }) => pictureOf(icon, drawCharacter(readPaperModel(disc, model, BOX_POSE))));
    const iconOf = (icon: number, id: string): RgbaImage => {
        const picture = pictures[list.readUInt16BE(list.readUInt16BE(2 + icon * 2) + FIRST_PICTURE_AT)];
        guard(picture !== undefined, () => `the disc has no picture for ${id}`);
        return picture();
    };
    const things = [...icons].map(([id, icon]) => {
        guard(icon !== undefined, () => `nothing says which picture is ${id}`);
        return pictureOf(id, fitIcon(iconOf(icon, id)));
    });
    const logo = readTpl(disc.read(TITLE))[LOGO_AT];
    guard(logo !== undefined, 'the disc has no logo');
    return [...things, ...boxes, pictureOf(SCREEN, drawScreen(icon => iconOf(icon, SCREEN))), pictureOf(LOGO, trimmed(logo()))];
}
