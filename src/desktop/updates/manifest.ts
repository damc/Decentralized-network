import { createHash, createPublicKey, verify } from "node:crypto";

/**
 * What a release offers, as `latest.json` next to the installers: the version, and each platform's
 * file with its SHA-256. It comes with `latest.json.sig`, an Ed25519 signature made with the project's
 * secret key, so the app can check that the release is ours before it trusts any of it.
 */
export type Manifest = { version: string; files: Partial<Record<Platform, ReleaseFile>> };

export type Platform = "windows" | "linux";

export type ReleaseFile = { name: string; sha256: string; size: number };

/** Thrown when an update can't be trusted or installed; the message says why, for the person using the app. */
export class UpdateRefused extends Error {}

/** The manifest, if its signature is right for this public key (PEM); otherwise throws UpdateRefused. */
export function verifiedManifest(text: string, signatureBase64: string, publicKeyPem: string): Manifest {
  const signature = Buffer.from(signatureBase64.trim(), "base64");
  if (!verify(null, Buffer.from(text), createPublicKey(publicKeyPem), signature)) {
    throw new UpdateRefused("The update's signature doesn't match, so it wasn't installed.");
  }
  return parseManifest(text);
}

function parseManifest(text: string): Manifest {
  const manifest = JSON.parse(text) as Manifest;
  if (typeof manifest.version !== "string" || !/^\d+\.\d+\.\d+$/.test(manifest.version) || typeof manifest.files !== "object") {
    throw new UpdateRefused("The update's description is damaged, so it wasn't installed.");
  }
  return manifest;
}

/** Whether `offered` is a later version than `current` ("1.10.0" is later than "1.9.2"). */
export function isNewer(offered: string, current: string): boolean {
  const [a, b] = [offered, current].map((version) => version.split(".").map(Number));
  for (let i = 0; i < 3; i++) {
    if (a![i]! !== b![i]!) return a![i]! > b![i]!;
  }
  return false;
}

/** Throws UpdateRefused unless the downloaded file is exactly the one the signed manifest names. */
export function checkDownload(data: Buffer, file: ReleaseFile): void {
  const sha256 = createHash("sha256").update(data).digest("hex");
  if (data.length !== file.size || sha256 !== file.sha256) {
    throw new UpdateRefused("The downloaded update isn't the one that was signed, so it wasn't installed.");
  }
}

/**
 * The signing key's fingerprint, for people to compare: the SHA-256 of the public key, in groups of four
 * ("3F2A 91C0 …"). The app's About box and the website show it; if they match, the app trusts the right key.
 */
export function keyFingerprint(publicKeyPem: string): string {
  const der = createPublicKey(publicKeyPem).export({ type: "spki", format: "der" });
  return createHash("sha256").update(der).digest("hex").toUpperCase().match(/.{4}/g)!.join(" ");
}
