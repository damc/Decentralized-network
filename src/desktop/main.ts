/*
 * The desktop app: a copy of the website in its own window, with a back button, and updates the app checks
 * before installing. Run it with `npm run desktop`; installers come from `npm run desktop:build`. Its code
 * uses only Node and Electron, so it's copied into the app on its own (src/desktop/release/assemble.ts).
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { app } from "electron";
import type { Tray } from "electron";
import { APP_ID } from "./app-id.js";
import { readDesktopConfig } from "./config.js";
import { IN_TRAY } from "./autostart/autostart.js";
import { keepInTray } from "./tray.js";
import { AFTER_UPDATE, watchForUpdates } from "./updates/updater.js";
import { openWindow, type AppWindow } from "./window.js";

const here = dirname(fileURLToPath(import.meta.url));
// DESKTOP_CONFIG names another settings file, for the tests.
const config = readDesktopConfig(process.env.DESKTOP_CONFIG ?? join(here, "app.json"), process.env);
let tray: Tray | null = null;
// DESKTOP_DATA_DIR keeps the app's data (storage, caches) in another folder, for the tests and the update check.
if (process.env.DESKTOP_DATA_DIR) app.setPath("userData", process.env.DESKTOP_DATA_DIR);

if (!(await onlyCopy(process.argv.includes(AFTER_UPDATE)))) app.quit();
else void start();

/**
 * Whether this is the only copy running (a second one just brings the first forward). Started by an update,
 * the old copy may still be closing, so this copy waits for it for up to 10 seconds.
 */
async function onlyCopy(afterUpdate: boolean): Promise<boolean> {
  for (let tries = afterUpdate ? 50 : 1; tries > 0; tries--) {
    if (app.requestSingleInstanceLock()) return true;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return false;
}

async function start(): Promise<void> {
  await app.whenReady();
  // Windows shows the app's notifications only under the id its installer gave it.
  if (process.platform === "win32") app.setAppUserModelId(APP_ID);
  // DESKTOP_HIDDEN keeps the window off the screen while the tests drive it; started with the computer, the app waits in the tray.
  const show = process.env.DESKTOP_HIDDEN !== "1" && !process.argv.includes(IN_TRAY);
  const opened: AppWindow = openWindow(config, join(here, "toolbar-preload.cjs"), show, app.getVersion());
  app.on("second-instance", () => {
    if (opened.window.isMinimized()) opened.window.restore();
    opened.window.show();
    opened.window.focus();
  });
  // Kept in a variable for as long as the app runs, so the tray icon isn't collected away.
  tray = keepInTray(opened.window, config.siteName ?? "The app", process.env.DESKTOP_HIDDEN === "1");
  if (config.updates && app.isPackaged) watchForUpdates({ source: config.updates, window: opened.window, showStatus: opened.showStatus });
}
