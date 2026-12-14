import type { PluginAssetsModule } from '@gameslate/sdk/plugin';
import { twwExtractor } from './wind-waker/tools/assets.js';

/* What the cog's extraction jobs build from the player's own disc images: The Wind Waker's maps. */
const plugin: PluginAssetsModule = {
    id: 'gamecube',
    extractors: new Map([['wind-waker', twwExtractor]]),
};
export default plugin;
