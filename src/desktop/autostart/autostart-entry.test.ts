import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { autostartEntry, autostartEntryPath } from "./autostart-entry.js";

describe("starting the desktop app with a Linux computer", () => {
  it("puts its entry in the desktop's autostart folder", () => {
    assert.equal(autostartEntryPath({ XDG_CONFIG_HOME: "/home/someone/.cfg" }, "Conation"), "/home/someone/.cfg/autostart/Conation.desktop");
    assert.match(autostartEntryPath({}, "Conation"), /\/\.config\/autostart\/Conation\.desktop$/);
  });

  it("starts the AppImage in the tray, quoting its path", () => {
    const entry = autostartEntry('/opt/apps/My "App".AppImage', "Conation");
    assert.match(entry, /^\[Desktop Entry\]\nType=Application\nName=Conation\n/);
    assert.match(entry, /^Exec="\/opt\/apps\/My \\"App\\"\.AppImage" --in-tray$/m);
  });
});
