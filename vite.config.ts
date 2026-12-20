import { mergeConfig } from 'vite';

import base from './base/vite.config.ts';

// What every site builds with stands in base/. What this site adds to it, a
// plugin or a setting of its own, is written here.
export default mergeConfig(base, {});
