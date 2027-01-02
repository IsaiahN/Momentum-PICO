/** Resolve a public/ asset relative to the current page, so the build works
 *  from a domain root, a GitHub Pages subfolder, or the offline APK origin. */
const BASE = import.meta.env.BASE_URL || './';

export function assetUrl(path) {
  return BASE + path.replace(/^\/+/, '');
}
