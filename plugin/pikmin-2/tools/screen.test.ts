import { expect, it } from 'vitest';
import { ON_SCREEN } from '../guide/screen.js';
import { LOGO, SCREEN } from '../icons.js';
import { pikmin2Pack } from '../pack.js';

it('PIKTWO-85: every part of the picture has its number, and none is one the story gives later', () => {
    const { callouts, picture } = ON_SCREEN.kind === 'onScreen' ? ON_SCREEN : expect.fail();
    expect(picture).toBe(SCREEN);
    expect(callouts.filter(c => !c.at)).toEqual([]);
    expect(callouts.map(c => `${c.label} ${c.text}`).join(' ')).not.toMatch(/spray|gauge|needle|purple|white/i);
});

it('PIKTWO-87: the logo is the one Build makes', () => {
    expect(pikmin2Pack.theme?.logo).toBe(LOGO);
});
