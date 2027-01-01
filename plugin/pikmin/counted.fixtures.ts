import { actorLabelToSlug, HintGraphSchema, type HintGraph } from '@mabelguide/sdk';
import { ofMaps, ofMoments, ofPack, share, stepsOf, written, type Built, type Counts, type Step } from '../gamecube/fixtures/counted.js';
import hintFile from '../registry/games/pikmin/hints.json';
import { CREATURE_PAGES, creatureFacts } from './guide/creature-notes.js';
import { bringLine, PART_NOTES } from './guide/part-notes.js';
import { SURPRISES } from './met.js';
import { pikminPack } from './pack.js';
import { PARTS } from './parts.js';
import { pikminState, type PikminRaw } from './source.js';
import { AREAS } from './stages.js';

/* How many of how many, for support.json: what is Pikmin's own. Tests only. */

const DISC_AREAS = 'The five areas of the disc';
const isSurprise = (id: string): boolean => SURPRISES.some(s => s.id === id);
const ORDINARY = CREATURE_PAGES.filter(p => !isSurprise(p.id));
/** Every ordinary kind, by the game's own name; two pages tell of two each. */
const KINDS = ORDINARY.flatMap(p => ('names' in p ? [...p.names] : [p.title]));
const titleOf = (id: string): string => CREATURE_PAGES.find(p => p.id === id)?.title ?? id;
const isNeeded = (part: string | undefined): boolean => PARTS.some(p => p.id === part && !p.optional);
const KINDS_FROM = 'The kinds the disc places in the five areas, those nobody expects counted apart';
const actors = creatureFacts();
const pageOf = (id: string) => pikminPack.catalogue.reference.find(r => r.id === id)?.entries ?? [];
const titles = (id: string): string[] => pageOf(id).map(e => e.title);

/* what Next says of a part is said of it in its area's chapter too: one hint is for both */
const names = (one: unknown, flag: string): boolean => JSON.stringify(one ?? null).includes(`"${flag}"`);
const isHintFor = ({ requires }: HintGraph['hints'][number], step: Step): boolean => {
    const wanted = requires?.flags ?? [];
    const next = stepsOf(pikminPack).find(s => wanted.every(flag => names(s, flag)));
    return next !== undefined && (next.id === step.id || JSON.stringify(next.done) === JSON.stringify(step.done));
};

export const ofThePack = (): Counts => ({
    ...ofPack(pikminPack, { actors, hints: HintGraphSchema.parse(hintFile), isHintFor }),
    'map.wholeMap': written(AREAS.map(a => a.name), [], DISC_AREAS),
    'map.everyArea': written(AREAS.map(a => a.name), [], DISC_AREAS),
    'map.enemyTips': share(KINDS, { has: name => actors[actorLabelToSlug(name)]?.tip !== undefined, name: name => name }),
    'map.bossTips': share(SURPRISES, { has: s => CREATURE_PAGES.some(p => p.id === s.id && p.how.length > 0), name: s => titleOf(s.id), from: 'The eight the game keeps back: its log has a page for each' }),
    'map.items': written(['Ship parts', 'Bomb rocks'], ['Pellets on their flowers'], 'The kinds of thing to carry or take up that the disc places in the areas'),
    'map.pointsOfInterest': written(['The ship', 'Onions', 'Walls', 'Bridges and ramps', 'Boxes to push'], [], 'The kinds of thing that stand still in an area on the disc and that he uses'),
    'items.counts': written(
        ['The day', 'What is left of the day', 'Ship parts', 'Pikmin outside', 'Pikmin in each Onion', 'Leaves, buds and flowers in each Onion'],
        ['Pikmin with him', 'Pikmin lost'],
        'The numbers on the game’s own screen, its screen of the area and its page at the end of a day',
    ),
    'items.vitals': written(['His health'], [], 'The circle beside his face, the one gauge of his own on the game’s screen'),
    'missions.main': { have: pikminPack.catalogue.walkthrough?.chapters.length ?? 0 },
    'missions.optionalBosses': share(SURPRISES.filter(s => !isNeeded(s.holds)), { has: s => s.holds !== undefined, name: s => titleOf(s.id), from: 'The eight the game keeps back, less those with a ship part he can’t fly without' }),
    'missions.requirements': share(PARTS, { has: ({ id }) => PART_NOTES.some(n => n.id === id && bringLine(n).length > 0), name: p => p.name, from: 'The weight of each ship part on the disc: every one needs Pikmin' }),
    'missions.collectibles': written(['Ship parts'], [], 'What the game counts of things to find'),
    'missions.results': written(['Parts and days', 'Pikmin alive at the end', 'Pikmin lost'], ['Challenge Mode’s best of each area'], 'The lists of best results on the memory card'),
    'ref.controls': written(pageOf('how_to_play').flatMap(e => e.rows ?? []).map(r => r.label ?? r.detail), [], 'The game’s own key settings and its page of the controls on the disc'),
    'ref.howToPlay': { have: pageOf('how_to_play').flatMap(e => e.notes ?? []).length + pageOf('colours').length },
    'ref.moves': written(titles('moves'), [], 'What the game’s own page of the controls lets one do'),
    'ref.people': written(titles('people'), [], 'Who is in the opening film and in Olimar’s own log'),
    'ref.waysOn': written(titles('way_on'), [], 'The kinds of wall, bridge and box the disc places, and the ground that kills'),
    'chat.knowsYourGame': written(['The place', 'His health', 'The next step'], []),
    'chat.suggestions': { have: pikminPack.catalogue.chips.length },
});

export const ofTheMaps = (built: Built): Counts => {
    const pins = built.places.flatMap(p => p.map?.layers ?? []).flatMap(l => l.landmarks).filter(p => p.category === 'parts' || p.category === 'bombs');
    /* a part has a mark for each state of it, and only the first says where it lies */
    const lying = pins.filter(p => p.label === 'Ship part' || p.category === 'bombs');
    return { ...ofMaps(pikminPack, built), 'map.clearsFound': share(lying, { has: p => p.collectedBy !== undefined, name: p => p.label }) };
};
export const ofTheMoments = (moments: readonly PikminRaw[], built: Pick<Built, 'places'>): Counts => ofMoments(moments.map(raw => pikminState(raw, 1)), built, { all: KINDS, from: KINDS_FROM });
