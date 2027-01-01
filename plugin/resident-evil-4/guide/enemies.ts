import { actorLabelToSlug, guardNotNull, type ActorFacts, type ActorNotesFile, type ActorNotesReference, type AssetOutput, type Condition } from '@mabelguide/sdk';
import { cardPicture } from '../../gamecube/rim.js';
import { BOSSES, isBeaten } from '../bosses.js';
import { FOES, knownWhen, type Foe, type FoeId, type Stage } from '../foes.js';
import { anyIn, beenIn, FROM_THE_START } from '../marks.js';
import { roomId, ROOMS, stageOf } from '../rooms.js';

/*
 * The enemies in Ref, and the card one opens on the Map. Each is told once it has been met, or stands
 * before him. Their pictures are the player's own disc's, so the cards are made with the maps.
 */

export const ENEMY_NOTES = 'enemies';

/** Those as dark as the ground of their mark (`isDark`, held by `tools/disc.test.ts`). */
export const DARK: readonly string[] = ['Village Ganado', 'Castle Ganado', 'Garrador', 'Ramon Salazar', 'Osmund Saddler'];
/** The picture on its card. */
export const pictureId = (name: string): string => cardPicture(name, DARK);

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

const FIRST_MET: Readonly<Record<Stage, string>> = { village: 'First met in the village.', castle: 'First met in the castle.', island: 'First met on the island.' };
/* one he has met tells of nothing to come: the first place only, and a boss by its room */
function whereMet({ id, stages }: Foe): string {
    const fight = BOSSES.find(b => b.foe === id);
    const room = ROOMS.find(r => r.no === fight?.room);
    if (room) return room.name;
    const [stage] = stages;
    guardNotNull(stage, () => `${id} is met nowhere`);
    return FIRST_MET[stage];
}

export const enemyFacts = (): Record<string, ActorFacts> =>
    Object.fromEntries(
        FOES.map(f => {
            const slug = actorLabelToSlug(f.name);
            return [slug, { name: f.name, picture: pictureId(f.name), seenWhen: toldWhen(f.id), weakTo: [f.weak], tip: f.tip, where: [whereMet(f)], filters: { place: [...f.stages], kind: [f.sort] } }];
        }),
    );

export const buildEnemyNotes = (): AssetOutput => ({ kind: 'notes', id: ENEMY_NOTES, json: JSON.stringify({ actors: enemyFacts() } satisfies ActorNotesFile) });
