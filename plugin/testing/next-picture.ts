import { layerNamesCell, layerViewBox, worldToMapPoint, type LocationMeta, type MapLayer } from '@mabelguide/sdk';

/*
 * How much of the picture on Missions' Next card is drawn map, as the core crops it (its
 * widgets/step-pictures.css and prompt/step-art.ts): enlarged about the step's pin, or the middle of the
 * whole floor where there is none. The floor's outline stands for its picture: the two cover the same ground.
 */

/** The card as a phone and an iPad draw it: its size in px, and how far across the pin stands. */
export const CARDS = { phone: { width: 354, height: 206, pinAt: 0.5 }, ipad: { width: 820, height: 300, pinAt: 0.72 } } as const;
type Card = (typeof CARDS)[keyof typeof CARDS];
const ZOOM = 3;
/* the card in squares: enough that one drawn square is a visible patch */
const COLUMNS = 24;
const ROWS = 14;

type Point = readonly [number, number];
interface Shape {
    readonly cell: string | undefined;
    readonly isFilled: boolean;
    readonly loops: readonly (readonly Point[])[];
}

/** An outline's shapes. The plugin draws them in absolute straight lines alone. */
export function shapesOf(svg: string): Shape[] {
    return [...svg.matchAll(/(<g[^>]*>)|<path([^>]*?) d="([^"]*)"/g)].reduce<{ group: string; shapes: Shape[] }>(
        (sofar, [, group, attributes = '', d = '']) => {
            if (group !== undefined) return { ...sofar, group };
            const loops = d.split('M').slice(1).map(loop => [...loop.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m): Point => [Number(m[1]), Number(m[2])]));
            /* a cell's areas are never painted themselves, and cut the picture all the same */
            const isFilled = /data-cell="/.test(attributes) || !/fill="none"/.test(attributes.includes('fill=') ? attributes : sofar.group);
            sofar.shapes.push({ cell: /data-cell="([^"]*)"/.exec(attributes)?.[1], isFilled, loops });
            return sofar;
        },
        { group: '', shapes: [] },
    ).shapes;
}

/** Whether a line from the point crosses the shape's edges an odd number of times. */
function isInside([u, v]: Point, loops: Shape['loops']): boolean {
    let inside = false;
    for (const loop of loops) {
        loop.forEach(([ax, ay], i) => {
            const [bx, by] = loop[(i + 1) % loop.length] ?? [ax, ay];
            if (ay > v !== by > v && u < ax + ((bx - ax) * (v - ay)) / (by - ay)) inside = !inside;
        });
    }
    return inside;
}

/** The share of the card's squares with something drawn in them. */
function shareDrawn(shapes: readonly Shape[], [left, top, width, height]: readonly [number, number, number, number]): number {
    const squares = new Set<number>();
    for (const { loops, isFilled } of shapes) {
        for (const [u, v] of loops.flat()) {
            const [column, row] = [Math.floor(((u - left) / width) * COLUMNS), Math.floor(((v - top) / height) * ROWS)];
            if (column >= 0 && column < COLUMNS && row >= 0 && row < ROWS) squares.add(row * COLUMNS + column);
        }
        if (!isFilled) continue;
        for (let i = 0; i < COLUMNS * ROWS; i++) {
            const at: Point = [left + (((i % COLUMNS) + 0.5) / COLUMNS) * width, top + ((Math.floor(i / COLUMNS) + 0.5) / ROWS) * height];
            if (!squares.has(i) && isInside(at, loops)) squares.add(i);
        }
    }
    return squares.size / (COLUMNS * ROWS);
}

export interface PictureInput {
    readonly map: NonNullable<LocationMeta['map']>;
    readonly pinId: string | undefined;
    /** a floor's outline, or none where the build makes no picture of the floor */
    readonly outlineOf: (layer: MapLayer) => string | undefined;
}

export interface InPicture extends Record<keyof typeof CARDS, number> {
    /** the step has a pin there, and the picture is the floor's middle all the same */
    readonly missesPin: boolean;
    /** only the pin's own room is counted, however small beside the card */
    readonly isRoomAlone: boolean;
}

/**
 * The share of a step's picture that is map, on each card; null where the core draws no picture. On a floor
 * drawn room by room the pin's own room alone is counted: it may be all there is.
 */
export function mapInPicture({ map, pinId, outlineOf }: PictureInput): InPicture | null {
    const pinned = pinId === undefined ? undefined : map.layers.flatMap(layer => layer.landmarks.filter(p => p.id === pinId).map(pin => ({ layer, pin })))[0];
    const layer = pinned?.layer ?? map.layers.find(l => outlineOf(l) !== undefined);
    const svg = layer && outlineOf(layer);
    if (!layer || svg === undefined) return null;
    const all = shapesOf(svg);
    const cell = pinned?.pin.cell;
    const hasCells = all.some(s => s.cell !== undefined && layerNamesCell(layer, s.cell));
    const own = cell === undefined ? all : all.filter(s => s.cell === cell);
    /* a pin whose room the drawing doesn't hold is no centre: the core draws the floor's middle */
    const centre = pinned && (!hasCells || own.length > 0) ? pinned.pin : undefined;
    const [viewWidth, viewHeight] = layerViewBox(map, layer);
    const shareOn = ({ width, height, pinAt }: Card): number => {
        if (!centre) {
            const scale = Math.max(width / viewWidth, height / viewHeight);
            const [w, h] = [width / scale, height / scale];
            return shareDrawn(all, [(viewWidth - w) / 2, (viewHeight - h) / 2, w, h]);
        }
        const [x, y, z] = centre.world;
        const { u, v } = worldToMapPoint(layer, { x, y, z, headingDeg: 0 });
        const [w, h] = [viewWidth / ZOOM, (viewWidth / ZOOM) * (height / width)];
        return shareDrawn(own, [u - w * pinAt, v - h / 2, w, h]);
    };
    return { phone: shareOn(CARDS.phone), ipad: shareOn(CARDS.ipad), missesPin: pinned !== undefined && !centre, isRoomAlone: centre?.cell !== undefined };
}
