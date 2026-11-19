import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { app } from "electron";
import { autostartEntry, autostartEntryPath, IN_TRAY } from "./autostart-entry.js";

export { IN_TRAY };

/**
 * "Start when the computer starts", which the person turns on in the tray menu (off at first). On Windows
 * the system keeps it; on Linux it's an entry in the desktop's autostart folder, and only an installed
 * AppImage (not `npm run desktop`) can have one, since the entry names the app's file.
 */
export type Autostart = { available: boolean; enabled: () => boolean; set: (on: boolean) => void };

export function autostart(name: string): Autostart {
  if (process.platform !== "linux") {
    return {
      available: app.isPackaged,
      enabled: () => app.getLoginItemSettings().openAtLogin,
      set: (on) => app.setLoginItemSettings({ openAtLogin: on, args: [IN_TRAY] }),
    };
  }
  const appImage = process.env.APPIMAGE;
  const entry = autostartEntryPath(process.env, app.getName());
  return {
    available: appImage !== undefined,
    enabled: () => existsSync(entry),
    set: (on) => {
      if (!on) return rmSync(entry, { force: true });
      mkdirSync(dirname(entry), { recursive: true });
      writeFileSync(entry, autostartEntry(appImage!, name));
    },
  };
}
