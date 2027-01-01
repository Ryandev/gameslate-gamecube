/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): what an inn's record holds (include/data_tables.h) and the names its rooms' scripts give those who trade in them (rels/gor, rels/tik) */
import { guard, type MapLandmark } from '@mabelguide/sdk';
import { past, STAR_TAKEN } from '../guide/story.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { toMap, type Point3 } from '../units.js';
import { castAt } from './cast.js';
import { inBytes, type StepRoom } from './step-pins.js';
import { callsFrom, isTarget } from './scripts.js';

/* Where he can sleep, and who does something for him whenever he comes by. */

/** evt_kinopio_setup, the main program's: a room's inn is set up by it. */
const SETS_UP_INN = 0x800f1944;
const BED_AT = 0x14;
const FLOAT_BYTES = 4;

interface Trader {
    readonly room: string;
    /** the room's own name for them, a byte to two figures */
    readonly who: string;
    /** the name the live one goes by on the Map, which takes this mark's place while they are there */
    readonly label: string;
    readonly does: string;
    /** the step from which they are there to trade */
    readonly from: number;
}
export const TRADERS: readonly Trader[] = [
    { room: 'gor_01', who: '836983938356815b', label: 'Zess T.', does: 'Cooks what you bring her.', from: 122 },
    { room: 'gor_01', who: '837b8362835e834e815b838b', label: 'Charlieton', does: 'Sells badges and things, not always the same ones.', from: STAR_TAKEN.diamond },
    { room: 'gor_02', who: '8370838f815b83418362837689ae', label: 'Merlon', does: 'Raises a partner’s rank for three Shine Sprites.', from: 12 },
    { room: 'tik_00', who: '90af837d836a8341', label: 'Dazzle', does: 'Trades badges for Star Pieces.', from: 20 },
    { room: 'tik_00', who: '82a482e782c882a28e74', label: 'Merluvlee', does: 'Tells for coins where Star Pieces and Shine Sprites are.', from: 20 },
    { room: 'tik_12', who: '82dc82b682c882a28e74', label: 'Merlee', does: 'Casts charms that now and then help in a fight, for coins.', from: 20 },
];

const tenth = (n: number): number => Math.round(n * 10) / 10;

function pinAt(room: string, at: Point3, pin: Omit<MapLandmark, 'world'>): MapLandmark {
    const [x, y, z] = toMap(room, at);
    return { ...pin, world: [tenth(x), tenth(y), tenth(z)] };
}

/** The bed of the room's inn. */
function innPins({ room, rel, script }: StepRoom): MapLandmark[] {
    const inn = callsFrom(rel, script).find(({ fn }) => !fn.own && fn.at === SETS_UP_INN)?.args[0];
    if (!isTarget(inn) || !inn.own) return [];
    const [x = 0, y = 0, z = 0] = [0, 1, 2].map(i => rel.bytes.readFloatBE(inn.at + BED_AT + i * FLOAT_BYTES));
    return [pinAt(room, [x, y, z], { id: 'inn_0', kind: 'poi', label: 'Inn', category: PIN_CATEGORIES.inns, context: 'A night gives back everything.', spoilerFree: true })];
}

export function servicePins(r: StepRoom): MapLandmark[] {
    const traders = TRADERS.filter(t => t.room === r.room).map(({ who, label, does, from }, i): MapLandmark => {
        const at = castAt(r.rel, r.script, r.file, { story: from }).get(inBytes(who));
        guard(at !== undefined, () => `${r.room} has nowhere for ${label}`);
        return pinAt(r.room, at, { id: `trader_${i}`, kind: 'npc', label, category: PIN_CATEGORIES.shops, context: does, revealWhen: past(from) });
    });
    return [...innPins(r), ...traders];
}
