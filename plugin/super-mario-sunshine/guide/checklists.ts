import { guardNotNull, type CatalogueMission, type CollectibleEntry, type CollectibleSet, type Condition, type WalkthroughStep } from '@mabelguide/sdk';
import { flagSet, isTraded } from '../flags.js';
import { BLUE_COIN_LISTS, blueCoinsIn, FOUND, shinesIn } from '../found.js';
import { ICON } from '../icons.js';
import { sinceBoathouse, sinceIn } from './conditions.js';
import { sideMissions } from './missions.js';
import { walkthrough } from './walkthrough.js';

/*
 * What each count in Items opens: every Shine Sprite and every blue coin of a place, with what is
 * left. The Shine Sprites' rows say what the guide says; the blue coins' come from the player's disc.
 */

type Row = Omit<CollectibleEntry, 'id' | 'collectedBy'>;
const keyOf = (c: Condition | undefined): string => JSON.stringify(c);
const ofStep = (s: WalkthroughStep): Row => ({ name: s.title, where: s.text, ...(s.locationId ? { locationId: s.locationId } : {}), ...(s.pinId ? { pinId: s.pinId } : {}), ...(s.revealWhen ? { revealWhen: s.revealWhen } : {}) });
const ofMission = (m: CatalogueMission): Row => {
    const pin = m.pins?.[0];
    return { name: m.title, ...(m.detail ? { where: m.detail } : {}), ...(pin ? { locationId: pin.locationId, pinId: pin.pinId } : {}), ...(m.revealWhen ? { revealWhen: m.revealWhen } : {}) };
};
const TOLD: ReadonlyMap<string, Row> = new Map([...walkthrough.chapters.flatMap(c => c.steps).map((s): [string, Row] => [keyOf(s.done), ofStep(s)]), ...sideMissions.map((m): [string, Row] => [keyOf(m.done), ofMission(m)])]);
const FOR_BLUE_COINS: Row = { name: 'For ten blue coins', where: 'From the raccoons in the plaza’s boathouse.', revealWhen: sinceBoathouse };

function shineRow(no: number): CollectibleEntry {
    const row = isTraded(no) ? FOR_BLUE_COINS : TOLD.get(keyOf(flagSet(no)));
    guardNotNull(row, () => `the guide tells nothing of Shine Sprite ${no}`);
    return { id: `shine_${no}`, ...row, collectedBy: flagSet(no) };
}

export const checklists: readonly CollectibleSet[] = FOUND.flatMap(({ id, name, area, shines }): CollectibleSet[] => [
    /* the noun isn't the pins' label: the chat offers a question for each list that shares one with a pin near him */
    { id: `list_${shinesIn(id)}`, title: `Shine Sprites: ${name}`, noun: `${name} Shine Sprite`, icon: ICON.shine, counter: shinesIn(id), revealWhen: sinceIn(area), entries: [...shines].sort((a, b) => Number(isTraded(a)) - Number(isTraded(b)) || a - b).map(shineRow) },
    { id: `list_${blueCoinsIn(id)}`, title: `Blue Coins: ${name}`, noun: `${name} Blue Coin`, icon: ICON.blueCoin, counter: blueCoinsIn(id), revealWhen: sinceIn(area), localSource: { file: `notes/${BLUE_COIN_LISTS}.json`, key: id } },
]);
