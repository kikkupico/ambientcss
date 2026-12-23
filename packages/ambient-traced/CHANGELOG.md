# @ambientcss/traced

## 0.1.0

### Minor Changes

- 7b0dd25: Ray traced mode, first public release (experimental). Wrap a lit page in `<AmbientTraced>`, or call `mountTraced`, and its `.amb-scene` panels, parts and finishes are path traced on the GPU under the live DOM, from the same classes and `--amb-*` variables. Without WebGPU the CSS stays.
