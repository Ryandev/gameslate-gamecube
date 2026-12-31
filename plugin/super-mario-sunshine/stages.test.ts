import { describe, expect, it } from 'vitest';
import { AREA, episodesIn, episodesOf, findPlace, isWayIn, placeOfWay, PLACES } from './stages.js';

describe('the places', () => {
    it('SUNSHINE-01: has each once, drawn in an episode it is played in', () => {
        expect(new Set(PLACES.map(p => p.id)).size).toBe(PLACES.length);
        expect(PLACES.filter(p => !episodesIn(p, p.drawn + 1).includes(p.drawn))).toEqual([]);
    });

    it('SUNSHINE-02: tells the plaza under water from the plaza, by its episode', () => {
        expect([findPlace(1, 0)?.id, findPlace(1, 9)?.id]).toEqual(['delfino-plaza', 'delfino-plaza-flooded']);
        expect(findPlace(15, 0)).toBeUndefined();
    });

    it('knows the seven with episodes to choose, and one way into each area', () => {
        const chosen = PLACES.filter(p => episodesOf(p, 0) !== undefined);
        expect(chosen.map(p => p.area).filter(a => a === AREA.plaza || a === AREA.airstrip || a === AREA.corona)).toEqual([]);
        expect(new Set(chosen.map(p => p.area)).size).toBe(7);
        expect(PLACES.filter(isWayIn).map(p => p.area).sort()).toEqual(Object.values(AREA).sort());
        expect(PLACES.filter(p => p.secret && isWayIn(p)).map(p => p.id)).toEqual(['corona-mountain']);
    });

    it('SUNSHINE-05: an inside’s scenes are the course’s episodes they are played in, not their own numbers', () => {
        const [park, hotel, casino] = ['pinna-park', 'hotel-delfino', 'casino-delfino'].map(id => PLACES.find(p => p.id === id));
        if (!park || !hotel || !casino) throw new Error('an inside is missing');
        expect([episodesOf(park, 1), episodesOf(hotel, 2), episodesOf(casino, 1)]).toEqual([[2], [3, 4], [4]]);
    });

    it('SUNSHINE-06: reads where a way leads, with an episode or without', () => {
        expect(placeOfWay(3)?.id).toBe('ricco-harbor');
        /* one more than the stage, then the episode */
        expect(placeOfWay((7 + 1) * 0x100 + 2)?.id).toBe('hotel-delfino');
        expect(placeOfWay(12)).toBeUndefined();
        expect(() => placeOfWay(-1)).toThrow(/leads to -1/);
    });
});
