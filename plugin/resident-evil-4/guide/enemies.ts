import { ActorNotesFileSchema, actorLabelToSlug, type ActorFacts, type ActorNotesReference, type AssetOutput, type Condition } from '@mabelguide/sdk';
import { BOSSES, isBeaten } from '../bosses.js';
import { FOES, knownWhen, type FoeId, type Stage } from '../foes.js';
import { anyIn, beenIn, FROM_THE_START } from '../marks.js';
import { roomId, ROOMS, stageOf } from '../rooms.js';

/*
 * The enemies in Ref, and the card one opens on the Map. Each is told once it has been met, or stands
 * before him. Their pictures are the player's own disc's, so the cards are made with the maps.
 */

export const ENEMY_NOTES = 'enemies';

/**
 * Whether the Map marks an enemy with its picture, in place of a plain red mark. The Map looks for a picture
 * named as the enemy's own entry is, and a card for the one the entry names: with two names it finds none.
 * Turning it takes new pictures: build the maps again.
 */
export const PICTURES_ON_THE_MAP = false;
export const pictureId = (name: string): string => (PICTURES_ON_THE_MAP ? actorLabelToSlug(name) : `card_${actorLabelToSlug(name)}`);

const STAGES: readonly { readonly id: Stage; readonly label: string; readonly no: number; readonly first: number }[] = [
    { id: 'village', label: 'The village', no: 1, first: 0x100 },
    { id: 'castle', label: 'The castle', no: 2, first: 0x200 },
    { id: 'island', label: 'The island', no: 3, first: 0x300 },
];

export const ENEMIES: ActorNotesReference = {
    id: ENEMY_NOTES,
    title: 'Enemies',
    intro: 'How each is beaten. Each is told once you’ve met it.',
    filters: [
        {
            id: 'place',
            label: 'Place',
            startsOnHere: true,
            choices: STAGES.map(s => ({
                id: s.id,
                label: s.label,
                locationIds: ROOMS.filter(r => stageOf(r.no) === s.no).map(r => roomId(r.no)),
                revealWhen: s.id === 'village' ? FROM_THE_START : beenIn(s.first),
            })),
        },
        {
            id: 'kind',
            label: 'Kind',
            choices: [
                { id: 'common', label: 'Common' },
                { id: 'dangerous', label: 'Dangerous' },
                { id: 'boss', label: 'Bosses' },
            ],
        },
    ],
};

/** It has been met, is before him, or was beaten. */
export const toldWhen = (foe: FoeId): Condition => anyIn([knownWhen(foe), ...BOSSES.filter(b => b.foe === foe).map(isBeaten)]);
export const ANY_FOE_MET: Condition = anyIn(FOES.map(f => toldWhen(f.id)));

export const enemyFacts = (): Record<string, ActorFacts> =>
    Object.fromEntries(
        FOES.map(f => {
            const slug = actorLabelToSlug(f.name);
            return [slug, { name: f.name, picture: pictureId(f.name), seenWhen: toldWhen(f.id), weakTo: [f.weak], tip: f.tip, filters: { place: [...f.stages], kind: [f.sort] } }];
        }),
    );

export const buildEnemyNotes = (): AssetOutput => ({ kind: 'notes', id: ENEMY_NOTES, json: JSON.stringify(ActorNotesFileSchema.parse({ actors: enemyFacts() })) });
