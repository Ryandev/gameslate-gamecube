/*! Derived from doldecomp/sms (CC0-1.0): the scene file's nodes (JDrama::TNameRef::getType and load, TViewObjPtrListT::load, TIdxGroupObj::loadSuper, TActor::load, TLightMap::load, TLiveActor::load) */
import { Bytes, guard, guardNotNull } from '@mabelguide/sdk';

/*
 * A stage's scene (`map/scene.bin`, `map/tables.bin`): a tree of named nodes. Each node is its
 * size (these four bytes included), its type's name (a key code, then the text), its own name (the
 * same way), and its type's data. A group's data is a count and its children; an actor's is where
 * it stands, its turn and scale, the character it draws and its lights, then what its class adds.
 * The names are Japanese (Shift-JIS), kept as the bytes they are: nothing here shows one.
 */

/** One node: its type, its name's bytes as text, and its type's own data. */
export interface SceneNode {
    readonly type: string;
    readonly name: string;
    readonly data: Uint8Array;
}

/** Reads a scene's values in turn, refusing to run off their end. */
export class SceneReader {
    private at = 0;
    private readonly bytes: Bytes;
    constructor(private readonly data: Uint8Array) {
        this.bytes = new Bytes(data);
    }
    private take(length: number): number {
        const at = this.at;
        guard(length >= 0 && at + length <= this.data.length, () => `a scene node's data ends at ${this.data.length}, not ${at + length}`);
        this.at += length;
        return at;
    }
    /** the same data from the same spot, read apart */
    copy(): SceneReader {
        const other = new SceneReader(this.data);
        other.at = this.at;
        return other;
    }
    get left(): number {
        return this.data.length - this.at;
    }
    u16(): number {
        return this.bytes.readUInt16BE(this.take(2));
    }
    u32(): number {
        return this.bytes.readUInt32BE(this.take(4));
    }
    s32(): number {
        return this.bytes.readInt32BE(this.take(4));
    }
    f32(): number {
        return this.bytes.readFloatBE(this.take(4));
    }
    text(): string {
        const length = this.u16();
        const at = this.take(length);
        return this.bytes.toString('latin1', at, at + length);
    }
    /** the text next, if what is left starts with one: an object's own data may not */
    findText(): string | undefined {
        if (this.left < 2) return undefined;
        return this.bytes.readUInt16BE(this.at) <= this.left - 2 ? this.text() : undefined;
    }
    rest(length = this.left): Uint8Array {
        const at = this.take(length);
        return this.data.subarray(at, at + length);
    }
    node(): SceneNode {
        const inner = new SceneReader(this.rest(this.u32() - 4));
        inner.u16();
        const type = inner.text();
        inner.u16();
        const name = inner.text();
        return { type, name, data: inner.rest() };
    }
}

/* a group whose data starts with its number in the game's own list of groups */
const NUMBERED_GROUP = 'IdxGroup';
/* a scene, whose data starts with its lights */
const LIT_GROUPS: ReadonlySet<string> = new Set(['MarScene', 'SmJ3DScn']);
const GROUPS: ReadonlySet<string> = new Set(['GroupObj', 'NameRefGrp', 'Strategy', NUMBERED_GROUP, ...LIT_GROUPS]);

/* an object's lights: a count, then a number and a name each */
function skipLights(r: SceneReader): void {
    const lights = r.s32();
    for (let i = 0; i < lights; i++) {
        r.u32();
        r.text();
    }
}

/** Every node of a scene, each after the group it is in. */
export function sceneNodes(data: Uint8Array): SceneNode[] {
    const out: SceneNode[] = [];
    const walk = (node: SceneNode): void => {
        out.push(node);
        if (!GROUPS.has(node.type)) return;
        const r = new SceneReader(node.data);
        if (node.type === NUMBERED_GROUP) r.u32();
        if (LIT_GROUPS.has(node.type)) skipLights(r);
        const count = r.s32();
        for (let i = 0; i < count; i++) walk(r.node());
    };
    walk(new SceneReader(data).node());
    return out;
}

/** The spots a stage's tables name: a count, then a node each, whose data starts with where it is. */
export function stagePositions(tables: Uint8Array): { node: SceneNode; at: readonly [number, number, number] }[] {
    return sceneNodes(tables).filter(n => n.type === 'PositionHolder').flatMap(({ data }) => {
        const r = new SceneReader(data);
        return Array.from({ length: r.u32() }, () => {
            const node = r.node();
            const spot = new SceneReader(node.data);
            return { node, at: [spot.f32(), spot.f32(), spot.f32()] as const };
        });
    });
}

/* what the disc's list says where a stage has no such episode */
const NO_SCENE = 'none';

/** The disc's list of its scene files: each stage's, by episode; undefined where it has none. */
export function stageScenes(data: Uint8Array): (string | undefined)[][] {
    /* lists of nodes: the one of all the stages, then one a stage, each file a node with its name */
    const list = (r: SceneReader): SceneNode[] => Array.from({ length: r.u32() }, () => r.node());
    const [stages] = list(new SceneReader(new SceneReader(data).node().data));
    guardNotNull(stages, 'the disc lists no stages');
    return list(new SceneReader(stages.data)).map(stage =>
        list(new SceneReader(stage.data)).map(file => {
            const name = new SceneReader(file.data).text().replace(/\.arc$/, '');
            return name === NO_SCENE ? undefined : name;
        }),
    );
}

export interface Placed {
    readonly at: readonly [number, number, number];
    /** degrees about x, y and z */
    readonly turn: readonly [number, number, number];
    readonly scale: readonly [number, number, number];
    /** the character it draws, by name */
    readonly character: string;
    /** what its class adds, past its lights */
    readonly rest: SceneReader;
}

/** A node read as an actor: where it stands, then the rest of its data. */
export function placed(node: SceneNode): Placed {
    const r = new SceneReader(node.data);
    const three = (): [number, number, number] => [r.f32(), r.f32(), r.f32()];
    const [at, turn, scale] = [three(), three(), three()];
    const character = r.text();
    skipLights(r);
    return { at, turn, scale, character, rest: r };
}
