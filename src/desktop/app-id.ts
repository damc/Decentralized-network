/**
 * The app's id. On Windows, the installer gives the app's Start menu shortcut this id, and Windows shows an
 * app's notifications only when the running app says the same id (main.ts). It must stay the same as
 * `appId` in electron-builder.yml (desktop.test.ts checks), and the same from one version to the next.
 */
export const APP_ID = "app.enjoyable.desktop";
