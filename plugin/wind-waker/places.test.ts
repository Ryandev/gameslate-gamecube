import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { getPlace, mapRoomId, placeId, stagesSharingPlace, TWW_PLACES } from './places.js';
import { TWW_SEA_ROOMS, TWW_STAGES } from './stages.js';

const registry = z
    .object({ gameId: z.literal('wind-waker'), locations: z.record(z.object({ name: z.string() })) })
    .parse(
        JSON.parse(
            fs.readFileSync(
                new URL('../registry/games/wind-waker/manifest.json', import.meta.url),
                'utf8',
            ),
        ),
    );

describe('places', () => {
    it('TWW-01: the registry lists exactly the places the pack reports, with their names', () =>
        expect(registry.locations).toEqual(
            Object.fromEntries([...TWW_PLACES.values()].map(p => [p.id, { name: p.name }])),
        ));

    it('every stage and sea room resolves to a listed place', () => {
        for (const stage of Object.keys(TWW_STAGES))
            expect(TWW_PLACES.has(getPlace(stage, 0).id)).toBe(true);
        TWW_SEA_ROOMS.forEach((_, i) =>
            expect(TWW_PLACES.has(getPlace('sea', i + 1).id)).toBe(true),
        );
    });

    it('has the 49 sea sectors (dIslandRoomNo_e)', () => {
        expect(TWW_SEA_ROOMS).toHaveLength(49);
        expect(getPlace('sea', 44).name).toBe('Outset Island');
        expect(getPlace('sea', 1).name).toBe('Forsaken Fortress Sector');
        expect(getPlace('sea', 49).name).toBe('Five-Star Isles');
    });

    it('does not take an inherited key for a stage', () =>
        expect(() => getPlace('toString', 0)).toThrow(/no place/));

    it('TWW-14: only the Savage Labyrinth is several stages, in the table order', () => {
        const shared = new Set(Object.keys(TWW_STAGES).flatMap(s => stagesSharingPlace(s)));
        expect([...shared]).toEqual(['Cave09', 'Cave10', 'Cave11']);
        expect(stagesSharingPlace('LinkRM')).toEqual([]);
        expect(stagesSharingPlace('sea')).toEqual([]);
    });

    it.each(['Nope', 'toString'])('throws on stage %s: the table lacks it', stage =>
        expect(() => stagesSharingPlace(stage)).toThrow(/is in no place/));

    it("TWW-14: a shared place's parts number their rooms apart, a lone stage keeps the game's", () => {
        expect([mapRoomId('Cave09', 0), mapRoomId('Cave10', 20), mapRoomId('Cave11', 99)]).toEqual([100, 220, 399]);
        expect(mapRoomId('LinkRM', 1)).toBe(1);
        expect(mapRoomId('sea', 44)).toBe(44);
    });

    it.each([-1, 100, 1.5])('throws on Labyrinth room %s: outside the stride', room =>
        expect(() => mapRoomId('Cave10', room)).toThrow(/outside 0\.\.99/));

    it.each([
        ["Link's House", 'links-house'],
        ['Forsaken Fortress Tower (2nd visit)', 'forsaken-fortress-tower-2nd-visit'],
        ['Ganon\'s Tower - Rooftop', 'ganons-tower-rooftop'],
    ])('names %s %s', (name, id) => expect(placeId(name)).toBe(id));
});
