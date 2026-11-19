import { spawn } from "node:child_process";
import { chmod, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { app, dialog, Notification, type BaseWindow } from "electron";
import type { UpdateSource } from "../config.js";
import { downloadUpdate, findUpdate } from "./find-update.js";
import { UpdateRefused, type Platform, type ReleaseFile } from "./manifest.js";

/** How often a running app looks for an update, and how long after starting it looks first (the page loads first). */
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const FIRST_CHECK_AFTER_MS = 10 * 1000;

type Updates = { source: UpdateSource; window: BaseWindow; showStatus: (message: string) => void };

/** Looks for an update soon after starting, and every few hours. Only a release signed with the project's key is offered. */
export function watchForUpdates(updates: Updates): void {
  const check = () => void checkOnce(updates);
  setTimeout(check, FIRST_CHECK_AFTER_MS).unref();
  setInterval(check, CHECK_EVERY_MS).unref();
}

async function checkOnce(updates: Updates): Promise<void> {
  try {
    const found = await findUpdate(updates.source, app.getVersion(), thisPlatform());
    if (found === null) return;
    // The app may be waiting in the tray: a notification says so, and the window comes forward to ask.
    if (Notification.isSupported()) new Notification({ title: `A new version of ${app.getName()} is ready`, body: `Version ${found.version}. The app asks before installing it.` }).show();
    updates.window.show();
    const answer = await dialog.showMessageBox(updates.window, {
      type: "info",
      message: `Version ${found.version} of the app is available.`,
      detail: "It's signed with the project's key, and the app checked that. Install it now? The app will restart.",
      buttons: ["Install", "Later"],
      defaultId: 0,
      cancelId: 1,
    });
    if (answer.response === 0) await install(updates.source, found.file);
  } catch (error) {
    console.error("Updating failed:", error);
    updates.showStatus(error instanceof UpdateRefused ? error.message : "Couldn’t check for updates.");
  }
}

async function install(source: UpdateSource, file: ReleaseFile): Promise<void> {
  const data = await downloadUpdate(source, file);
  if (thisPlatform() === "windows") await runInstaller(data, file);
  else await replaceAppImage(data);
}

/** Windows: the new installer replaces the app, so it's started and the app steps aside. */
async function runInstaller(data: Buffer, file: ReleaseFile): Promise<void> {
  const path = join(app.getPath("temp"), file.name);
  await writeFile(path, data);
  spawn(path, [], { detached: true, stdio: "ignore" }).unref();
  app.quit();
}

/** Set by the AppImage for this copy; the new copy must start without them, or it looks for its files in this copy's folder. */
const APPIMAGE_VARIABLES = ["APPDIR", "APPIMAGE", "ARGV0", "OWD", "LD_LIBRARY_PATH"];

/** Passed to the new copy, which then waits for this one to finish closing (main.ts). */
export const AFTER_UPDATE = "--after-update";

/** Linux: the AppImage file is the app, so the new one takes its place, is started, and this copy closes. */
async function replaceAppImage(data: Buffer): Promise<void> {
  const target = process.env.APPIMAGE;
  if (!target) throw new UpdateRefused("This copy of the app can’t update itself. Download the new version from the website.");
  await writeFile(`${target}.update`, data);
  await chmod(`${target}.update`, 0o755);
  await rename(`${target}.update`, target);
  const env = { ...process.env };
  for (const name of APPIMAGE_VARIABLES) delete env[name];
  spawn(target, [AFTER_UPDATE], { detached: true, stdio: "ignore", env }).unref();
  app.exit(0);
}

export function thisPlatform(): Platform {
  return process.platform === "win32" ? "windows" : "linux";
}
