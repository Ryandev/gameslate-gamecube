import type { PluginModule } from '@gameslate/sdk/plugin';
import { twwPack } from './wind-waker/pack.js';
import { twwSource } from './wind-waker/source.js';

const plugin: PluginModule = { id: 'gamecube', packs: [twwPack], sources: [twwSource] };
export default plugin;
