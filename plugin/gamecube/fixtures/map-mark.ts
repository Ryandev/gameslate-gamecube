import { findPinPicture, type ActorNotesFile, type EnemyActor } from '@mabelguide/sdk';

/** The picture the app draws as a live enemy's mark, by the app's own rule; undefined for the plain mark. */
export const markOf = (enemy: Pick<EnemyActor, 'id' | 'label' | 'notes'>, actorNotes: ActorNotesFile['actors'], pictures: Iterable<string>): string | undefined =>
    findPinPicture({ id: enemy.id, label: enemy.label, kind: 'enemy', ...(enemy.notes === undefined ? {} : { notes: enemy.notes }) }, { actors: new Set(pictures), icons: new Set(), actorNotes }, { pinRules: [], locationId: undefined })?.id;
