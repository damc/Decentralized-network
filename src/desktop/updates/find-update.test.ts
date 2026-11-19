import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { downloadUpdate, findUpdate } from "./find-update.js";
import { UpdateRefused } from "./manifest.js";

/** A release server: its files can be changed by the test, as an attacker who took over the download place could. */
function releaseServer(files: Map<string, Buffer>): Server {
  return createServer((req, res) => {
    const file = files.get(decodeURIComponent((req.url ?? "/").slice(1)));
    res.writeHead(file ? 200 : 404).end(file);
  });
}

describe("finding and downloading an update", () => {
  const keys = generateKeyPairSync("ed25519");
  const publicKey = keys.publicKey.export({ type: "spki", format: "pem" }).toString();
  const installer = Buffer.from("version 1.1.0 of the app");
  const files = new Map<string, Buffer>();
  const publish = (version: string, data = installer) => {
    const manifest = JSON.stringify({ version, files: { linux: { name: "App-1.1.0.AppImage", size: data.length, sha256: createHash("sha256").update(data).digest("hex") } } });
    files.set("latest.json", Buffer.from(manifest));
    files.set("latest.json.sig", Buffer.from(sign(null, Buffer.from(manifest), keys.privateKey).toString("base64")));
    files.set("App-1.1.0.AppImage", installer);
  };
  let server: Server;
  let source: { url: string; publicKey: string };
  before(async () => {
    server = releaseServer(files);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    source = { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, publicKey };
  });
  after(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it("offers a newer signed release for this platform, and downloads exactly the signed file", async () => {
    publish("1.1.0");
    const found = await findUpdate(source, "1.0.0", "linux");
    assert.equal(found?.version, "1.1.0");
    assert.deepEqual(await downloadUpdate(source, found!.file), installer);
    assert.equal(await findUpdate(source, "1.1.0", "linux"), null, "nothing newer");
    assert.equal(await findUpdate(source, "1.0.0", "windows"), null, "nothing for this platform");
  });

  it("refuses a changed manifest, and a file swapped after signing", async () => {
    publish("1.1.0");
    files.set("latest.json", Buffer.from(files.get("latest.json")!.toString().replace("1.1.0\"", "9.9.9\"")));
    await assert.rejects(findUpdate(source, "1.0.0", "linux"), UpdateRefused);
    publish("1.1.0");
    const found = await findUpdate(source, "1.0.0", "linux");
    files.set("App-1.1.0.AppImage", Buffer.from("something harmful, same size!!!".slice(0, installer.length)));
    await assert.rejects(downloadUpdate(source, found!.file), UpdateRefused);
  });

  it("fails loudly when the release can't be reached", async () => {
    files.clear();
    await assert.rejects(findUpdate(source, "1.0.0", "linux"), /answered 404/);
  });
});
