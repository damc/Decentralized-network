import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";
import { projectRoot } from "./release/root.js";
import { APP_ID } from "./app-id.js";

describe("the desktop app's id", () => {
  it("is the one the installer gives it, so Windows shows its notifications", async () => {
    const builder = await readFile(join(projectRoot(), "electron-builder.yml"), "utf8");
    assert.equal(/^appId:\s*(\S+)\s*$/m.exec(builder)?.[1], APP_ID);
  });
});
