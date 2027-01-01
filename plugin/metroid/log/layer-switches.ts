import { withoutLayer } from '../area-bits.js';

/*
 * A room's script is in layers, each on or off as the save has it, and scripts all over the world turn them:
 * a fight is over, a prize is taken, and what stood in a room isn't there any more.
 */
export interface LayerSwitch {
    /** the room it is for, by its key: not always one the disc has */
    readonly room: number;
    readonly layer: number;
    readonly on: boolean;
}

/** An object that turns a layer, and what is sent to it. */
export interface LayerController {
    readonly id: number;
    readonly room: number;
    readonly layer: number;
}

/** What the scripts of a room turn: each message that reaches one of its controllers. `turns` says what a message does, if anything. */
export const switchesOf = <Message>(controllers: readonly LayerController[], links: readonly { readonly message: Message; readonly target: number }[], turns: (message: Message) => boolean | undefined): LayerSwitch[] =>
    controllers.flatMap(({ id, room, layer }) =>
        links.flatMap(l => {
            const on = withoutLayer(l.target) === withoutLayer(id) ? turns(l.message) : undefined;
            return on === undefined ? [] : [{ room, layer, on }];
        }),
    );

/** One layer of a room, and whether it is on as a game begins. */
export interface RoomLayer {
    readonly room: number;
    readonly layer: number;
    readonly startsOn: boolean;
}

/**
 * Whether everything on those layers is taken away for good: each is turned off, and not one that was there
 * from the start and comes back. A layer that is never on holds nothing she could go to instead.
 */
export function goesForGood(layers: readonly RoomLayer[], switches: readonly LayerSwitch[]): boolean {
    const turned = ({ room, layer }: RoomLayer, on: boolean) => switches.some(s => s.room === room && s.layer === layer && s.on === on);
    const there = layers.filter(l => l.startsOn || turned(l, true));
    return there.length > 0 && there.every(l => turned(l, false) && !(l.startsOn && turned(l, true)));
}
