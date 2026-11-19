import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { autostartEntry, autostartEntryPath } from "./autostart-entry.js";

describe("starting the desktop app with a Linux computer", () => {
  it("puts its entry in the desktop's autostart folder", () => {
    assert.equal(autostartEntryPath({ XDG_CONFIG_HOME: "/home/someone/.cfg" }, "Enjoyable"), "/home/someone/.cfg/autostart/Enjoyable.desktop");
    assert.match(autostartEntryPath({}, "Enjoyable"), /\/\.config\/autostart\/Enjoyable\.desktop$/);
  });

  it("starts the AppImage in the tray, quoting its path", () => {
    const entry = autostartEntry('/opt/apps/My "App".AppImage', "Enjoyable");
    assert.match(entry, /^\[Desktop Entry\]\nType=Application\nName=Enjoyable\n/);
    assert.match(entry, /^Exec="\/opt\/apps\/My \\"App\\"\.AppImage" --in-tray$/m);
  });
});
