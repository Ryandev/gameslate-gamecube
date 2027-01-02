/*! Derived from doldecomp/sms (CC0-1.0): the layout the game's own screen is drawn from and which of its panes show (TGCConsole2::load, loadAfter, processDrawFilter; setTwoDigits; the order of the tank's water) */
import type { Pane } from '../../gamecube/blo.js';
import { readFirstScreen } from '../../gamecube/blo1.js';
import { decodeBti, type RgbaImage } from '../../gamecube/bti.js';
import { drawPanes, type TextureOf } from '../../gamecube/pane-draw.js';
import { getArchiveFile, type RarcFiles } from '../../gamecube/rarc.js';

/*
 * The game's own screen for Ref, put together from the disc's layout and pictures as the game does it, with the
 * parts that come under START. What its numbers say is made up. What the story gives later is left out.
 */

export const SCREEN_SIZE = { width: 600, height: 480 } as const;
/** The archive of the layout and its pictures. */
export const SCREEN_ARCHIVE = 'data/game_6.szs';
/* what lies behind it in the game is the island: a calm sea stands in for it */
const BEHIND = [40, 84, 120] as const;
const SHOWS: Readonly<Record<string, string>> = { c: '38', s: '03', d: '05', m: '04' };
/* the panes shown, each with all that lies on it but for those left out */
const PARTS = new Set(['c_0', 'd_0', 's_0', 'l_0', 'w_0', 'm_0']);
/* the Hover Nozzle in use; the eighth ray gone; two digits a number */
const LEFT_OUT = /^(nz0[134]|lm81|._n3|w_m[23]|j_.*)$/;
const SHOWN = /^(w_t[123]|nz02|xb02)$/;

function shown(panes: readonly Pane[]): Pane[] {
    return panes.flatMap(pane => {
        if (LEFT_OUT.test(pane.name)) return [];
        const digit = /^(.)_n([12])$/.exec(pane.name);
        const value = digit ? SHOWS[digit[1] ?? '']?.[Number(digit[2]) - 1] : undefined;
        const picture = pane.picture && value !== undefined ? { ...pane.picture, textures: [`coin_number_${value}.bti`] } : pane.picture;
        return [{ ...pane, isVisible: pane.isVisible || SHOWN.test(pane.name), ...(picture ? { picture } : {}), children: shown(pane.children) }];
    });
}

export function drawScreen(files: RarcFiles): RgbaImage {
    const { width, height } = SCREEN_SIZE;
    const pixels = new Uint8Array(width * height * 4);
    for (let i = 0; i < pixels.length; i += 4) pixels.set([...BEHIND, 255], i);
    const screen = { width, height, pixels };
    const pictures = new Map<string, RgbaImage>();
    const textureOf: TextureOf = name => {
        const made = pictures.get(name) ?? decodeBti(getArchiveFile(files, `timg/${name.toLowerCase()}`));
        pictures.set(name, made);
        return made;
    };
    const root = readFirstScreen(getArchiveFile(files, 'scrn/standard_1.blo')).flatMap(p => (p.name === 'ROOT' ? [{ ...p, children: shown(p.children.filter(c => PARTS.has(c.name))) }] : []));
    drawPanes(screen, root, textureOf);
    return screen;
}
