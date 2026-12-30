import type { PluginModule } from '@mabelguide/sdk/plugin';
import { primePack } from './metroid-prime/pack.js';
import { primeSource } from './metroid-prime/source.js';
import { twwPack } from './wind-waker/pack.js';
import { twwSource } from './wind-waker/source.js';

const plugin: PluginModule = { id: 'gamecube', packs: [twwPack, primePack], sources: [twwSource, primeSource] };
export default plugin;
