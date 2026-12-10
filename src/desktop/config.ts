import { readFileSync } from "node:fs";

/**
 * The desktop app's settings, from `app.json` next to its code (desktop/app.json in this project).
 * The app is a copy of the website: it shows the site's pages from `siteUrl`, and takes updates from
 * `updates.url`, trusting only those signed with the secret key matching `updates.publicKey`.
 * `learnMorePage` (a path on the website) is the page the bar's "Learn more" opens: why it's an app to keep.
 */
export type DesktopConfig = { siteUrl: string | null; siteName: string | null; learnMorePage: string | null; updates: UpdateSource | null };

export type UpdateSource = { url: string; publicKey: string };

/** DESKTOP_SITE_URL overrides the site's address, for trying the app with the site running on this computer. */
export function readDesktopConfig(file: string, env: NodeJS.ProcessEnv): DesktopConfig {
  const saved = JSON.parse(readFileSync(file, "utf8")) as Partial<DesktopConfig>;
  const siteUrl = env.DESKTOP_SITE_URL ?? saved.siteUrl ?? null;
  if (siteUrl !== null && !/^https?:\/\/[^/]+/.test(siteUrl)) throw new Error(`${file}: "siteUrl" should be the website's address (got ${JSON.stringify(siteUrl)})`);
  const learnMorePage = saved.learnMorePage ?? null;
  if (learnMorePage !== null && !learnMorePage.startsWith("/")) throw new Error(`${file}: "learnMorePage" should be a page of the website, like /why-an-app (got ${JSON.stringify(learnMorePage)})`);
  const updates = saved.updates ?? null;
  // Plain http only for this computer, to try updates out (tmp/update-check); the signature protects updates either way.
  const address = /^(https:\/\/|http:\/\/127\.0\.0\.1[:/])/;
  if (updates !== null && (!address.test(updates.url) || !updates.publicKey?.includes("BEGIN PUBLIC KEY"))) {
    throw new Error(`${file}: "updates" needs an https "url" and the signing key's "publicKey" (PEM)`);
  }
  return { siteUrl: siteUrl?.replace(/\/+$/, "") ?? null, siteName: saved.siteName ?? null, learnMorePage, updates };
}
