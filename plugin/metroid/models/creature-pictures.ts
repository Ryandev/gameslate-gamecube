import type { AssetOutput } from '@mabelguide/sdk';
import { pagePicture, type CreatureWords } from '../log/creature-pages.js';
import { filesIn, firstRoom, modelOfLook, type LogEntry, type Look } from '../log/read-log.js';
import type { Pak } from '../pak.js';
import type { RoomFormat } from '../rooms/room-file.js';
import { modelPicture, type View } from './model-picture.js';

/*
 * The pictures of what Samus fights: its own model, in the look its room gives it, standing as it was made.
 * Made on the player's PC, never committed.
 */
/* their front faces away from a room's sky: round to it, a little to one side, and nearly level */
const VIEW: View = { round: 210, up: 10 };

export interface Portrait<WorldId extends string> {
    readonly id: string;
    readonly world: WorldId;
    readonly look: Look;
}

/** The first look met of each page's creature, in the order the page names its forms. */
export function portraits<WorldId extends string>(words: readonly CreatureWords[], log: readonly LogEntry<string, WorldId>[]): Portrait<WorldId>[] {
    return words.flatMap(w => {
        if (w.noPicture) return [];
        const entries = w.of.flatMap(key => log.filter(e => e.group === 'creatures' && e.key === key).sort((a, b) => firstRoom(a) - firstRoom(b)));
        const places = entries.flatMap(e => e.places);
        /* a character before a bare model, which may be a part of it or what it stands on */
        const seen = places.find(p => p.look?.character !== undefined) ?? places.find(p => p.look);
        const title = w.title ?? entries[0]?.title;
        return seen?.look && title !== undefined ? [{ id: pagePicture(title), world: seen.world, look: seen.look }] : [];
    });
}

export function drawPortraits(pak: Pak, wanted: readonly Portrait<string>[], format: RoomFormat): AssetOutput[] {
    const files = filesIn(pak);
    return wanted.map(({ id, look }) => ({
        kind: 'image',
        id,
        purpose: 'actor',
        ...modelPicture(pak, pak.read('CMDL', modelOfLook(files, look)), { format, view: VIEW }),
        encoding: { format: 'webp', quality: 85 },
    }));
}
