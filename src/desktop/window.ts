import { BaseWindow, dialog, ipcMain, nativeImage, shell, WebContentsView, type WebContents } from "electron";
import { WINDOW_ICON } from "./icon-data.js";
import type { DesktopConfig } from "./config.js";
import { toolbarPage, TOOLBAR_HEIGHT, inProgressPage, unreachablePage } from "./pages.js";
import { limitPermissions } from "./permissions.js";
import { keyFingerprint } from "./updates/manifest.js";

/** The app's window: the bar on top, the website below. */
export type AppWindow = { window: BaseWindow; toolbar: WebContents; site: WebContents; showStatus: (message: string) => void };

/**
 * Opens the window. The website runs as in a browser, sandboxed and without any access to the app, and with
 * only the permissions permissions.ts names.
 * Pages of other sites open in the visitor's own browser.
 */
export function openWindow(config: DesktopConfig, preload: string, show: boolean, version: string): AppWindow {
  const window = new BaseWindow({ width: 1200, height: 850, minWidth: 420, minHeight: 360, title: config.siteName ?? "App", show, icon: nativeImage.createFromDataURL(WINDOW_ICON) });
  const toolbar = new WebContentsView({ webPreferences: { preload, sandbox: true, contextIsolation: true } });
  const site = new WebContentsView({ webPreferences: { sandbox: true, contextIsolation: true } });
  limitPermissions(site.webContents.session, config.siteUrl);
  window.contentView.addChildView(toolbar);
  window.contentView.addChildView(site);
  const layout = () => {
    const { width, height } = window.getContentBounds();
    toolbar.setBounds({ x: 0, y: 0, width, height: TOOLBAR_HEIGHT });
    site.setBounds({ x: 0, y: TOOLBAR_HEIGHT, width, height: Math.max(0, height - TOOLBAR_HEIGHT) });
  };
  window.on("resize", layout);
  layout();
  const app: AppWindow = { window, toolbar: toolbar.webContents, site: site.webContents, showStatus: (message) => toolbar.webContents.send("desktop:status", message) };
  wireNavigation(app, config);
  ipcMain.on("desktop:about", (event) => {
    if (event.sender === app.toolbar) void showAbout(app, config, version);
  });
  const learnMore = config.siteUrl !== null && config.learnMorePage !== null ? `${config.siteUrl}${config.learnMorePage}` : null;
  if (learnMore !== null) {
    // A failed load is shown by the did-fail-load handler (wireNavigation), as for any page.
    ipcMain.on("desktop:learn-more", (event) => {
      if (event.sender === app.toolbar) void app.site.loadURL(learnMore).catch(() => {});
    });
  }
  void toolbar.webContents.loadURL(toolbarPage(config.siteName, learnMore !== null));
  void loadSite(app, config);
  return app;
}

async function loadSite(app: AppWindow, config: DesktopConfig): Promise<void> {
  if (config.siteUrl === null) {
    await app.site.loadURL(inProgressPage(config.siteName ?? "The app"));
    return;
  }
  // A failed load is shown and logged by the did-fail-load handler (wireNavigation); this promise only repeats it.
  await app.site.loadURL(config.siteUrl).catch(() => {});
}

function wireNavigation(app: AppWindow, config: DesktopConfig): void {
  const ownSite = (url: string) => config.siteUrl !== null && (url === config.siteUrl || url.startsWith(`${config.siteUrl}/`));
  const sendState = () => app.toolbar.send("desktop:state", { canGoBack: app.site.navigationHistory.canGoBack() });
  app.site.on("did-navigate", sendState);
  app.site.on("did-navigate-in-page", sendState);
  app.toolbar.on("did-finish-load", sendState);
  app.site.on("page-title-updated", (_event, title) => app.window.setTitle(title));
  app.site.on("will-navigate", (event) => {
    if (ownSite(event.url) || event.url.startsWith("data:")) return;
    event.preventDefault();
    void openOutside(event.url);
  });
  app.site.setWindowOpenHandler(({ url }) => {
    if (ownSite(url)) void app.site.loadURL(url);
    else void openOutside(url);
    return { action: "deny" };
  });
  app.site.on("did-fail-load", (_event, code, description, url, isMainFrame) => {
    // -3 is a load the next navigation replaced; nothing failed.
    // Without a website (the in-progress version) only the app's own pages load, and those don't fail.
    if (!isMainFrame || code === -3 || config.siteUrl === null) return;
    console.error(`Loading ${url} failed: ${code} ${description}`);
    void app.site.loadURL(unreachablePage(config.siteUrl, description));
  });
  wireBack(app);
}

/** The bar's back button, Alt+Left, and a mouse's back button all go back in the website. */
function wireBack(app: AppWindow): void {
  const back = () => {
    if (app.site.navigationHistory.canGoBack()) app.site.navigationHistory.goBack();
  };
  ipcMain.on("desktop:back", (event) => {
    if (event.sender === app.toolbar) back();
  });
  app.site.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.alt && input.key === "ArrowLeft") {
      event.preventDefault();
      back();
    }
  });
  app.window.on("app-command", (_event, command) => {
    if (command === "browser-backward") back();
  });
}

/** The version, and the fingerprint of the key updates must be signed with, for comparing with the one on the website. */
async function showAbout(app: AppWindow, config: DesktopConfig, version: string): Promise<void> {
  const updates = config.updates
    ? `Updates are installed only if they're signed with the project's key, and you're asked first. The key's fingerprint:\n\n${keyFingerprint(config.updates.publicKey)}\n\nThe website shows the same fingerprint, so you can check that they match.`
    : "This copy of the app doesn't take updates.";
  await dialog.showMessageBox(app.window, { type: "info", message: `${config.siteName ?? "The app"}, version ${version}`, detail: updates, buttons: ["OK"] });
}

/** Web pages of other sites, and email links, open outside the app; nothing else does. */
async function openOutside(url: string): Promise<void> {
  if (!/^(https?|mailto):/.test(url)) return;
  await shell.openExternal(url).catch((error: unknown) => console.error(`Opening ${url} outside the app failed:`, error));
}
