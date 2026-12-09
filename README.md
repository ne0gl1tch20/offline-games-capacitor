# Arcade Pocket

An offline-first mobile arcade shell built with Capacitor 8 and Vite. Built-in games: 2048, Orbit Dash and Hex Tiles. Orbit Dash is a three-lane endless dodger; Hex Tiles is an adjacent-number merge puzzle.

## Included
- Responsive library and settings panels with fixed app chrome\n- Android status bar is kept outside the WebView content; the app respects display cutouts and bottom gesture insets\n- Lightweight canvas gameplay scales to device pixel ratio (capped at 2) and cleans up animation loops when leaving a game
- Game title, scores, undo/restart controls and the game board stay inside the viewport; only long library/settings content scrolls
- Playable 2048 with touch swipes and keyboard controls
- Score, best score, undo, restart, win and game-over states
- Locally persisted native-app board, score and preferences
- Four accent themes, native haptics, generated sound effects and reduced-motion option
- GitHub Actions tests game rules, validates Web Play SHA-256 hashes, builds the web app and compiles a debug APK

## Web Play Sync
- The standalone browser game lives in `webplay/`.
- The app checks `webplay/manifest.json` on GitHub and downloads only files whose SHA-256 digest changed.
- Every downloaded asset is hash-verified before the new version is activated.
- Files are staged in Cache Storage. The active version pointer changes only after all required files pass validation; a failed sync keeps the previous version active.
- Synced Web Play launches from a sandboxed iframe with network access disabled, so the downloaded copy runs offline.
- Web Play asset updates do not touch native-app save data.
- Android APK releases remain separate: [GitHub Releases](https://github.com/ne0gl1tch20/offline-games-capacitor/releases).

## Publish the browser website
The app's sync endpoint does not depend on GitHub Pages. To publish the standalone browser game as a website, open repository **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. Then add or run a Pages deployment workflow using `webplay/` as the artifact directory. The repository integration could not enable Pages because GitHub denied the required repository-settings permission.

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
npx cap open android
```

After changing launcher assets, run `npm run build && npx cap sync android`. Build the APK from Android Studio or run `cd android && ./gradlew assembleDebug`.

## Offline behavior
Launcher assets are bundled into the native application. Progress and preferences are stored locally in the app WebView. Synced Web Play assets are stored separately in Cache Storage. Neither requires a connection after the relevant assets have been downloaded. Sound is generated locally with Web Audio. Haptics use Capacitor's native plugin when available.

## Not implemented yet
Orbit Dash and Hex Tiles are roadmap placeholders. Community ZIP import/download and isolated third-party game execution are not implemented. The security boundary for community packages remains a required future step: manifest validation, archive limits, path traversal and symlink rejection, atomic extraction, per-game storage and a restricted runtime.
