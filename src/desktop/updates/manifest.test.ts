import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { describe, it } from "node:test";
import { checkDownload, isNewer, keyFingerprint, verifiedManifest, UpdateRefused } from "./manifest.js";

const keys = generateKeyPairSync("ed25519");
const publicKey = keys.publicKey.export({ type: "spki", format: "pem" }).toString();
const installer = Buffer.from("the installer's bytes");
const manifest = JSON.stringify({ version: "1.2.0", files: { linux: { name: "App.AppImage", size: installer.length, sha256: createHash("sha256").update(installer).digest("hex") } } });
const signature = (text: string, key = keys.privateKey) => sign(null, Buffer.from(text), key).toString("base64");

describe("checking an update", () => {
  it("trusts a manifest signed with the project's key, and nothing else", () => {
    assert.equal(verifiedManifest(manifest, signature(manifest), publicKey).version, "1.2.0");
    const changed = manifest.replace("1.2.0", "9.9.9");
    assert.throws(() => verifiedManifest(changed, signature(manifest), publicKey), UpdateRefused, "a changed manifest");
    const otherKey = generateKeyPairSync("ed25519").privateKey;
    assert.throws(() => verifiedManifest(manifest, signature(manifest, otherKey), publicKey), UpdateRefused, "someone else's key");
  });

  it("trusts a download only if it's exactly the signed file", () => {
    const file = verifiedManifest(manifest, signature(manifest), publicKey).files.linux!;
    assert.doesNotThrow(() => checkDownload(installer, file));
    assert.throws(() => checkDownload(Buffer.from("something else"), file), UpdateRefused);
  });

  it("gives the key's fingerprint as 16 groups of four", () => {
    const fingerprint = keyFingerprint(publicKey);
    assert.match(fingerprint, /^([0-9A-F]{4} ){15}[0-9A-F]{4}$/);
    assert.notEqual(keyFingerprint(generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "pem" }).toString()), fingerprint);
  });

  it("compares versions by number", () => {
    assert.equal(isNewer("1.10.0", "1.9.2"), true);
    assert.equal(isNewer("1.2.0", "1.2.0"), false);
    assert.equal(isNewer("0.9.0", "1.0.0"), false);
  });
});
