import type { MenuItemConstructorOptions } from "electron";
import type { Autostart } from "./autostart.js";

/**
 * The tray menu's "Start when the computer starts", with its state drawn in the label (☑ on, ☐ off): Linux's tray menus may show
 * no tick for a checkbox (Damian saw none on Ubuntu, 2026-12-08). A click switches it, then `changed` rebuilds
 * the menu, since Linux's tray shows a menu as it was given. `failed` shows why a switch didn't work.
 */
export function startItem(start: Autostart, changed: () => void, failed: (error: unknown) => void): MenuItemConstructorOptions {
  const on = start.available && start.enabled();
  return {
    label: `${on ? "☑" : "☐"} Start when the computer starts`,
    enabled: start.available,
    click: () => {
      try {
        start.set(!on);
      } catch (error) {
        failed(error);
      }
      changed();
    },
  };
}

/** Whether something has been done already, remembered between the app's runs. */
export type Once = { done: () => boolean; mark: () => void };

/**
 * At the app's start: turns "Start when the computer starts" on (on by default: Damian, 2026-12-08), but only
 * once, so turning it off later, in the tray menu or in the system's own settings, stays off. When that fails,
 * `failed` shows why, and the next start tries again.
 */
export function startByDefault(start: Autostart, once: Once, failed: (error: unknown) => void): void {
  if (!start.available || once.done()) return;
  try {
    if (!start.enabled()) start.set(true);
    once.mark();
  } catch (error) {
    failed(error);
  }
}
