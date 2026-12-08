import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app, dialog, Menu, nativeImage, Notification, Tray, type BaseWindow } from "electron";
import { TRAY_ICON, TRAY_ICON_2X } from "./icon-data.js";
import { autostart, defaultApplied, type Autostart } from "./autostart/autostart.js";
import { startByDefault, startItem } from "./autostart/start-item.js";

/**
 * The app stays in the tray (Damian's file 14), so it can tell its person when enough people have joined:
 * closing the window hides it, and the tray icon's menu opens it again or quits. The website shows those
 * notifications itself, with the browser's own Notification API, so it needs no access to the app.
 */
export function keepInTray(window: BaseWindow, name: string, quiet: boolean): Tray {
  const tray = new Tray(trayIcon());
  tray.setToolTip(name);
  const show = () => {
    window.show();
    window.focus();
  };
  const start = autostart(name);
  startByDefault(start, defaultApplied(), showStartError);
  setTrayMenu(tray, start, name, show);
  tray.on("click", show);
  let quitting = false;
  app.on("before-quit", () => (quitting = true));
  window.on("close", (event) => {
    if (quitting) return;
    event.preventDefault();
    window.hide();
    // Quiet while the tests drive the app, so they put no notification on the screen of whoever runs them.
    if (!quiet) explainOnce(name);
  });
  return tray;
}

/** Open, start when the computer starts (where the app can), and quit; set again after each change of that setting. */
function setTrayMenu(tray: Tray, start: Autostart, name: string, show: () => void): void {
  const item = startItem(start, () => setTrayMenu(tray, start, name, show), showStartError);
  tray.setContextMenu(Menu.buildFromTemplate([{ label: `Open ${name}`, click: show }, item, { type: "separator" }, { label: "Quit", click: () => app.quit() }]));
}

function showStartError(error: unknown): void {
  console.error("Starting with the computer couldn't be changed:", error);
  void dialog.showMessageBox({ type: "error", message: "Sorry, “Start when the computer starts” couldn’t be changed.", detail: String(error) });
}

/** The first time the window is closed, says the app is still running, and how to quit. */
function explainOnce(name: string): void {
  const marker = join(app.getPath("userData"), "tray-explained");
  if (existsSync(marker) || !Notification.isSupported()) return;
  new Notification({ title: `${name} is still running`, body: "It stays in the tray to tell you when enough people have joined. To quit, use the tray icon’s menu, or Quit in the window’s File menu." }).show();
  writeFileSync(marker, "");
}

/** The app's icon (desktop/icon.svg), with a sharper one for screens with more pixels. */
function trayIcon(): Electron.NativeImage {
  const icon = nativeImage.createFromDataURL(TRAY_ICON);
  icon.addRepresentation({ scaleFactor: 2, dataURL: TRAY_ICON_2X });
  return icon;
}
