import { describe, expect, it } from 'vitest';
import { writer } from '../../gamecube/fixtures/fake-disc.js';
import { actor, fakeCol, fakeDol, group, node, square, squareTris } from '../fixtures/fake-stage.js';
import { parseCol } from './col.js';
import { readDol } from './dol.js';
import { objectFiles, partModels } from './object-models.js';
import { placed, sceneNodes, SceneReader } from './scene.js';

describe('the scene file', () => {
    it('gives every node after the group it is in, whatever starts the group', () => {
        const lit = (type: string, children: readonly Uint8Array[]): Uint8Array => {
            const w = writer().u32(1).u32(7).u16(5).ascii('light').u32(children.length);
            for (const c of children) w.raw(c);
            return node(type, 'lit', w.done());
        };
        const scene = group('GroupObj', [lit('MarScene', [node('A', 'one')]), group('IdxGroup', [node('B', 'two')], [4]), node('C', 'three')]);
        expect(sceneNodes(scene).map(n => n.type)).toEqual(['GroupObj', 'MarScene', 'A', 'IdxGroup', 'B', 'C']);
    });

    it('reads where an actor stands and leaves what its class adds, past its lights', () => {
        const [thing] = sceneNodes(actor('Coin', [1, 2, 3], ['coin', 25], { turn: [0, 90, 0], scale: [2, 2, 2], lights: 2 }));
        const at = placed(thing ?? { type: '', name: '', data: new Uint8Array() });
        expect(at).toMatchObject({ at: [1, 2, 3], turn: [0, 90, 0], scale: [2, 2, 2], character: 'character' });
        const copy = at.rest.copy();
        expect([copy.findText(), copy.s32(), copy.left]).toEqual(['coin', 25, 0]);
        /* the copy's reading moved nothing here */
        expect(at.rest.text()).toBe('coin');
    });

    it('refuses data cut short, and takes a number for no text', () => {
        expect(() => new SceneReader(Uint8Array.from([0, 0, 0, 40, 1])).node()).toThrow(/ends at 5/);
        expect(new SceneReader(Uint8Array.from([0xff, 0xff, 0xff, 0xff])).findText()).toBeUndefined();
        expect(new SceneReader(Uint8Array.from([1])).findText()).toBeUndefined();
    });
});

describe('the collision file', () => {
    const col = fakeCol(square(0, 0, 10, 20, 5), [{ kind: 0x100, tris: squareTris(0).slice(0, 1) }, { kind: 0x202, tris: squareTris(0), data: [7, -1] }]);

    it('gives each triangle its corners, its kind and its group’s own number for it', () => {
        const tris = parseCol(col);
        expect(tris.map(t => [t.kind, t.data])).toEqual([[0x100, undefined], [0x202, 7], [0x202, -1]]);
        expect(tris[2]).toMatchObject({ a: { x: 0, y: 5, z: 0 }, b: { x: 10, z: 20 }, c: { x: 10, z: 0 } });
    });

    it('refuses a triangle naming a corner that isn’t there, and a file cut short', () => {
        expect(() => parseCol(fakeCol(square(0, 0, 1, 1, 0), [{ kind: 0, tris: [[0, 1, 4]] }]))).toThrow(/vertex 4 of 4/);
        expect(() => parseCol(col.subarray(0, 0x40))).toThrow(/runs off its end/);
        expect(() => parseCol(new Uint8Array(4))).toThrow(/no header/);
    });
});

describe('the program’s tables', () => {
    const dol = readDol(fakeDol(
        [{ name: 'tree' }, { name: 'gate', model: 'GateA.bmd', collision: 'gate_in' }, { name: 'sound', model: null }],
        [{ name: 'river', model: 'river' }, { name: 'fence', model: 'fence', flags: 4 }, { name: 'glow', model: 'glow', flags: 2 }],
    ));

    it('name each object’s model and the shape it is stood on', () => {
        expect([...objectFiles(dol)]).toEqual([
            ['tree', { model: 'tree.bmd', collision: undefined }],
            ['gate', { model: 'GateA.bmd', collision: 'gate_in.col' }],
            ['sound', { model: undefined, collision: undefined }],
        ]);
    });

    it('name each still part’s model, by the folder its flags say', () => {
        expect([...partModels(dol)]).toEqual([['river', 'map/map/river.bmd'], ['fence', 'mapobj/fence.bmd'], ['glow', undefined]]);
    });

    it('refuses an address the program has nothing at', () => {
        expect(() => dol.u32(0x80000000)).toThrow(/nothing at 0x80000000/);
        expect(dol.text(0)).toBeUndefined();
    });
});
