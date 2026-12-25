---
id: intro
title: Ambient CSS
slug: /
description: Define a light source, and every shadow, highlight and surface gradient follows from it. A physics-based lighting system for CSS, calibrated against Blender raytraces.
---

Ambient CSS is a small design system split into three packages:

- `@ambientcss/css`: lighting primitives and utility classes.
- `@ambientcss/components`: React controls built on those primitives.
- `@ambientcss/traced` (experimental): the same page, ray traced with WebGPU.

## Concept summary

Ambient CSS treats a page as a panel with a lamp over it, seen straight on.

- **One light.** Say where the lamp is, how far away and how bright. Every shadow,
  highlight and fade follows from that.
- **Real heights.** Parts have a height or a depth, not a shadow size.
- **Paint, not theme colours.** Give the panel any colour and the parts on it, dark
  or pale, are lit to match.

Read [Guide > Concept](/guide/concept) for the full model.

## What you can build

- Buttons, toggles and key banks.
- Mixer-style knobs, sliders and faders.
- Panels and surfaces that share one light.

## Docs map

- Start with `Guide > Getting Started`.
- Use [Guide > Concept](/guide/concept) for the lighting/shadow model.
- See [before and after](https://ambientcss.com/compare/) on daisyUI and Radix Themes, and light [your design system](/guide/design-systems).
- Coming from version 3? See [Upgrading to v4](/guide/upgrading-to-v4).
- Use `@ambientcss/components` pages for per-component props and examples.
- Use `@ambientcss/css` pages for the classes, starting with [Scenes](/ambient-css/scene).

## Quick links

- Demo app: https://ambientcss.com/
- GitHub repository: https://github.com/kikkupico/ambientcss
