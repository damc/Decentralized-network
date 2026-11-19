import { homedir } from "node:os";
import { join } from "node:path";

/** Passed when the computer starts the app: it starts in the tray, without opening its window. */
export const IN_TRAY = "--in-tray";

/** Where a Linux desktop looks for programs to start at login (the XDG autostart folder). */
export function autostartEntryPath(env: NodeJS.ProcessEnv, appName: string): string {
  return join(env.XDG_CONFIG_HOME || join(homedir(), ".config"), "autostart", `${appName}.desktop`);
}

/** The autostart entry: start this AppImage, in the tray. */
export function autostartEntry(appImage: string, name: string): string {
  const exec = `"${appImage.replace(/(["`$\\])/g, "\\$1")}" ${IN_TRAY}`;
  return `[Desktop Entry]\nType=Application\nName=${name}\nExec=${exec}\nX-GNOME-Autostart-enabled=true\n`;
}
