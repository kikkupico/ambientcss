import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const packages = [
  { name: "@ambientcss/css", dir: "packages/ambient-css" },
  { name: "@ambientcss/components", dir: "packages/ambient-components" },
  { name: "@ambientcss/traced", dir: "packages/ambient-traced" },
];

function getLocalVersion(pkgDir) {
  const pkgJsonPath = path.resolve(process.cwd(), pkgDir, "package.json");
  const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf8"));
  return pkg.version;
}

function getPublishedVersion(pkgName) {
  try {
    return execFileSync("npm", ["view", pkgName, "version"], { encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

function runOrThrow(cmd, args, cwd) {
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: "inherit",
    env: process.env,
  });
  if (result.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")} failed with exit code ${result.status}`);
  }
}

// Log npm version for debugging
const npmVersion = execFileSync("npm", ["--version"], { encoding: "utf8" }).trim();
console.log(`Using npm v${npmVersion}`);

for (const pkg of packages) {
  const localVersion = getLocalVersion(pkg.dir);
  const publishedVersion = getPublishedVersion(pkg.name);

  if (publishedVersion === localVersion) {
    console.log(`Skipping ${pkg.name}@${localVersion} (already published)`);
    continue;
  }

  console.log(`Publishing ${pkg.name}@${localVersion} from ${pkg.dir}`);
  const pkgDir = path.resolve(process.cwd(), pkg.dir);

  // Use pnpm pack so workspace:* deps are replaced with real versions,
  // then publish the resulting tarball with npm for provenance support.
  const packOutput = execFileSync("pnpm", ["pack", "--pack-destination", pkgDir], {
    cwd: pkgDir,
    encoding: "utf8",
    env: process.env,
  }).trim();
  const tarball = path.resolve(pkgDir, packOutput.split("\n").at(-1).trim());

  try {
    runOrThrow(
      "npm",
      ["publish", tarball, "--access", "public", "--provenance"],
      pkgDir
    );
  } catch (error) {
    // npm only accepts a trusted publisher for a package that exists, so the
    // very first version has to be published by hand. Don't fail the others.
    if (publishedVersion !== null) throw error;
    console.log(`::warning::${pkg.name} is not on npm yet: publish ${localVersion} by hand once, then add this workflow as its trusted publisher.`);
  } finally {
    unlinkSync(tarball);
  }
}
