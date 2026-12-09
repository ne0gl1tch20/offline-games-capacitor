# Arcade Pocket

An offline-first mobile arcade built with Capacitor 8 and Vite. It combines built-in games, a verified download shelf and a separate synced Web Play experience.

## Included
- Built-in 2048, Orbit Dash and Hex Tiles.
- Download shelf with Pocket Breakout as the first installable mini-game.
- SHA-256 verification for every downloaded game file.
- Game files stored in versioned Cache Storage; installed games launch without a network connection.
- Downloaded games run in a sandboxed iframe with scripts enabled but no same-origin access or network permissions.
- Android status bar stays outside the WebView content; the layout respects safe areas and gesture navigation.
- Responsive touch-first gameplay, fixed game controls and a scrollable library.
- Local 2048 progress, themes, haptics, sound effects and reduced-motion setting.
- CI checks game rules, Web Play hashes and downloaded-game package hashes, then builds the web app and debug APK.

## Downloadable game package format
The catalog is `games/catalog.json`. Each game currently ships as one self-contained HTML file with a SHA-256 digest. Files are hosted under `games/<game-id>/`. Multi-file asset bundles and ZIP projects are the next expansion, not yet supported by the player.

The installer validates IDs and relative paths, limits packages to 20 MB total and 5 MB per file, downloads each asset, verifies its digest and stores it in a version-specific cache. It only marks a game installed after every listed file passes verification. The runtime is sandboxed and has a restrictive Content Security Policy.

Community ZIP import, third-party publishing and remote community catalogs are not enabled yet. They need archive size limits, path and symlink defenses, signed publisher metadata, per-game storage and a stronger permission review before being exposed.

## Web Play Sync
- The standalone browser game lives in `webplay/`.
- The app checks `webplay/manifest.json` and downloads only changed assets.
- Every asset is hash-verified before activation.
- Assets are staged in Cache Storage and the active version changes only after validation. A failed sync keeps the previous version active.
- Web Play runs in a sandboxed iframe and its saves remain separate from native-app saves.
- APK releases are separate: [GitHub Releases](https://github.com/ne0gl1tch20/offline-games-capacitor/releases).

## Run locally
```sh
npm install
npm test
npm run dev
npm run build
```

## Android
```sh
npm install
npm run build
npx cap add android
npx cap sync android
```

After changing web assets, run `npm run build && npx cap sync android`. Build the APK from Android Studio or run `cd android && ./gradlew assembleDebug`.

## Offline behavior
The launcher is bundled in the app. Installed game files and synced Web Play assets are stored separately in Cache Storage. Once downloaded, those games can be launched offline. The catalog can fall back to its last cached copy, but first-time game downloads require a connection.
