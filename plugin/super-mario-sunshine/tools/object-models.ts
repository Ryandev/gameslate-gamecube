/*! Derived from doldecomp/sms (CC0-1.0): the object tables' layouts (TMapObjData, TMapObjAnimDataInfo, TMapObjCollisionInfo, TMapStaticObj::TActorData), how an object names its model (TMapObjBase::makeMActors, TMapStaticObj::initModel) and where the tables lie (config/GMSE01/symbols.txt) */
import { guard } from '@mabelguide/sdk';
import type { Dol } from './dol.js';

/*
 * Which model the game draws an object with. The program holds two tables, read here from the
 * player's own disc: the objects a stage places (`sObjDataTable`, a pointer each, ended by one
 * with no type) and the parts of a stage that stand still (`actor_data_table`).
 */

/** Where the US disc's program (`GMSE01.00`) keeps the two tables. */
const OBJECT_TABLE = 0x803c8580;
const OBJECT_COUNT_MAX = 0x5a0 / 4;
const PART_TABLE = 0x80389654;
const PART_BYTES = 0x44;
const PART_COUNT = 0x7b4 / PART_BYTES;

/* a part's flags: its model is among every stage's shared ones, or among the stage's objects */
const SHARED_MODEL = 2;
const OBJECT_MODEL = 4;

export interface ObjectFiles {
    /** its model in the stage's `mapobj/`; undefined for one that has none */
    readonly model: string | undefined;
    /** the shape Mario stands on and walks into, as it is before anything is done to it */
    readonly collision: string | undefined;
}

/** Each object's files, by the object's name. */
export function objectFiles(dol: Dol): Map<string, ObjectFiles> {
    const out = new Map<string, ObjectFiles>();
    for (let i = 0; i < OBJECT_COUNT_MAX; i++) {
        const entry = dol.u32(OBJECT_TABLE + i * 4);
        if (dol.u32(entry + 4) === 0) return out;
        const name = dol.text(dol.u32(entry));
        guard(name !== undefined, () => `object ${i} has no name`);
        const anim = dol.u32(entry + 0x10);
        const models = anim === 0 ? 1 : dol.u32(anim) & 0xffff;
        const entries = anim === 0 ? 0 : dol.u32(anim + 4);
        const file = entries === 0 ? `${name}.bmd` : dol.text(dol.u32(entries));
        const shapes = dol.u32(entry + 0x18);
        const first = shapes === 0 || dol.u32(shapes) >>> 16 === 0 ? 0 : dol.u32(dol.u32(shapes + 4));
        const shape = first === 0 ? undefined : dol.text(first);
        out.set(name, { model: models === 0 ? undefined : file, collision: shape && `${shape}.col` });
    }
    throw new Error('the object table never ends');
}

/** Each still part's model file by the part's name, from the stage archive's root; undefined for one
 * that has none there (a sound, a glow every stage shares). */
export function partModels(dol: Dol): Map<string, string | undefined> {
    const out = new Map<string, string | undefined>();
    for (let i = 0; i < PART_COUNT; i++) {
        const at = PART_TABLE + i * PART_BYTES;
        const name = dol.text(dol.u32(at));
        if (name === undefined) continue;
        const model = dol.text(dol.u32(at + 0x20));
        const flags = dol.u32(at + 0x40);
        const folder = flags & OBJECT_MODEL ? 'mapobj' : 'map/map';
        out.set(name, model === undefined || flags & SHARED_MODEL ? undefined : `${folder}/${model}.bmd`);
    }
    return out;
}
