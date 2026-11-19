import type { Session } from "electron";

/**
 * What the website may do in the app, without being asked: show notifications (the app tells its person
 * when enough people have joined), keep the person's posts as files in a folder they pick themselves, copy
 * a link, and show a video on the whole screen.
 */
const ALLOWED = new Set(["notifications", "fileSystem", "clipboard-sanitized-write", "fullscreen"]);

/**
 * Refuses everything else a page can ask a browser for: the camera, the microphone, the location, and so
 * on. Left alone, the engine the app is built on would allow every one of them without asking, to any page.
 * Only the website's own pages get what's allowed.
 */
export function limitPermissions(session: Session, siteUrl: string | null): void {
  const own = (url: string | undefined) => siteUrl !== null && url !== undefined && URL.canParse(url) && new URL(url).origin === new URL(siteUrl).origin;
  session.setPermissionRequestHandler((_contents, permission, allow, details) => allow(ALLOWED.has(permission) && own(details.requestingUrl)));
  session.setPermissionCheckHandler((_contents, permission, requestingOrigin) => ALLOWED.has(permission) && own(requestingOrigin));
}
