import { fileURLToPath } from "node:url";

/**
 * The project folder, found from this file's place in dist/app/desktop/release/. The desktop app's own copy of
 * it, so the app and its release scripts build on their own (tsconfig.desktop.json), as in the public repository.
 */
export function projectRoot(): string {
  return fileURLToPath(new URL("../../../../", import.meta.url));
}
