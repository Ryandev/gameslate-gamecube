import { ActorNotesFileSchema, actorLabelToSlug, type AssetOutput } from '@mabelguide/sdk';
import { CREATURE_PAGES } from './manual.js';

/*
 * How to beat each creature, as its card on the Map says it: Ref's own words. The app reads a card
 * from a built file (the catalogue's `actorNotes`), so it is one more part of a build; nothing in it
 * is from the disc.
 */
export const CREATURE_NOTES = 'creatures';

export const buildCreatureNotes = (): AssetOutput => ({
    kind: 'notes',
    id: CREATURE_NOTES,
    json: JSON.stringify(ActorNotesFileSchema.parse({ actors: Object.fromEntries(CREATURE_PAGES.map(({ title, summary }) => [actorLabelToSlug(title), { tip: summary }])) })),
});
