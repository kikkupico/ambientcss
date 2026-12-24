/* Vite resolves an asset import to its emitted URL. Only the types the
   demo actually imports are declared, rather than pulling in all of
   vite/client's globals. */
declare module "*.mp4" {
  const src: string;
  export default src;
}

declare module "*.css";

/* A file's text. */
declare module "*?raw" {
  const text: string;
  export default text;
}

declare module "*.jpg" {
  const src: string;
  export default src;
}
/* True in the dev server, false in a build (vite.config.ts). */
declare const __DEV__: boolean;
