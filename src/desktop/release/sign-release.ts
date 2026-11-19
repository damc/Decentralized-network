/*
 * Signs a release: writes latest.json (the version, and each installer's name, size and SHA-256) and
 * latest.json.sig (its Ed25519 signature) next to the installers in dist/desktop-release, for uploading
 * with them. Usage: npm run desktop:sign -- <secret key file>. The key never goes into the repository.
 */
import { createHash, createPrivateKey, sign } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { projectRoot } from "./root.js";
import type { Manifest, Platform, ReleaseFile } from "../updates/manifest.js";

const keyFile = process.argv[2];
if (!keyFile) throw new Error("Name the secret key file: npm run desktop:sign -- <key file>");
const root = projectRoot();
const releaseDir = join(root, "dist/desktop-release");
const { version } = JSON.parse(await readFile(join(root, "desktop/package.json"), "utf8")) as { version: string };

const kinds: [Platform, RegExp][] = [["windows", /\.exe$/], ["linux", /\.AppImage$/]];
const names = await readdir(releaseDir);
const files: Manifest["files"] = {};
for (const [platform, pattern] of kinds) {
  const name = names.find((file) => pattern.test(file) && file.includes(version));
  if (name === undefined) throw new Error(`dist/desktop-release has no ${platform} installer for version ${version}: build it first (npm run desktop:build)`);
  files[platform] = await describe(name);
}
const manifest = `${JSON.stringify({ version, files } satisfies Manifest, null, 2)}\n`;
const signature = sign(null, Buffer.from(manifest), createPrivateKey(await readFile(keyFile))).toString("base64");
await writeFile(join(releaseDir, "latest.json"), manifest);
await writeFile(join(releaseDir, "latest.json.sig"), `${signature}\n`);
console.log(`Signed version ${version}: upload latest.json, latest.json.sig and the installers from dist/desktop-release.`);

async function describe(name: string): Promise<ReleaseFile> {
  const data = await readFile(join(releaseDir, name));
  return { name, size: data.length, sha256: createHash("sha256").update(data).digest("hex") };
}
