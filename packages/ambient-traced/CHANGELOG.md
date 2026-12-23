# @ambientcss/traced

## 0.1.2

### Patch Changes

- 8837362: Bright rims are smooth: a lamp mirrored in an edge no longer turns into stair-steps.

## 0.1.1

### Patch Changes

- 13b12c0: Plain backgrounds keep their exact colour in ray traced mode. White ones, such as the page beside a scene, turned slightly grey (`#f9f9f9`).

## 0.1.0

### Minor Changes

- 7b0dd25: Ray traced mode, first public release (experimental). Wrap a lit page in `<AmbientTraced>`, or call `mountTraced`, and its `.amb-scene` panels, parts and finishes are path traced on the GPU under the live DOM, from the same classes and `--amb-*` variables. Without WebGPU the CSS stays.
