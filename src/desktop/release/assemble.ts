/*
 * Puts the desktop app together in dist/desktop-app: its compiled code (only src/desktop, which needs
 * nothing but Node and Electron), and desktop/package.json and desktop/app.json. `npm run desktop` runs it
 * from there, and electron-builder packs it from there (electron-builder.yml).
 */
import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { join, relative } from "node:path";
import { projectRoot } from "./root.js";

const root = projectRoot();
const compiled = join(root, "dist/app/desktop");
const target = join(root, "dist/desktop-app");

await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
for (const file of await readdir(compiled, { recursive: true })) {
  if (!/\.c?js$/.test(file) || /\.test\.js$/.test(file) || file.startsWith(`release`)) continue;
  await cp(join(compiled, file), join(target, file), { recursive: true });
}
for (const file of ["package.json", "app.json"]) await cp(join(root, "desktop", file), join(target, file));
console.log(`The desktop app is in ${relative(root, target)}`);
