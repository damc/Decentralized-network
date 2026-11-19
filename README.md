# Enjoyable: the desktop app

The desktop app of a project that is still in progress. This first version shows that it's in progress, and keeps itself up to date: every few hours it checks for a new version, tells you when one is ready, and installs it only after asking you, and only if it's signed with the project's key.

## Building it

1. `npm ci`
2. `npm run desktop`: builds the app and starts it.
3. `npm run desktop:build`: builds the Linux installer (an AppImage) in `dist/desktop-release/`. The Windows installer needs Windows.

## Releases

1. For a tag such as `desktop-v0.1.0`, GitHub builds the Windows and Linux installers from this code (`.github/workflows/desktop.yml`).
2. Whoever holds the project's secret key signs them (`npm run desktop:sign -- <secret key file>`), which writes `latest.json` and `latest.json.sig`, and publishes all of them with the release.
3. Installed copies find the newest release at the address in `desktop/app.json`, and check its signature with the public key there before offering it.

## Checking an installer

GitHub attests every installer it builds here. To check that an installer you downloaded was built by GitHub from this repository's code, and not changed since, install GitHub's command line (`gh`) and run:

```
gh attestation verify <the installer> --repo damc/Decentralized-network
```

It names the workflow run and the commit the installer was built from.

The settings are in `desktop/app.json`, the version in `desktop/package.json`, and the code in `src/desktop/`.
