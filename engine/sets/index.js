import { buildCabin } from './cabin.js';
import { buildLavatory } from './lavatory.js';
import { buildSky } from './sky.js';
import { buildStudio } from './studio.js';
export const SETS = { cabin: buildCabin, lavatory: buildLavatory, sky: buildSky, studio: buildStudio };
