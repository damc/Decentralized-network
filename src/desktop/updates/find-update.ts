import type { UpdateSource } from "../config.js";
import { checkDownload, isNewer, verifiedManifest, type Platform, type ReleaseFile } from "./manifest.js";

/** A newer release for this computer, found in a correctly signed manifest. */
export type FoundUpdate = { version: string; file: ReleaseFile };

/** The newer release the update source offers for this platform, or null; throws UpdateRefused if it isn't signed right. */
export async function findUpdate(source: UpdateSource, currentVersion: string, platform: Platform): Promise<FoundUpdate | null> {
  const [text, signature] = await Promise.all([fetchText(`${source.url}/latest.json`), fetchText(`${source.url}/latest.json.sig`)]);
  const manifest = verifiedManifest(text, signature, source.publicKey);
  const file = manifest.files[platform];
  return file && isNewer(manifest.version, currentVersion) ? { version: manifest.version, file } : null;
}

/** The release's file, downloaded and checked against the signed manifest (throws UpdateRefused if it differs). */
export async function downloadUpdate(source: UpdateSource, file: ReleaseFile): Promise<Buffer> {
  const response = await fetch(`${source.url}/${encodeURIComponent(file.name)}`);
  if (!response.ok) throw new Error(`Downloading ${file.name} failed: ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  checkDownload(data, file);
  return data;
}

async function fetchText(url: string): Promise<string> {
  // Node's fetch keeps no cache of its own; this asks the servers on the way (GitHub's) not to answer with an old copy.
  const response = await fetch(url, { headers: { "Cache-Control": "no-cache" } });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}
