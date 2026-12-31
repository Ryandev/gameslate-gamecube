import { Bytes, guard } from '@mabelguide/sdk';

const PAD = 0x20;

/** The game's own way through a file, front to back (its RandomAccessStream), big-endian. */
export class FileReader {
    readonly #bytes: Bytes;
    at: number;

    constructor(
        readonly data: Uint8Array,
        at = 0,
    ) {
        this.#bytes = new Bytes(data);
        this.at = at;
    }

    get left(): number {
        return this.data.length - this.at;
    }

    #step(size: number): number {
        guard(size >= 0 && this.at + size <= this.data.length, () => `a read of ${size} bytes at ${this.at} runs off the file's ${this.data.length}`);
        const from = this.at;
        this.at += size;
        return from;
    }

    u8(): number {
        return this.#bytes.readUInt8(this.#step(1));
    }
    s16(): number {
        return this.#bytes.readInt16BE(this.#step(2));
    }
    u32(): number {
        return this.#bytes.readUInt32BE(this.#step(4));
    }
    s32(): number {
        return this.#bytes.readInt32BE(this.#step(4));
    }
    f32(): number {
        return this.#bytes.readFloatBE(this.#step(4));
    }
    floats(count: number): number[] {
        return Array.from({ length: count }, () => this.f32());
    }
    vec3(): [number, number, number] {
        return [this.f32(), this.f32(), this.f32()];
    }
    rgba(): [number, number, number, number] {
        return [this.u8(), this.u8(), this.u8(), this.u8()];
    }
    bytes(size: number): Uint8Array {
        const from = this.#step(size);
        return this.data.subarray(from, from + size);
    }
    skip(size: number): void {
        this.#step(size);
    }
    /** On to the next 32-byte line. */
    pad(): void {
        this.at = Math.min(this.data.length, Math.ceil(this.at / PAD) * PAD);
    }
    /** Text in a field of a fixed size, up to its first zero. */
    text(size: number): string {
        const field = this.bytes(size);
        const end = field.indexOf(0);
        return new Bytes(field).toString('latin1', 0, end < 0 ? size : end);
    }
    /** A four-letter name, which the game keeps back to front. */
    id(): string {
        return [...this.text4()].reverse().join('');
    }
    private text4(): string {
        const from = this.#step(4);
        return this.#bytes.toString('latin1', from, from + 4);
    }
}
