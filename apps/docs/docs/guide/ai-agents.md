---
title: With an AI agent
description: Skills that teach Claude Code, Cursor, Codex and other agents to use Ambient CSS properly.
---

Two skills hold what an agent needs to know:

| Skill | What it does | Ask for |
| --- | --- | --- |
| `ambient-lighting` | Lights an app or design system you already have, in plain CSS, Tailwind, shadcn/ui, daisyUI, Radix Themes and others | "Light this app with Ambient CSS" |
| `ambient-kits` | Builds panels of knobs, faders and switches with a kit, or designs a new kit | "Build a drum machine with the arcade kit", "Make a cassette deck kit" |

## Install

For any agent:

```bash
npx skills add kikkupico/ambientcss
```

As a Claude Code plugin:

```
/plugin install ambientcss --marketplace kikkupico/ambientcss
```

The npm packages contain them too, in the version that matches. `npx skills sync` finds them there.

## What to expect

- The agent looks at your theme first, sets one lamp, and gives parts heights in place of shadows.
- It then compares screenshots from before and after, light and dark, and checks the contrast of text.
- Ask for one screen first. It is easier to agree on the light and the heights there than in the whole app.

The skills are plain text, in [`skills/`](https://github.com/kikkupico/ambientcss/tree/master/skills). Read them as a short
guide even if you don't use an agent.
