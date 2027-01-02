/*! Derived from projectPiki/pikmin2 (CC0-1.0): which layouts make the screen above ground and in what order (ObjGround::doCreate), where the sun stands (CallBack_SunMeter::update), how a number's digits lie (CallBack_CounterRV::setValue, PikminCounter::setCallBack), and the two captains' faces and health (CallBack_LifeGauge::setType, moveIcon, draw; LifeGauge::draw) */
import { guardNotNull } from '@mabelguide/sdk';
import { readScreen, type Pane } from '../../gamecube/blo.js';
import { decodeBti, type RgbaImage } from '../../gamecube/bti.js';
import { drawPanes, over, pixelsIn, type After, type TextureOf } from '../../gamecube/pane-draw.js';
import { getArchiveFile, type RarcFiles } from '../../gamecube/rarc.js';
import type { Rgba } from '../../gamecube/tev.js';

/*
 * The game's own screen above ground for Ref, put together from the disc's layouts and pictures as the game does
 * it: the sun, the day, the two captains, the Pikmin next in line and the three numbers. What they say is made
 * up. What the story gives later, the sprays and the treasure gauge, is left out.
 */

export const SCREEN_SIZE = { width: 640, height: 480 } as const;
/** The archive of the layouts and their pictures. */
export const SCREEN_ARCHIVE = 'new_screen/eng/res_ground.szs';
/* what lies behind it in the game is the ground: a calm green stands in for it */
const BEHIND = [74, 92, 62] as const;
const SHOWS = { dayGone: 0.4, day: 2, withYou: 20, outside: 25, all: 60, health: 0.8, othersHealth: 1 } as const;

type Change = (pane: Pane) => Pane | readonly Pane[];
/* the same panes with those named changed, or put in place by several */
const changed = (panes: readonly Pane[], changes: Readonly<Record<string, Change>>): Pane[] =>
    panes.flatMap(pane => changes[pane.name]?.(pane) ?? { ...pane, children: changed(pane.children, changes) });
const hide: Change = () => [];
const drawnWith = (pane: Pane, texture: string): Pane => (pane.picture ? { ...pane, picture: { ...pane.picture, textures: [texture] } } : pane);
const movedTo = (pane: Pane, x: number, y: number): Pane => ({ ...pane, at: [x, y] });

function find(panes: readonly Pane[], name: string): Pane | undefined {
    for (const pane of panes) {
        const found = pane.name === name ? pane : find(pane.children, name);
        if (found) return found;
    }
    return undefined;
}
function paneOf(panes: readonly Pane[], name: string): Pane {
    const pane = find(panes, name);
    guardNotNull(pane, () => `the screen's layout has no ${name}`);
    return pane;
}

const NEXT = 'rp_l64.bti';
const digit = (of: number | string): string => `${of}_32.bti`;
/* a number from its last digit on, each as far from the one before as the layout's last two are */
const number = (panes: readonly Pane[], value: number, lastPane: string, beforePane: string): Change => last => {
    const step = paneOf(panes, lastPane).at[0] - paneOf(panes, beforePane).at[0];
    return [...String(value)].reverse().map((d, i) => movedTo(drawnWith(last, digit(d)), last.at[0] - i * step, last.at[1]));
};

function sunMeter(panes: readonly Pane[]): Pane[] {
    const [start, end] = [paneOf(panes, 'stat').at[0], paneOf(panes, 'goal').at[0]];
    return changed(panes, { suni: sun => movedTo(sun, start + (end - start) * SHOWS.dayGone, sun.at[1]) });
}

function counters(panes: readonly Pane[]): Pane[] {
    const day: Change = pane => drawnWith(pane, digit(SHOWS.day));
    return changed(panes, {
        /* a red one: the other colours are met later */
        piki: pane => drawnWith(pane, NEXT),
        dcsl: hide, dcsr: hide, dcsc: day, dc_l: hide, dc_r: hide, dc_c: day,
        c_ml: hide, c_mc: hide, c_mr: number(panes, SHOWS.withYou, 'c_mr', 'c_mc'),
        c_ll: hide, c_lc: hide, c_lr: number(panes, SHOWS.outside, 'c_lr', 'c_lc'),
        c_sl: hide, c_sc: hide, c_sr: hide, c_s1: number(panes, SHOWS.all, 'c_s1', 'c_sr'),
    });
}

/* the one who waits stands higher and smaller, and has his own face and colours on the first one's panes */
const BEHIND_THE_OTHER = { up: 60, scale: 0.7 } as const;
function captain(panes: readonly Pane[], isInFront: boolean): Pane[] {
    const [face, gauge] = [paneOf(panes, 'na_i'), paneOf(panes, 'li_i')];
    const { up, scale } = isInFront ? { up: 0, scale: 1 } : BEHIND_THE_OTHER;
    const other = paneOf(panes, 'navi2').picture;
    const otherFace = paneOf(panes, 'navi2_i').picture;
    const own: Record<string, Change> = { navi2: hide, navi3: hide, pin1: hide, pin2: hide };
    if (!isInFront && other && otherFace) {
        own.navi = pane => ({
            ...pane,
            ...(pane.picture ? { picture: { ...pane.picture, colours: other.colours, setup: { ...pane.picture.setup, registers: other.setup.registers } } } : {}),
            children: pane.children.map(f => drawnWith(f, otherFace.textures[0] ?? '')),
        });
    }
    const stands: Change = pane => ({ ...pane, scale: [scale, scale], at: [face.at[0] + (pane.at[0] - face.at[0]) * scale, pane.at[1] - up], children: changed(pane.children, own) });
    return changed(panes, { [face.name]: stands, [gauge.name]: stands });
}

const GREEN: Rgba = [0, 255, 0, 255];
const HEALTH_RADIUS = 17;
/* what he has left: a slice of a circle from the top, against the clock */
const health = (onto: RgbaImage, share: number): After => (pane, place) => {
    if (pane.name !== 'life') return;
    pixelsIn(onto, pane, place, (px, py, across, down) => {
        const [x, y] = [(across - 0.5) * pane.width, (down - 0.5) * pane.height];
        const turned = (Math.atan2(-x, -y) / (2 * Math.PI) + 1) % 1;
        if (Math.hypot(x, y) <= HEALTH_RADIUS && turned < share) over(onto, px, py, GREEN);
    });
};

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
    const layout = (name: string): Pane[] => readScreen(getArchiveFile(files, `scrn/${name}.blo`));
    const captains = layout('orima');
    drawPanes(screen, sunMeter(layout('sun_meter')), textureOf);
    drawPanes(screen, captain(captains, true), textureOf, { after: health(screen, SHOWS.health) });
    drawPanes(screen, captain(captains, false), textureOf, { after: health(screen, SHOWS.othersHealth) });
    drawPanes(screen, counters(layout('gr_pikmin')), textureOf);
    return screen;
}
