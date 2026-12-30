import { ActorNotesFileSchema, actorLabelToSlug, type ActorFacts, type AssetOutput } from '@mabelguide/sdk';
import { foeFilters, foeMet, foeOrder, foeWhere, inAFile } from '../guide/enemy-filters.js';
import { TWW_FOES, type TwwFoe } from '../guide/foes.js';
import { enemyPictureId, TWW_ENEMIES_PICTURES } from '../ref-pictures.js';
import { TWW_TOKENS_NOT_DRAWN } from './token-models.js';

/*
 * The pack's own words on each enemy, as one more part of a build: the app reads an enemy's card, on the Map and in the
 * Manual, from a built file (the catalogue's `actorNotes`). Nothing in it is from the disc.
 */
export const FOE_NOTES = 'foes';

/** The enemy's own still, or its Map token where it has none. */
function pictureOf(name: string): string | undefined {
    if (Object.hasOwn(TWW_ENEMIES_PICTURES, name)) return enemyPictureId(name);
    return TWW_TOKENS_NOT_DRAWN.has(name) ? undefined : actorLabelToSlug(name);
}

function factsOf(name: string, foe: TwwFoe): ActorFacts {
    if (foe.leftOut !== undefined) return { tip: foe.tip };
    const picture = pictureOf(name);
    return {
        name,
        ...(picture === undefined ? {} : { picture }),
        seenWhen: inAFile(foeMet(name, foe)),
        where: [foeWhere(foe)],
        filters: foeFilters(foe),
        tip: foe.tip,
    };
}

/** Each enemy's card, by the key the app makes from its name, in the list's order. */
export function foeFacts(): Record<string, ActorFacts> {
    const inOrder = Object.entries(TWW_FOES).sort(([, a], [, b]) => foeOrder(a) - foeOrder(b));
    return Object.fromEntries(inOrder.map(([name, foe]) => [actorLabelToSlug(name), factsOf(name, foe)]));
}

export const buildFoeNotes = (): AssetOutput => ({
    kind: 'notes',
    id: FOE_NOTES,
    json: JSON.stringify(ActorNotesFileSchema.parse({ actors: foeFacts() })),
});
