/* Vite resolves an asset import to its emitted URL. Only the one type the
   demo actually imports is declared, rather than pulling in all of
   vite/client's globals. */
declare module "*.mp4" {
  const src: string;
  export default src;
}

declare module "*.webm" {
  const src: string;
  export default src;
}

declare module "*.jpg" {
  const src: string;
  export default src;
}
/* Vite's ?raw suffix imports a file's text. Only that one form is declared,
   rather than pulling in all of vite/client's globals. */
declare module "*?raw" {
  const text: string;
  export default text;
}
/* True in the dev server, false in a build (vite.config.ts). */
declare const __DEV__: boolean;
