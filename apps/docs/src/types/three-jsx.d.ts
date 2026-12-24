import type { ThreeElements } from "@react-three/fiber";

/* @react-three/fiber 8 adds its elements to the global JSX namespace, which
   React 19's types no longer read. */
declare module "react" {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}
