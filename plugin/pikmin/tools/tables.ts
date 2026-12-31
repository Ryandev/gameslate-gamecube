/*! Derived from projectPiki/pikmin (CC0-1.0): the lists beside the levels: what can be carried (PelletMgr::readConfigs, PelletConfig::read), which days a file of things counts for (FlowController::readMapList, StageInfo::parseGenerators) and the paths Pikmin walk (RouteMgr) */
import { Bytes, guard } from '@mabelguide/sdk';
import { FileReader } from './reader.js';

/** Something Pikmin carry. */
export interface Load {
    readonly id: string;
    /** how many it takes to lift, and how many find room at it */
    readonly least: number;
    readonly most: number;
}

const NO_MORE = 0xffffffff;

/** Everything that is carried, in the game's own order: a creature names what it holds by its place here. */
export function readLoads(data: Uint8Array): Load[] {
    const f = new FileReader(data);
    return Array.from({ length: f.u32() }, () => {
        const numbers = new Map<string, number>();
        for (;;) {
            const from = f.at;
            if (f.u32() === NO_MORE) break;
            f.at = from;
            const name = f.text(3);
            const size = f.u8();
            /* its own name is text, with its length before it; every other setting is a number */
            if (size === 4) numbers.set(name, f.u32());
            else f.skip(f.u32());
        }
        const id = f.id();
        /* two more names and a joint of the ship */
        f.skip(12);
        return { id, least: numbers.get('p01') ?? 1, most: numbers.get('p02') ?? 1 };
    });
}

/** A file of things that counts from one day to another; the first day is 0. */
export interface DayFile {
    readonly file: string;
    readonly first: number;
    readonly last: number;
}

const text = (data: Uint8Array): string => new Bytes(data).toString('latin1', 0, data.length);

/** Each area's files for some days only, by the area's number. */
export function readDays(data: Uint8Array): ReadonlyMap<number, readonly DayFile[]> {
    const lines = text(data)
        .split(/[\r\n]+/)
        .filter(l => !/^\s*(\/\/|#)/.test(l));
    const days = new Map<number, DayFile[]>();
    let stage: number | undefined;
    for (const line of lines) {
        const [word, a, b, c] = line.trim().split(/\s+/);
        if (word === 'new_map') stage = undefined;
        /* the challenge's areas have the same numbers and no days: the first of a number is the story's */
        if (word === 'id' && a !== undefined && !days.has(Number(a))) {
            stage = Number(a);
            days.set(stage, []);
        }
        if (word !== 'genfile' || stage === undefined) continue;
        guard(a !== undefined && b !== undefined && c !== undefined, 'a file of things without its days');
        days.get(stage)?.push({ file: a, first: Number(b), last: Number(c) });
    }
    return days;
}

/** The spots the paths of a level join, as x and z: they reach everywhere Pikmin can carry from. */
export function readWaypoints(trailer: Uint8Array): (readonly [number, number])[] {
    return [...text(trailer).matchAll(/\bpos\s+(\S+)\s+\S+\s+(\S+)[\s\S]{0,8}\bwidth\b/g)].map(([, x, z]) => [Number(x), Number(z)]);
}
