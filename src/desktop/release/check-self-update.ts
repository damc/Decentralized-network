/*
 * Checks, for real, that the Linux app updates itself: builds version A and version B as AppImages, signs B
 * with a throwaway key, serves it on this computer, starts A, says "Install" to its question, and checks
 * that A's file became B. Slow (two builds), so it isn't part of npm test: npm run desktop:check-update.
 * Everything goes in tmp/update-check; nothing is published.
 */
import { execFileSync } from "node:child_process";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { _electron } from "playwright-core";
import { projectRoot } from "./root.js";

const root = projectRoot();
const work = join(root, "tmp/update-check");
const appDir = join(root, "dist/desktop-app");
const keys = generateKeyPairSync("ed25519");
const publicKey = keys.publicKey.export({ type: "spki", format: "pem" }).toString();
const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");

await rm(work, { recursive: true, force: true });
await mkdir(join(work, "release"), { recursive: true });
const server = createServer(async (req, res) => {
  const file = await readFile(join(work, "release", decodeURIComponent((req.url ?? "/").slice(1)))).catch(() => null);
  res.writeHead(file ? 200 : 404).end(file);
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

try {
  const installed = join(work, "Installed.AppImage");
  await copyFile(await build("0.0.1", url), installed);
  const next = await readFile(await build("0.0.2", url));
  await publish("0.0.2", next);
  await updateFrom(installed);
  const after = sha256(await readFile(installed));
  if (after !== sha256(next)) throw new Error("The app's file didn't become the new version");
  await restartedAppRuns(installed);
  console.log("The app updated itself: its file is now version 0.0.2, as signed, and the new version started.");
} finally {
  server.close();
  // Stopped gently, once it has started: killing it while starting makes the desktop say "Cannot mount AppImage".
  stop(join(work, "Installed.AppImage"));
}

/** Waits for the restarted app to be running, and still running 5 seconds later (a failed start ends at once). */
async function restartedAppRuns(installed: string): Promise<void> {
  for (let seconds = 0; seconds < 30; seconds++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    if (!running(installed)) continue;
    await new Promise((resolve) => setTimeout(resolve, 5000));
    if (running(installed)) return;
    throw new Error("The new version started, but stopped within 5 seconds");
  }
  throw new Error("The new version didn't start within 30 seconds of the update");
}

function running(path: string): boolean {
  try {
    execFileSync("pgrep", ["-f", path], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function stop(path: string): void {
  if (running(path)) execFileSync("pkill", ["-TERM", "-f", path], { stdio: "ignore" });
}

/** Builds the app as this version, taking updates from `url` with the throwaway key; returns the AppImage. */
async function build(version: string, updatesUrl: string): Promise<string> {
  execFileSync("node", [join(root, "dist/app/desktop/release/assemble.js")], { stdio: "inherit" });
  const packageFile = join(appDir, "package.json");
  const manifest = JSON.parse(await readFile(packageFile, "utf8")) as { version: string };
  await writeFile(packageFile, JSON.stringify({ ...manifest, version }));
  await writeFile(join(appDir, "app.json"), JSON.stringify({ siteUrl: null, siteName: "Update check", updates: { url: updatesUrl, publicKey } }));
  const env = { ...process.env, ELECTRON_BUILDER_CACHE: join(root, "tmp/electron-builder-cache"), electron_config_cache: join(root, "tmp/electron-cache") };
  execFileSync("npx", ["electron-builder", "--linux", "AppImage", "--config.directories.output", join(work, version)], { cwd: root, env, stdio: "inherit" });
  return join(work, version, `Enjoyable-${version}.AppImage`);
}

async function publish(version: string, data: Buffer): Promise<void> {
  const name = `Enjoyable-${version}.AppImage`;
  const manifest = JSON.stringify({ version, files: { linux: { name, size: data.length, sha256: sha256(data) } } });
  await writeFile(join(work, "release", name), data);
  await writeFile(join(work, "release", "latest.json"), manifest);
  await writeFile(join(work, "release", "latest.json.sig"), sign(null, Buffer.from(manifest), keys.privateKey).toString("base64"));
}

/** Starts the installed app (window hidden), answers "Install" for it, and waits until its file has changed. */
async function updateFrom(installed: string): Promise<void> {
  const before = sha256(await readFile(installed));
  // The app's data stays in tmp/update-check (the restarted copy inherits this), not in the home folder.
  const app = await _electron.launch({ executablePath: installed, env: { ...process.env, DESKTOP_HIDDEN: "1", DESKTOP_DATA_DIR: join(work, "app-data") } });
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = (async () => ({ response: 0, checkboxChecked: false })) as typeof dialog.showMessageBox;
  });
  for (let seconds = 0; seconds < 60; seconds++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    if (sha256(await readFile(installed)) !== before) return;
  }
  throw new Error("The app didn't replace itself within a minute of starting");
}
