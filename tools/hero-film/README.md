# hero-film

Makes the console film on ambientcss.com and in the README, in day and night.

```sh
pnpm hero:film
```

1. `record.mjs measure` opens the demo's `/film` page (dev server only) and lists
   everything on the console: sizes, heights, colours, print, and the lamp.
2. `ambient3d/v4/console.py` builds that list in Blender and films it, ending
   straight above, where it lines up with the CSS pixel for pixel.
3. `record.mjs frames` captures the CSS console being played, frame by frame.
   The performance is written in `apps/demo/src/film/score.ts`.
4. `assemble.py` wipes between the two and writes the MP4s, posters, GIFs and
   the link preview.

Needs Blender, ffmpeg, Chrome, and Python with Pillow. The Blender step takes
most of the time. Change the console in `apps/demo/src/console` and run it again.
