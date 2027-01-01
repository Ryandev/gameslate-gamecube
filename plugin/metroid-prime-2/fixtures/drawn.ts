import {
    cellViewFor,
    createEvaluationContext,
    evaluate,
    getMissionStatus,
    isFloorWithheld,
    isMissionAvailable,
    isPinHidden,
    namesMatcher,
    spoilerView,
    unseenNames,
    walkthroughReach,
    type Condition,
    type ConditionResult,
    type GameState,
    type LocationMeta,
    type MapLandmark,
    type MapLayer,
    type SpoilerLevel,
} from '@mabelguide/sdk';
import { prime2Pack } from '../pack.js';

/*
 * Every word the app draws of a state at a spoiler level, by the sdk's own rules: the Items tab, the
 * steps of Next and Missions, the quests, the lists' titles, and the floors, rooms' pins and tips of
 * the maps it is given. What the core masks by itself (a pin or a tip that names a thing not held)
 * is masked here too.
 */
export type BuiltMaps = Readonly<Record<string, LocationMeta>>;
export interface Drawn {
    readonly where: string;
    readonly text: string;
}
const { catalogue } = prime2Pack;

export function drawnText(state: GameState, level: Exclude<SpoilerLevel, 'all'>, maps: BuiltMaps): Drawn[] {
    const ctx = createEvaluationContext(catalogue, state);
    const holds = (c: Condition | undefined): ConditionResult | undefined => c && evaluate(c, state, ctx);
    const view = (found: ConditionResult | 'none', safe: ConditionResult | undefined, kind: 'find' | 'title') => spoilerView(level, { found, kind, ...(safe ? { safe } : {}) });
    const told = (c: Condition | undefined) => c === undefined || holds(c) === 'met';
    const unseen = namesMatcher(unseenNames({ catalogue, state, ctx, level, isRevealed: () => false, unvisitedAreas: [] }));
    const out: Drawn[] = [];
    const say = (where: string, ...texts: ReadonlyArray<string | undefined>) => out.push(...texts.flatMap(text => (text === undefined ? [] : [{ where, text }])));

    for (const i of catalogue.items) if (view(evaluate({ has: i.id }, state, ctx), holds(i.revealWhen), 'find') === 'shown') say(`item ${i.id}`, i.label);
    /* a held item's page is drawn whole, whatever it names */
    for (const e of catalogue.itemGuide ?? []) if (e.item !== undefined && evaluate({ has: e.item }, state, ctx) === 'met') say(`page ${e.id}`, e.summary, e.where, ...(e.uses ?? []));
    for (const c of catalogue.counters) if (told(c.revealWhen)) say(`counter ${c.id}`, c.label);
    for (const l of catalogue.inventoryLayouts) if (told(l.revealWhen)) say(`layout ${l.id}`, l.title);
    for (const s of catalogue.collectibles) if (told(s.revealWhen)) say(`list ${s.id}`, s.title);
    for (const m of catalogue.missions) {
        if (!told(m.when) || !isMissionAvailable(m, state, ctx)) continue;
        if (view(getMissionStatus(m, state, ctx) === 'done' ? 'met' : 'unmet', holds(m.revealWhen), 'title') === 'shown') say(`quest ${m.id}`, m.title, m.detail, m.where, m.section);
    }
    const { walkthrough } = catalogue;
    if (walkthrough) {
        const reach = walkthroughReach(walkthrough, state, ctx);
        for (const chapter of walkthrough.chapters) {
            if (view(reach.chapter(chapter.id), holds(chapter.revealWhen), 'title') === 'shown') say(`chapter ${chapter.id}`, chapter.title);
            for (const s of chapter.steps) if (view(reach.step(s.id), holds(s.revealWhen), 'title') === 'shown') say(`step ${s.id}`, s.title, s.text);
        }
    }
    const sayPin = (at: string, layer: MapLayer, pin: MapLandmark) => {
        if (pin.kind === 'calibration' || cellViewFor(layer, state, level)(pin.cell) !== 'shown') return;
        if (pin.goal && !pin.goal.always) return;
        if (isPinHidden({ id: pin.id, label: pin.label, ...(pin.hiddenWhen ? { hiddenWhen: pin.hiddenWhen } : {}) }, catalogue.pinRules, state)) return;
        const found = pin.collectedBy ? evaluate(pin.collectedBy, state, ctx) : 'none';
        if (found !== 'met' && unseen(pin.label)) return;
        say(`${at} pin ${pin.id}`, pin.label);
        if (told(pin.contextRevealWhen) && !(pin.context !== undefined && unseen(pin.context))) say(`${at} tip ${pin.id}`, pin.context);
    };
    for (const [id, { name, reachedWhen, map }] of Object.entries(maps)) {
        if (reachedWhen === undefined || holds(reachedWhen) !== 'met') continue;
        say(`world ${id}`, name);
        for (const layer of map?.layers ?? []) {
            if (isFloorWithheld(level, layer, state, ctx)) continue;
            say(`floor ${layer.id}`, layer.name, ...(layer.levels ?? []));
            for (const pin of layer.landmarks) sayPin(layer.id, layer, pin);
        }
    }
    return out;
}
