/*
 * Makes the key pair that signs the desktop app's updates. The secret key is written to the file named
 * (readable only by you), and the public key is printed, for desktop/app.json. Keep the secret key out of
 * the repository and backed up: without it, no update can reach people who installed the app.
 * Usage: npm run desktop:key -- <secret key file>
 */
import { generateKeyPairSync } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { keyFingerprint } from "../updates/manifest.js";

const keyFile = process.argv[2];
if (!keyFile) throw new Error("Name the file for the secret key: npm run desktop:key -- <key file>");
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
// "wx" refuses to replace an existing key: replacing it would cut off everyone who installed the app.
await writeFile(keyFile, privateKey.export({ type: "pkcs8", format: "pem" }), { flag: "wx", mode: 0o600 });
console.log(`The secret key is in ${keyFile}. The public key, for "updates.publicKey" in desktop/app.json:\n`);
const pem = publicKey.export({ type: "spki", format: "pem" }).toString();
console.log(pem);
console.log(`Its fingerprint, for the website (the app's About box shows the same): ${keyFingerprint(pem)}`);
