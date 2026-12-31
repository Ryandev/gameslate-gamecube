import { guard, type Bytes } from '@mabelguide/sdk';

export type Vec3 = readonly [number, number, number];
type Row = readonly [number, number, number, number];
/** Three rows of a rotation and a place. */
export type Affine3 = readonly [Row, Row, Row];

/** A point of a room in its world. */
export const inWorld = (m: Affine3, p: Vec3): Vec3 => {
    const row = (r: Row) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + r[3];
    return [row(m[0]), row(m[1]), row(m[2])];
};

/** Reads big-endian values one after another. */
export class Cursor {
    constructor(
        readonly bytes: Bytes,
        public at = 0,
    ) {}
    u8(): number {
        this.at += 1;
        return this.bytes.readUInt8(this.at - 1);
    }
    u32(): number {
        this.at += 4;
        return this.bytes.readUInt32BE(this.at - 4);
    }
    u16(): number {
        this.at += 2;
        return this.bytes.readUInt16BE(this.at - 2);
    }
    f32(): number {
        this.at += 4;
        return this.bytes.readFloatBE(this.at - 4);
    }
    /** Past `bytes` more. (Never `at += u32()`: that adds to where it stood before the read.) */
    skip(bytes: number): void {
        this.at += bytes;
    }
    list<T>(count: number, read: () => T): T[] {
        /* no entry is under a byte, so a longer list is a misread count */
        guard(count <= this.bytes.length, () => `a list of ${count} can't fit in ${this.bytes.length} bytes`);
        return Array.from({ length: count }, read);
    }
    affine(): Affine3 {
        const row = (): [number, number, number, number] => [this.f32(), this.f32(), this.f32(), this.f32()];
        return [row(), row(), row()];
    }
}
