import fs from 'node:fs';
import path from 'node:path';
import type { RecordedCount } from '@mabelguide/sdk';
import { builtWorld, ofMaps, ofStates, type CountedGame } from '../../metroid/fixtures/counted.js';
import { CREATURES } from '../guide/creatures.js';
import { catalogue } from '../pack.js';
import { readPrimeRaw } from '../source.js';
import { levelsNamed, readRoomPlaces } from '../tools/area-map.js';
import { primeExtractor } from '../tools/assets.js';
import { openPrimePak } from '../tools/pak.js';
import { LISTED_ROOMS, PRIME_WORLDS } from '../worlds.js';
import { discInput, openDisc } from './disc.js';
import { fakePrimeMemory } from './fake-prime.js';

/* What support.json counts of Metroid Prime, beside what the pack itself lists. */
export const COUNTED: CountedGame = {
    catalogue,
    creatures: CREATURES,
    drawings: PRIME_WORLDS.flatMap(w => levelsNamed(w).map(l => ({ world: w.name, floor: l.name }))),
    inLevels: PRIME_WORLDS.flatMap(w => (typeof w.levels === 'number' ? [] : [w.name])),
    lists: ['Energy Tanks', 'Missile Expansions', 'Power Bomb Expansions', 'Chozo Artifacts', 'Log book', 'Rooms'],
    numbers: ['Energy', 'Energy Tanks', 'Missiles', 'Power Bombs', 'Chozo Artifacts', 'Scans'],
    spots: { marked: ['Save Stations', 'Map Stations', 'Missile Stations'], not: [] },
    given: ['power-beam', 'scan-visor', 'combat-visor', 'power-suit'],
    cast: ['Samus Aran', 'The Chozo', 'The Space Pirates'],
    onScreen: ['Energy and tanks', 'Missiles', 'How near danger is', 'The small map', 'The beams', 'The visors', 'The aim', 'The energy of a boss'],
    moves: [
        'Jump', 'Second jump', 'Lock on', 'Dash to the side', 'Look about', 'Scan', 'Charged shot', 'Missile', 'Super Missile', 'Wavebuster', 'Ice Spreader', 'Flamethrower',
        'Change beam', 'Change visor', 'Morph Ball', 'Bomb', 'Jump off a bomb', 'Boost', 'Climb a track', 'Power Bomb', 'Swing on a hook',
    ],
    obstacles: [
        'Coloured doors', 'Shields on doors', 'Doors with no power', 'Bomb slots', 'Low tunnels', 'Half-pipes', 'Spinners', 'Magnetic tracks', 'Hooks to swing on', 'Heat', 'Deep water',
        'Weak walls and floors', 'Rubble for a Power Bomb', 'Worn statues', 'Ice', 'Platforms nobody sees', 'Phazon',
    ],
};

/** What the player's own disc settles: every world built as Build does. */
export function ofDisc(): Record<string, RecordedCount> {
    const disc = openDisc();
    const hidden = PRIME_WORLDS.flatMap(w => readRoomPlaces(openPrimePak(disc.open(w.pak)), w)).filter(r => !r.shownByStation).length;
    const worlds = PRIME_WORLDS.map(w => builtWorld(w.name, primeExtractor().buildAsset(`map.${w.id}`, [discInput()])));
    const rooms = PRIME_WORLDS.reduce((sum, w) => sum + w.rooms, 0);
    return ofMaps(worlds, { rooms, listed: LISTED_ROOMS, unlisted: 'Space Pirate Frigate', hidden });
}

/** What the recorded states of a folder settle. */
export function ofDumps(dir: string): Record<string, RecordedCount> {
    const seen = fs.readdirSync(dir).flatMap(name => {
        const raw = name.endsWith('.bin') ? readPrimeRaw(fakePrimeMemory(new Uint8Array(fs.readFileSync(path.join(dir, name))))) : null;
        return raw === null || raw === 'no-game' || raw.play === null ? [] : PRIME_WORLDS.filter(w => w.mlvl === raw.mlvl).map(w => w.name);
    });
    return ofStates(PRIME_WORLDS.map(w => w.name), new Set(seen));
}
