import type { Column, Floor } from './ground.js';

/*
 * Ground that lies over other ground is taken off a storey at a time, so a house shows the floor he
 * is on: a room's first map is seen from the sky, and each one after has a storey less.
 */

/* room to stand under: a floor this far over another is a storey */
const CLEARANCE = 150;
/* less ground under other ground than this (8 square metres) is no storey: the foot of a stair. And
 * taking less than this off (15 square metres) shows him nothing: a map of its own would look the same */
const STOREY_LEAST = 80_000;
const TAKEN_LEAST = 150_000;
/* a floor's height varies by no more than this: past it, the floor has become a stair or a slope */
const LEVEL = 60;
/* rooms this near each other (1.5 m) have only a wall or a doorway between them, which is no ground */
const WALL_MOST = 150;
/* an upper floor with this much of it over other ground goes whole, a room's with its corners; of one
 * with less (the hillside a bridge runs on from) only what lies over the ground goes */
const OVER_SHARE = 0.15;
/* how far over his feet the floor a pin stands on may be */
const PIN_UNDER = 60;

export interface Storey {
    readonly y: number;
    readonly floors: Floor[];
    /** the first of the part's maps it is taken off; past the last one, where it stays on all */
    goneFrom: number;
}

/** A column's floors by storey, the highest first: those too near each other to stand between are one. */
function storeysOf({ floors }: Column): Storey[] {
    const storeys: Storey[] = [];
    let top = Infinity;
    for (const floor of [...floors].sort((a, b) => b.y - a.y)) {
        if (top - floor.y > CLEARANCE) {
            storeys.push({ y: floor.y, floors: [floor], goneFrom: Infinity });
            top = floor.y;
        } else storeys.at(-1)?.floors.push(floor);
    }
    return storeys;
}

/** A cell of the ground and what lies in it. */
export interface Stack {
    readonly cell: readonly [number, number];
    readonly x: number;
    readonly z: number;
    readonly storeys: readonly Storey[];
}

export const stackOf = (column: Column): Stack => ({ cell: column.cell, x: column.x, z: column.z, storeys: storeysOf(column) });

/** How many maps a part could take: one, and one more for each storey there is enough ground under. */
function mapsOf(stacks: readonly Stack[], cellArea: number): number {
    let maps = 1;
    while (stacks.filter(s => s.storeys.length > maps).length * cellArea >= STOREY_LEAST) maps++;
    return maps;
}

const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/* a cell's column and row as one number */
const cellKey = (i: number, j: number): number => i * 65_536 + j;

/** Marks from which of the part's maps on each storey is gone: map n is without the n upper ones. */
function takeOff(stacks: readonly Stack[], maps: number, cell: number): void {
    const stackAt = new Map(stacks.map(s => [cellKey(s.cell[0], s.cell[1]), s]));
    const steps = Array.from({ length: Math.ceil(WALL_MOST / cell) }, (_, n) => n + 1);
    const ways = steps.flatMap(n => NEXT.map(([i, j]) => [i * n, j * n] as const));
    /** the whole of a floor, from one storey of it: what is level with it and joined to it, by a doorway too */
    const levelWith = (from: { stack: Stack; storey: Storey }, seen: Set<Storey>): Array<{ stack: Stack; storey: Storey }> => {
        const level = [from];
        seen.add(from.storey);
        for (const { stack } of level) {
            for (const [di, dj] of ways) {
                const beside = stackAt.get(cellKey(stack.cell[0] + di, stack.cell[1] + dj));
                const storey = beside?.storeys.find(s => Math.abs(s.y - from.storey.y) <= LEVEL);
                if (!beside || !storey || seen.has(storey)) continue;
                seen.add(storey);
                level.push({ stack: beside, storey });
            }
        }
        return level;
    };
    for (let map = 1; map < maps; map++) {
        const isOver = ({ stack, storey }: { stack: Stack; storey: Storey }): boolean => stack.storeys.indexOf(storey) < Math.min(map, stack.storeys.length - 1);
        const seen = new Set<Storey>();
        for (const stack of stacks) {
            for (const storey of stack.storeys) {
                if (seen.has(storey) || !isOver({ stack, storey })) continue;
                const level = levelWith({ stack, storey }, seen);
                const over = level.filter(isOver);
                for (const taken of over.length >= level.length * OVER_SHARE ? level : over) taken.storey.goneFrom = Math.min(taken.storey.goneFrom, map);
            }
        }
    }
}

/** Drops each map that has next to nothing more taken off it than the one before; gives how many are left. */
function dropAlike(stacks: readonly Stack[], cellArea: number): number {
    const taken = new Map<number, Storey[]>();
    for (const storey of stacks.flatMap(s => s.storeys)) {
        if (storey.goneFrom === Infinity) continue;
        const same = taken.get(storey.goneFrom);
        if (same) same.push(storey);
        else taken.set(storey.goneFrom, [storey]);
    }
    let maps = 1;
    let waiting: Storey[] = [];
    for (const [, storeys] of [...taken].sort(([a], [b]) => a - b)) {
        waiting = waiting.concat(storeys);
        const isEnough = waiting.length * cellArea >= TAKEN_LEAST;
        for (const storey of waiting) storey.goneFrom = isEnough ? maps : Infinity;
        if (!isEnough) continue;
        maps++;
        waiting = [];
    }
    return maps;
}

/** Takes the storeys off a part of a room, and gives how many maps that makes of it. */
export function openStoreys(part: readonly Stack[], cell: number): number {
    takeOff(part, mapsOf(part, cell * cell), cell);
    return dropAlike(part, cell * cell);
}

/** The maps where a stack's nth storey is the top one, first and last. */
export function onTopOf(nth: number, { storeys }: Stack, maps: number): readonly [number, number] {
    const first = storeys.slice(0, nth).reduce((most, s) => Math.max(most, s.goneFrom), 0);
    return [Math.min(first, maps - 1), Math.min(storeys[nth]?.goneFrom ?? 0, maps) - 1];
}

/** The storey of a stack that something at this height stands on: the first at or under its feet. */
export const storeyAt = ({ storeys }: Stack, y: number): Storey | undefined => storeys.find(({ floors }) => floors.some(f => f.y <= y + PIN_UNDER)) ?? storeys.at(-1);

export function storeyName(map: number, maps: number): string {
    if (maps === 1) return '';
    if (maps === 2) return map === 0 ? 'Upper level' : 'Lower level';
    return `Level ${maps - map}`;
}
