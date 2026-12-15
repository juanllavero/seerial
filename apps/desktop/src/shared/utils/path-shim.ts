/** Stands in for the `path` of node (see vite.config.ts): kuromoji only uses `join`. */
export const join = (...parts: string[]) => parts.join('/').replace(/(?<!:)\/{2,}/g, '/');

export default { join };
