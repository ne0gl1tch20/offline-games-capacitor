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
The catalog is `games/catalog.json`. Each game package contains an HTML entry point plus up to 29 CSS, JavaScript, image, audio, video, font or JSON assets. Every relative asset path has its own SHA-256 digest and is hosted under `games/<game-id>/`. The launcher bundles verified local assets into the game document at launch, so games remain self-contained and playable offline.

The installer validates IDs and relative paths, limits packages to 20 MB total and 5 MB per file, downloads each asset, verifies its digest and stores it in a version-specific cache. It only marks a game installed after every listed file passes verification. The runtime is sandboxed and has a restrictive Content Security Policy.

JavaScript ES modules, dynamic network fetches and community ZIP import are not enabled yet. Games should use classic scripts and package all runtime assets in the catalog. Community publishing will need archive size limits, path and symlink defenses, signed publisher metadata, per-game storage and a stronger permission review.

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

## Importing a game ZIP
Use **Import ZIP** in the game shelf to install a project directly from device storage. The import works offline. A ZIP can contain up to 30 game files, 20 MB extracted total and 5 MB per file. Unsafe traversal paths, duplicate paths, encrypted entries and symbolic links are rejected. Each extracted file receives a SHA-256 digest and is stored in its own offline cache.

Put `index.html` at the ZIP root, or include an optional `arcade-game.json` file to set metadata and the HTML entry path:

```json
{
  "title": "My Game",
  "description": "A small arcade game",
  "category": "ARCADE",
  "entry": "index.html"
}
```

Classic JavaScript scripts and local CSS, images, audio, video, fonts and JSON assets are supported. JavaScript ES modules and dynamic network fetches are not enabled in the sandbox.


## Pocket Studio

Open **Create** from the Game Shelf to start a small HTML game directly on the device. The editor includes a starter project, local draft autosave, a sandboxed preview, project checks, and ZIP export. The exported archive contains `arcade-game.json`, `index.html`, `style.css`, and `game.js`, ready for **Import ZIP**.

The starter format uses one HTML entry, one stylesheet, and one classic JavaScript file. Keep project assets local. ES modules and remote URL dependencies are not supported by the current offline player. Studio validates required document structure, local file references, file size limits, and unsupported dependencies before export.


### Visual game builder

Pocket Studio also includes a touch-first visual scene builder. Add headings, text, buttons, score counters, and emoji art to a portrait game canvas; select an element to edit its text, color, and size. Buttons can be wired to simple built-in actions: increment the score, change the background, or change their label. The scene is saved locally on the device.

Choose **Generate Code** to convert the scene into normal editable HTML, CSS, and JavaScript. From the Code Editor you can inspect the generated source, preview it, validate it, and export the standard installable ZIP. An empty scene is allowed when starting from a blank screen. The visual builder is intentionally a starter-level scene composer, not a full drag-and-drop game engine yet. It supports up to 24 scene elements, six local image assets, and three reusable starting templates.


The visual builder includes reusable Tap Score, Color Switch, and Quick Quiz templates. Its local asset library accepts up to six PNG, JPG, WebP, or GIF images, each up to 512 KB. Added images are embedded into the generated HTML so the exported game remains self-contained and playable offline.
