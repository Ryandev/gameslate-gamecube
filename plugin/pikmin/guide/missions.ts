import type { CatalogueMission } from '@mabelguide/sdk';
import { hasBeen, isOpen } from '../flags.js';
import { hasPart, partMoved, PARTS, partSeen, unseenPin } from '../parts.js';
import { AREAS } from '../stages.js';
import { bringLine, CAN_DO_WITHOUT, howLine, PART_NOTES, unseenTitle, type PartNotes } from './part-notes.js';

/*
 * The parts the ship can do without, under the area each lies in, once he has been there; the ones
 * it needs are the walkthrough's. A part is told by its
 * place until he has seen it, by its name from then on, and with a word more while it lies half
 * way: three rows of which one is there. In what order, and on which day, is the player's own.
 */

const MOVED = 'It lies where it was dropped or put down: the Map shows it while you are there.';

function rows(notes: PartNotes): CatalogueMission[] {
    const { id, area, where, home } = notes;
    const detail = CAN_DO_WITHOUT + howLine(notes);
    const part = PARTS.find(p => p.id === id);
    const section = AREAS.find(a => a.id === area)?.name;
    if (!part?.optional || section === undefined) return [];
    const been = hasBeen(area);
    const shared = { group: 'side' as const, section, needsText: bringLine(notes), done: hasPart(id) };
    return [
        { id: `${id}_unseen`, title: unseenTitle(where), ...shared, revealWhen: been, detail, when: { all: [been, { not: partSeen(id) }, { not: partMoved(id) }] }, pins: [{ locationId: area, pinId: unseenPin(id) }] },
        { id, title: part.name, ...shared, revealWhen: partSeen(id), where, detail, when: { all: [been, partSeen(id), { not: partMoved(id) }] }, pins: [{ locationId: area, pinId: id }] },
        { id: `${id}_moved`, title: part.name, ...shared, revealWhen: partSeen(id), detail: CAN_DO_WITHOUT + (home === undefined ? MOVED : `${MOVED} ${home}`), when: { all: [been, partMoved(id)] } },
    ];
}

export const missions: readonly CatalogueMission[] = PART_NOTES.flatMap(rows);
export const missionSections = AREAS.filter(a => missions.some(m => m.section === a.name)).map(a => ({ section: a.name, revealWhen: isOpen(a.id) }));
