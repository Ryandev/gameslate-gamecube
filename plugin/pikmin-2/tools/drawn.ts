import type { AssetOutput } from '@mabelguide/sdk';
import { decodeBti } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { getArchiveFile, readArchive } from '../../gamecube/rarc.js';
import { drawCreature } from '../../super-mario-sunshine/tools/creature-pictures.js';
import { BERRY_ICON, LOGO, SCREEN } from '../icons.js';
import { output } from './pictures.js';
import { drawScreen, SCREEN_ARCHIVE } from './screen.js';

/* What the disc has no small picture of, put together from its parts; and the logo. */

const TITLES = 'user/Yamashita/arc/demoMovieLogo_us.szs';
const PLANT = 'user/Kando/objects/plants/arc.szs';

export const buildDrawn = (disc: GcDisc): AssetOutput[] => [
    output(BERRY_ICON, 'icon', drawCreature(readArchive(disc.read(PLANT)), { model: 'model' })),
    output(LOGO, 'icon', decodeBti(getArchiveFile(readArchive(disc.read(TITLES)), 'timg/pikmin2_logo.bti'))),
    output(SCREEN, 'icon', drawScreen(readArchive(disc.read(SCREEN_ARCHIVE)))),
];
