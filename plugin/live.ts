import type { PluginModule } from '@mabelguide/sdk/plugin';
import { prime2Pack } from './metroid-prime-2/pack.js';
import { prime2Source } from './metroid-prime-2/source.js';
import { primePack } from './metroid-prime/pack.js';
import { primeSource } from './metroid-prime/source.js';
import { re4Pack } from './resident-evil-4/pack.js';
import { re4Source } from './resident-evil-4/source.js';
import { sunshinePack } from './super-mario-sunshine/pack.js';
import { sunshineSource } from './super-mario-sunshine/source.js';
import { ttydPack } from './paper-mario-ttyd/pack.js';
import { ttydSource } from './paper-mario-ttyd/source.js';
import { pikminPack } from './pikmin/pack.js';
import { pikminSource } from './pikmin/source.js';
import { pikmin2Pack } from './pikmin-2/pack.js';
import { pikmin2Source } from './pikmin-2/source.js';
import { twwPack } from './wind-waker/pack.js';
import { twwSource } from './wind-waker/source.js';

const plugin: PluginModule = {
    id: 'gamecube',
    packs: [twwPack, primePack, prime2Pack, re4Pack, sunshinePack, ttydPack, pikminPack, pikmin2Pack],
    sources: [twwSource, primeSource, prime2Source, re4Source, sunshineSource, ttydSource, pikminSource, pikmin2Source],
};
export default plugin;
