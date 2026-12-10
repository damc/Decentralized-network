/** The app's own small pages: the bar above the website, and what's shown when the website can't be reached. */

/** The bar's height in pixels; the website fills the rest of the window. */
export const TOOLBAR_HEIGHT = 44;

const STYLE = `
:root{color-scheme:light dark;--bg:#F7F6F2;--ink:#1F1E1B;--muted:#615D55;--rule:#DEDAD1}
@media (prefers-color-scheme:dark){:root{--bg:#1A1A18;--ink:#E7E3DB;--muted:#A39E94;--rule:#363430}}
html,body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.4 system-ui,sans-serif}`;

/**
 * The bar: a back button, why the app looks like the website, and (with `learnMore`) a link to the page that
 * explains why it's an app to keep. Its script talks to the app through window.desktop (toolbar-preload.cts).
 */
export function toolbarPage(siteName: string | null, learnMore: boolean): string {
  const name = siteName ?? "the website";
  // A button, not a link: the page opens below, in the website's part of the window, not in the bar.
  const link = learnMore ? `<button type="button" id="learn-more" class="link">Learn more</button>` : "";
  return page(`<style>${STYLE}
body{display:flex;align-items:center;gap:12px;height:${TOOLBAR_HEIGHT}px;padding:0 12px;box-sizing:border-box;border-bottom:1px solid var(--rule);overflow:hidden;user-select:none}
button{flex:none;white-space:nowrap;min-height:30px;padding:0 12px;border:1px solid var(--rule);border-radius:999px;background:transparent;color:var(--ink);font:inherit;cursor:pointer}
button:disabled{opacity:.4;cursor:default}
p{margin:0;flex:0 1 auto;min-width:0;color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
button.link{min-height:0;padding:0;border:0;border-radius:0;font-size:13px;text-decoration:underline}
#about{margin-left:auto}
.status:empty{display:none}.status{color:var(--ink);font-weight:600}</style>
<button type="button" id="back" disabled aria-label="Back">← Back</button>
<p>This app shows the same pages as ${escapeHtml(name)}. Keep it installed: a coming update will let it tell you when enough people have joined.</p>${link}
<p class="status" id="status" role="status"></p>
<button type="button" id="about">About</button>
<script>
document.getElementById("about").addEventListener("click", () => window.desktop.about());
document.getElementById("learn-more")?.addEventListener("click", () => window.desktop.learnMore());
const back = document.getElementById("back");
back.addEventListener("click", () => window.desktop.back());
window.desktop.onState((state) => { back.disabled = !state.canGoBack; });
window.desktop.onStatus((message) => { document.getElementById("status").textContent = message; });
</script>`);
}

/** Shown in place of the website when it can't be loaded: why, and a way to try again. */
export function unreachablePage(siteUrl: string, reason: string): string {
  return message("Can’t show the website", `<p>The website can’t be reached right now. Check your internet connection, then try again.</p><p><a href="${escapeHtml(siteUrl)}">Try again</a></p><p class="meta">${escapeHtml(reason)}</p>`);
}

/**
 * Shown by a version of the app that has no website to show yet (no siteUrl in app.json): the app is in
 * progress, and keeps itself up to date meanwhile (Damian, 2026-11-19: the first public version).
 */
export function inProgressPage(name: string): string {
  return message(`${escapeHtml(name)} is in progress`, `<p>This first version of the app doesn’t do much yet. It keeps itself up to date: when a new version is ready, it tells you, and asks before installing it.</p><p>You can close this window. The app keeps running in the tray, so it can tell you about the new version.</p>`);
}

function message(title: string, body: string): string {
  return page(`<style>${STYLE}body{padding:15vh 24px}main{max-width:32em;margin:0 auto}h1{font-size:22px}a{color:inherit}.meta{color:var(--muted);font-size:13px}</style>
<main><h1>${title}</h1>${body}</main>`);
}

function page(body: string): string {
  return `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>App</title></head><body>${body}</body></html>`)}`;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
