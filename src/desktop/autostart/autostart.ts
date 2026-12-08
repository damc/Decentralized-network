import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { app } from "electron";
import { autostartEntry, autostartEntryPath, IN_TRAY } from "./autostart-entry.js";
import type { Once } from "./start-item.js";

export { IN_TRAY };

/**
 * "Start when the computer starts": on from the app's first start (startByDefault), and the person can turn it
 * off in the tray menu. On Windows the system keeps it; on Linux it's an entry in the desktop's autostart
 * folder, and only an installed AppImage (not `npm run desktop`) can have one, since the entry names the app's file.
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

/** Whether starting with the computer has been turned on by default already: a marker file in the app's own folder. */
export function defaultApplied(): Once {
  const marker = join(app.getPath("userData"), "autostart-default-applied");
  return {
    done: () => existsSync(marker),
    mark: () => {
      mkdirSync(dirname(marker), { recursive: true });
      writeFileSync(marker, "");
    },
  };
}
