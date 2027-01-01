import fs from 'node:fs';
import path from 'node:path';
import type { RecordedCount } from '@mabelguide/sdk';
import { builtWorld, ofMaps, ofStates, type CountedGame } from '../../metroid/fixtures/counted.js';
import { CREATURES } from '../guide/creatures.js';
import { catalogue } from '../pack.js';
import { readPrime2Raw } from '../source.js';
import { floorsNamed, readRooms } from '../tools/area-map.js';
import { prime2Extractor } from '../tools/assets.js';
import { openPrime2Pak } from '../tools/world-files.js';
import { LISTED_ROOMS, PRIME2_WORLDS } from '../worlds.js';
import { discInput, openDisc } from './disc.js';
import { fakePrime2Memory } from './fake-prime2.js';

/* What support.json counts of Metroid Prime 2, beside what the pack itself lists. */
export const COUNTED: CountedGame = {
    catalogue,
    creatures: CREATURES,
    drawings: PRIME2_WORLDS.flatMap(w => floorsNamed(w).map(f => ({ world: w.name, floor: f.name }))),
    inLevels: [],
    lists: ['Energy Tanks', 'Missile Expansions', 'Power Bomb Expansions', 'Beam Ammo Expansions', 'Dark temple keys', 'Sky Temple Keys', 'Log book', 'Rooms'],
    numbers: ['Energy', 'Energy Tanks', 'Missiles', 'Dark ammo', 'Light ammo', 'Power Bombs', 'Keys', 'Scans'],
    spots: { marked: ['Save Stations', 'Map Stations', 'Ammo Stations'], not: ['The crystals and lights that make safe air on the dark side'] },
    given: [
        'power-beam', 'charge-beam', 'combat-visor', 'scan-visor', 'varia-suit', 'morph-ball', 'light-suit', 'violet-translator', 'amber-translator', 'emerald-translator', 'cobalt-translator',
        'energy-transfer-module',
    ],
    cast: ['Samus Aran', 'U-Mos', 'The Luminoth', 'The Ing', 'The marines', 'The Space Pirates', 'Dark Samus'],
    onScreen: ['Energy and tanks', 'Missiles', 'Ammo of the two beams', 'How near danger is', 'The small map', 'The beams', 'The visors', 'The aim', 'The energy of a boss'],
    moves: [
        'Jump', 'Second jump', 'Lock on', 'Dash to the side', 'Look about', 'Scan', 'Charged shot', 'Missile', 'Five missiles at once', 'Super Missile', 'Darkburst', 'Sunburst', 'Sonic Boom',
        'Change beam', 'Change visor', 'Morph Ball', 'Bomb', 'Jump off a bomb', 'Boost', 'Climb a track', 'Power Bomb', 'Swing on a hook', 'Rise through water', 'Screw Attack', 'Jump from wall to wall',
    ],
    obstacles: [
        'Coloured doors', 'Shields on doors', 'Translator gates', 'Portals to wake', 'The air of the dark side', 'Dark water', 'Bomb slots', 'Low tunnels', 'Half-pipes', 'Wheels to turn', 'Magnetic tracks',
        'Hooks to swing on', 'Deep water', 'Weak walls and floors', 'Rubble for a Power Bomb', 'Locks made of sound', 'Locks that come five at a time', 'Platforms nobody sees', 'Gaps for the Screw Attack',
    ],
};

/** What the player's own disc settles: every world built as Build does. */
export function ofDisc(): Record<string, RecordedCount> {
    const disc = openDisc();
    const rooms = PRIME2_WORLDS.flatMap(w => readRooms(openPrime2Pak(disc.open(w.pak)), w));
    const worlds = PRIME2_WORLDS.map(w => builtWorld(w.name, prime2Extractor().buildAsset(`map.${w.id}`, [discInput()])));
    return ofMaps(worlds, { rooms: LISTED_ROOMS, listed: LISTED_ROOMS, unlisted: '', hidden: rooms.filter(r => !r.shownByStation).length });
}

/** What the recorded states of a folder settle. */
export function ofDumps(dir: string): Record<string, RecordedCount> {
    const seen = fs.readdirSync(dir).flatMap(name => {
        const raw = name.endsWith('.bin') ? readPrime2Raw(fakePrime2Memory(new Uint8Array(fs.readFileSync(path.join(dir, name))))) : null;
        return raw === null || raw === 'no-game' || raw.play === null ? [] : PRIME2_WORLDS.filter(w => w.mlvl === raw.mlvl).map(w => w.name);
    });
    return ofStates(PRIME2_WORLDS.map(w => w.name), new Set(seen));
}
