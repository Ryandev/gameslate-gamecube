import { keptReader, type AreaLeft } from './areas-left.js';
import { movedKeeper, type LyingPart } from './lying-parts.js';
import { metKeeper, type MetKeeper } from './met.js';
import type { KeptArea } from './store.js';

/** What the reader remembers from one read to the next, while he plays on. */
export interface Keeper {
    readonly areaLeft: (area: AreaLeft) => KeptArea;
    readonly isMoved: (part: Pick<LyingPart, 'id' | 'at' | 'from'>) => boolean;
    readonly met: MetKeeper;
    /** at the titles: another save may come next */
    readonly forget: () => void;
}

export function keeper(): Keeper {
    const moved = movedKeeper();
    return { areaLeft: keptReader(), isMoved: moved.isMoved, met: metKeeper(), forget: moved.forget };
}
