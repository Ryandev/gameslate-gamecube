import { writer } from './fake-disc.js';

/* A screen's file of the first kind, made by hand for tests: panes on panes, each picture one file over its pane. */

export interface FakePane {
    readonly name: string;
    readonly box: readonly [x: number, y: number, width: number, height: number];
    readonly isHidden?: boolean;
    /** a file's name */
    readonly picture?: string;
    /** how it is held, 0 to 8, and its alpha */
    readonly held?: readonly [way: number, alpha: number];
    /** what the texture's black and its white become */
    readonly tint?: readonly [black: number, white: number];
    readonly on?: readonly FakePane[];
}

const block = (type: string, body: Uint8Array): number[] => {
    const size = Math.ceil((body.length + 8) / 4) * 4;
    return [...writer().ascii(type).u32(size).raw(body).pad(size).done()];
};

function paneBlock({ name, box, isHidden, picture, held, tint, on = [] }: FakePane): number[] {
    const w = writer().u8(held ? 9 : 6).u8(isHidden ? 0 : 1).u16(0).ascii(name.padStart(4, '\0'));
    for (const n of box) w.u16(n & 0xffff);
    if (held) w.u16(0).u8(held[0]).u8(held[1]);
    if (picture !== undefined) {
        w.u8(tint ? 7 : 5).u8(2).u8(picture.length).ascii(picture).u8(0).u8(0).u8(0xf).u8(0).u8(5);
        if (tint) w.u32(tint[0]).u32(tint[1]);
    }
    return [...block(picture === undefined ? 'PAN1' : 'PIC1', w.done()), ...(on.length ? [...block('BGN1', new Uint8Array()), ...on.flatMap(paneBlock), ...block('END1', new Uint8Array())] : [])];
}

export const buildFirstScreen = (panes: readonly FakePane[]): Uint8Array =>
    writer().ascii('SCRNblo1').pad(0x20).raw(Uint8Array.from([...panes.flatMap(paneBlock), ...block('EXT1', new Uint8Array())])).done();
