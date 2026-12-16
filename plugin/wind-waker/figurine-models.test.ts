import { describe, expect, it } from 'vitest';
import { figurineModel, TWW_FIGURINES_FRAMED_WHOLE, TWW_FIGURINES_NOT_DRAWN } from './figurine-models.js';
import { TWW_FIGURINE_COUNT, TWW_FIGURINES } from './figurines.js';

describe('each figurine’s model', () => {
    /* each run's first and last figurine, and the three named otherwise (d_a_obj_figure.cpp's
     * l_figure_dat_tbl, through the GZLE01 Figure*.h resource ids) */
    it.each([
        [0x00, 'Figure0', 'vf_000.bdl'],
        [0x0d, 'Figure0', 'vf_013.bdl'],
        [0x0e, 'Figure1', 'vf_014.bdl'],
        [0x10, 'Figure1', 'vf_016a.bdl'],
        [0x12, 'Figure1', 'vf_018a.bdl'],
        [0x28, 'Figure1', 'vf_040.bdl'],
        [0x29, 'Figure2a', 'vf_041.bdl'],
        [0x3c, 'Figure2a', 'vf_060.bdl'],
        [0x3d, 'Figure2b', 'vf_061.bdl'],
        [0x40, 'Figure2b', 'vf_064s.bdl'],
        [0x41, 'Figure3', 'vf_065.bdl'],
        [0x52, 'Figure3', 'vf_082.bdl'],
        [0x53, 'Figure4', 'vf_083.bdl'],
        [0x60, 'Figure4', 'vf_096.bdl'],
        [0x61, 'Figure5', 'vf_097.bdl'],
        [0x73, 'Figure5', 'vf_115.bdl'],
        [0x74, 'Figure6a', 'vf_116.bdl'],
        [0x7b, 'Figure6a', 'vf_123.bdl'],
        [0x7c, 'Figure6b', 'vf_124.bdl'],
        [0x80, 'Figure6b', 'vf_128.bdl'],
        [0x81, 'Figure6c', 'vf_129.bdl'],
        [0x85, 'Figure6c', 'vf_133.bdl'],
    ])('TWW-39: figurine %i stands as %s’s %s', (no, arc, model) => expect(figurineModel(no)).toEqual({ arc, model }));

    it('TWW-39: gives every figurine a model of its own', () => {
        const models = TWW_FIGURINES.map(f => figurineModel(f.no));
        expect(new Set(models.map(m => `${m.arc}/${m.model}`)).size).toBe(TWW_FIGURINE_COUNT);
    });

    it.each([-1, TWW_FIGURINE_COUNT, 1.5])('refuses %d, which is no figurine', no => expect(() => figurineModel(no)).toThrow(/no figurine/));

    const names = (nos: Iterable<number>) => [...nos].map(no => TWW_FIGURINES.find(f => f.no === no)?.name);

    it('TWW-39: leaves out the three the README names, and only them', () =>
        expect(names(TWW_FIGURINES_NOT_DRAWN.keys())).toEqual(['Queen of Fairies', 'Link & the King of Red Lions', 'Puppet Ganon']));

    it('TWW-39: draws whole the three whose prop stands over their head, none of them left out', () => {
        expect(names(TWW_FIGURINES_FRAMED_WHOLE.keys())).toEqual(['Sue-Belle', 'Sturgeon', 'Makar']);
        for (const no of TWW_FIGURINES_FRAMED_WHOLE.keys()) expect(TWW_FIGURINES_NOT_DRAWN.has(no)).toBe(false);
    });
});
