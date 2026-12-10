/*
 * The only bridge between the bar above the website and the app: going back, and hearing whether there's
 * anywhere to go back to, the update status, the About box, and "Learn more". The website itself gets no bridge at all.
 */
import electron = require("electron");

electron.contextBridge.exposeInMainWorld("desktop", {
  back: () => electron.ipcRenderer.send("desktop:back"),
  about: () => electron.ipcRenderer.send("desktop:about"),
  learnMore: () => electron.ipcRenderer.send("desktop:learn-more"),
  onState: (listener: (state: { canGoBack: boolean }) => void) => electron.ipcRenderer.on("desktop:state", (_event, state) => listener(state)),
  onStatus: (listener: (message: string) => void) => electron.ipcRenderer.on("desktop:status", (_event, message) => listener(message)),
});
