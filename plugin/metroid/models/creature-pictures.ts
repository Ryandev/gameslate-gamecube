import { guardNotNull, type AssetOutput } from '@mabelguide/sdk';
import { withoutLayer } from '../area-bits.js';
import { pagePicture, type CreatureWords, type PictureWords } from '../log/creature-pages.js';
import { filesIn, firstRoom, lookOf, modelOfLook, type ArchiveFiles, type LogEntry, type Look, type ScannedThing } from '../log/read-log.js';
import type { Pak } from '../pak.js';
import { placeBy } from '../rooms/pieces.js';
import type { RoomFormat } from '../rooms/room-file.js';
import { modelPicture, type Part, type View } from './model-picture.js';
import { sparkPicture } from './spark-picture.js';

/*
 * The pictures of what Samus fights: its own model, in the look its room gives it, standing as it was made.
 * Made on the player's PC, never committed.
 */
/* their front faces away from a room's sky: round to it, a little to one side, and nearly level */
const VIEW: View = { round: 210, up: 10 };

export interface Portrait<WorldId extends string> {
    readonly id: string;
    readonly world: WorldId;
    readonly room: number;
    /** none for one whose picture is made of other things in its room */
    readonly look: Look | undefined;
    readonly words: PictureWords;
}

/** The first look met of each page's creature, in the order the page names its forms. One there is nothing to draw of stops Build: a page without its picture goes unseen. */
export function portraits<WorldId extends string>(words: readonly CreatureWords[], log: readonly LogEntry<string, WorldId>[]): Portrait<WorldId>[] {
    return words.flatMap(w => {
        const entries = w.of.flatMap(key => log.filter(e => e.group === 'creatures' && e.key === key).sort((a, b) => firstRoom(a) - firstRoom(b)));
        const places = entries.flatMap(e => e.places);
        const title = w.title ?? entries[0]?.title;
        /* in none of the archives read */
        if (title === undefined || places.length === 0) return [];
        const picture = w.picture ?? {};
        /* a character before a bare model, which may be a part of it or what it stands on */
        const seen = picture.things || picture.spark ? places[0] : (places.find(p => p.look?.character !== undefined) ?? places.find(p => p.look));
        guardNotNull(seen, () => `nothing to draw ${title} with: what it is scanned by has no look, so the guide must name its things`);
        return [{ id: pagePicture(title), world: seen.world, room: seen.room, look: seen.look, words: picture }];
    });
}

/** What a picture is drawn from: a world's archive, and what its rooms' scripts place. */
export interface Drawing {
    readonly pak: Pak;
    readonly format: RoomFormat;
    readonly thingsIn: (room: number) => readonly ScannedThing[];
}

/** The models a picture is made of: the creature's own, or the named things of its room as they stand there. */
function partsOf({ room, look, words }: Portrait<string>, files: ArchiveFiles, { pak, thingsIn }: Drawing): Part[] {
    const model = (l: Look) => pak.read('CMDL', modelOfLook(files, l));
    if (!words.things) {
        guardNotNull(look, 'a creature with no look');
        return [{ file: model(look) }];
    }
    const things = thingsIn(room);
    return words.things.map(id => {
        const thing = things.find(t => withoutLayer(t.id) === id);
        guardNotNull(thing, () => `room ${room} has no object 0x${id.toString(16)}`);
        const own = lookOf(thing.properties, files);
        guardNotNull(own, () => `nothing to draw object 0x${id.toString(16)} of room ${room} with`);
        return { file: model(own), place: placeBy(thing.stands()) };
    });
}

export function drawPortraits(wanted: readonly Portrait<string>[], drawing: Drawing): AssetOutput[] {
    const { pak, format } = drawing;
    const files = filesIn(pak);
    return wanted.map(p => {
        const { spark, view = VIEW, lit, height } = p.words;
        return {
            kind: 'image',
            id: p.id,
            purpose: 'actor',
            ...(spark ? sparkPicture(pak, spark) : modelPicture(pak, partsOf(p, files, drawing), { format, view, lit, height })),
            encoding: { format: 'webp', quality: 85 },
        };
    });
}
