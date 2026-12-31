import type { PluginAssetsModule } from '@mabelguide/sdk/plugin';
import { prime2Extractor } from './metroid-prime-2/tools/assets.js';
import { primeExtractor } from './metroid-prime/tools/assets.js';
import { re4Extractor } from './resident-evil-4/tools/assets.js';
import { sunshineExtractor } from './super-mario-sunshine/tools/assets.js';
import { ttydExtractor } from './paper-mario-ttyd/tools/assets.js';
import { pikminExtractor } from './pikmin/tools/assets.js';
import { pikmin2Extractor } from './pikmin-2/tools/assets.js';
import { twwExtractor } from './wind-waker/tools/assets.js';

/* What the cog's extraction jobs build from the player's own disc images: each game's maps. */
const plugin: PluginAssetsModule = {
    id: 'gamecube',
    extractors: new Map([
        ['wind-waker', twwExtractor],
        ['metroid-prime', primeExtractor],
        ['metroid-prime-2', prime2Extractor],
        ['resident-evil-4', re4Extractor],
        ['super-mario-sunshine', sunshineExtractor],
        ['paper-mario-ttyd', ttydExtractor],
        ['pikmin', pikminExtractor],
        ['pikmin-2', pikmin2Extractor],
    ]),
};
export default plugin;
