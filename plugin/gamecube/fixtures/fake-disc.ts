import type { InputFile } from '@mabelguide/sdk';

/*
 * Hand-made GameCube files for tests: Yaz0 blocks, RARC archives and disc images written here
 * from the formats' layouts (disc.ts, rarc.ts, and Yaz0 as @mabelguide/sdk's yaz0Decode reads it), holding only bytes the tests choose.
 */

class Writer {
    readonly bytes: number[] = [];
    u8(v: number): this {
        this.bytes.push(v & 0xff);
        return this;
    }
    u16(v: number): this {
        return this.u8(v >> 8).u8(v);
    }
    u32(v: number): this {
        return this.u16(v >>> 16).u16(v & 0xffff);
    }
    f32(v: number): this {
        const view = new DataView(new ArrayBuffer(4));
        view.setFloat32(0, v);
        for (let i = 0; i < 4; i++) this.u8(view.getUint8(i));
        return this;
    }
    ascii(text: string, width = text.length): this {
        for (let i = 0; i < width; i++) this.u8(i < text.length ? text.charCodeAt(i) : 0);
        return this;
    }
    raw(data: Uint8Array | readonly number[]): this {
        for (const b of data) this.u8(b);
        return this;
    }
    pad(to: number): this {
        while (this.bytes.length < to) this.u8(0);
        return this;
    }
    get length(): number {
        return this.bytes.length;
    }
    done(): Uint8Array {
        return Uint8Array.from(this.bytes);
    }
}

export const writer = (): Writer => new Writer();

/** `data` as a Yaz0 block of literals only (every flag bit set). */
export function yaz0Literal(data: Uint8Array): Uint8Array {
    const w = writer().ascii('Yaz0').u32(data.length).pad(16);
    for (let i = 0; i < data.length; i += 8) {
        const group = data.subarray(i, i + 8);
        w.u8(0xff).raw(group);
    }
    return w.done();
}

/** A RARC archive with one root folder and subfolders, files given by `dir/name` paths. */
/** `compressed`: paths stored Yaz0 and flagged so; `rawFlagged`: paths flagged compressed but stored as they are. */
export function buildRarc(
    root: string,
    files: ReadonlyMap<string, Uint8Array>,
    opts: { compressed?: ReadonlySet<string>; rawFlagged?: ReadonlySet<string> } = {},
): Uint8Array {
    const dirs = [...new Set([...files.keys()].map(p => p.split('/').slice(0, -1).join('/')))];
    const nodes = ['', ...dirs.filter(d => d !== '')];
    const names = writer();
    const nameOffset = (name: string): number => {
        const at = names.length;
        names.ascii(name).u8(0);
        return at;
    };
    nameOffset('.');
    nameOffset('..');
    const data = writer();
    const entries: number[][] = [];
    const nodeRecords: Array<{ name: number; count: number; first: number }> = [];
    for (const node of nodes) {
        const first = entries.length;
        const children = nodes.filter(n => n !== '' && n !== node && parentOf(n) === node);
        for (const [path, bytes] of files) {
            if (parentOf(path) !== node) continue;
            const packed = opts.compressed?.has(path) ? yaz0Literal(bytes) : bytes;
            const flagged = opts.compressed?.has(path) || opts.rawFlagged?.has(path);
            entries.push([0, nameOffset(path.split('/').pop() ?? ''), flagged ? 0x05 : 0x01, data.length, packed.length]);
            data.raw(packed).pad(Math.ceil(data.length / 32) * 32);
        }
        for (const child of children) {
            entries.push([0xffff, nameOffset(child.split('/').pop() ?? ''), 0x02, nodes.indexOf(child), 0x10]);
        }
        entries.push([0xffff, 0, 0x02, nodes.indexOf(node), 0x10]);
        entries.push([0xffff, 2, 0x02, node === '' ? 0xffffffff : nodes.indexOf(parentOf(node)), 0x10]);
        nodeRecords.push({ name: nameOffset(node === '' ? root : (node.split('/').pop() ?? '')), count: entries.length - first, first });
    }
    const nodeAt = 0x20;
    const entryAt = nodeAt + nodeRecords.length * 0x10;
    const namesAt = entryAt + entries.length * 0x14;
    const dataAt = Math.ceil((namesAt + names.length) / 32) * 32;
    const total = 0x20 + dataAt + data.length;
    const w = writer().ascii('RARC').u32(total).u32(0x20).u32(dataAt).u32(data.length).u32(data.length).u32(0).u32(0);
    w.u32(nodeRecords.length).u32(nodeAt).u32(entries.length).u32(entryAt).u32(names.length).u32(namesAt).u16(entries.length).u8(1).pad(0x20 + nodeAt);
    for (const [i, n] of nodeRecords.entries()) w.ascii(i === 0 ? 'ROOT' : 'DIR ').u32(n.name).u16(0).u16(n.count).u32(n.first);
    for (const [id, name, flags, offset, size] of entries) {
        w.u16(id ?? 0).u16(0).u32(((flags ?? 0) << 24) | (name ?? 0)).u32(offset ?? 0).u32(size ?? 0).u32(0);
    }
    w.raw(names.done()).pad(0x20 + dataAt).raw(data.done());
    return w.done();
}

const parentOf = (path: string): string => path.split('/').slice(0, -1).join('/');

/** A disc image's bytes: the header (id, revision), an FST and the files, by path. */
export function buildDisc(buildId: string, files: ReadonlyMap<string, Uint8Array>): Uint8Array {
    const [id = '', revision = '00'] = buildId.split('.');
    const paths = [...files.keys()].sort();
    /* entries: root, then each path's folders (once) and the file, depth first by sorted path */
    const entries: Array<{ name: string; dir: boolean; path: string }> = [];
    const opened = new Set<string>();
    for (const p of paths) {
        const parts = p.split('/');
        for (let i = 1; i < parts.length; i++) {
            const dir = parts.slice(0, i).join('/');
            if (!opened.has(dir)) {
                opened.add(dir);
                entries.push({ name: parts[i - 1] ?? '', dir: true, path: dir });
            }
        }
        entries.push({ name: parts[parts.length - 1] ?? '', dir: false, path: p });
    }
    const names = writer().u8(0);
    const nameAt = entries.map(e => {
        const at = names.length;
        names.ascii(e.name).u8(0);
        return at;
    });
    const fstAt = 0x440;
    const fstSize = (entries.length + 1) * 12 + names.length;
    let dataAt = Math.ceil((fstAt + fstSize) / 0x8000) * 0x8000;
    const fileAt = new Map<string, number>();
    for (const p of paths) {
        fileAt.set(p, dataAt);
        dataAt = Math.ceil((dataAt + (files.get(p)?.length ?? 0)) / 32) * 32;
    }
    const w = writer().ascii(id, 6).u8(0).u8(parseInt(revision, 16)).pad(0x1c).u32(0xc2339f3d);
    w.pad(0x424).u32(fstAt).u32(fstSize).u32(fstSize).pad(fstAt);
    w.u8(1).u8(0).u16(0).u32(0).u32(entries.length + 1);
    entries.forEach((e, i) => {
        const nameOffset = nameAt[i] ?? 0;
        if (e.dir) {
            const end = entries.findIndex((o, j) => j > i && !o.path.startsWith(`${e.path}/`));
            const parent = entries.findIndex(o => o.dir && o.path === parentOf(e.path));
            w.u32((1 << 24) | nameOffset).u32(parent + 1).u32((end < 0 ? entries.length : end) + 1);
        } else {
            w.u32(nameOffset).u32(fileAt.get(e.path) ?? 0).u32(files.get(e.path)?.length ?? 0);
        }
    });
    w.raw(names.done());
    for (const p of paths) w.pad(fileAt.get(p) ?? 0).raw(files.get(p) ?? new Uint8Array());
    return w.done();
}

/** Bytes as the core hands a player's file to an extractor. */
export function inputFile(name: string, bytes: Uint8Array): InputFile {
    return { name, size: bytes.length, read: (offset, length) => bytes.slice(offset, offset + length) };
}
