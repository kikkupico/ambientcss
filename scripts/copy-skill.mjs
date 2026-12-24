/* Puts a skill in the package it is about, so that it is installed with it
   (`npx skills sync` finds node_modules/<package>/skills). Run in the package. */
import { cp, rm } from "node:fs/promises";

const name = process.argv[2];
await rm("skills", { recursive: true, force: true });
await cp(new URL(`../skills/${name}`, import.meta.url), `skills/${name}`, { recursive: true });
