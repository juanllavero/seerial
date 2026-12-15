import { gunzipSync } from 'fflate';

/**
 * Stands in for `zlibjs/bin/gunzip.min.js` (see vite.config.ts). That file needs a global `this`,
 * which a module does not have, so kuromoji could not read its dictionary.
 */
export const Zlib = {
  Gunzip: class {
    constructor(private readonly data: Uint8Array) {}

    decompress() {
      return gunzipSync(this.data);
    }
  },
};
