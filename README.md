# Arcade Pocket

An offline-first mobile arcade shell built with Capacitor 8 and Vite. The first playable built-in title is 2048.

## Included
- Responsive library, game and settings screens
- Playable 2048 with touch swipes and keyboard controls
- Score, best score, undo, restart, win and game-over states
- Locally persisted board, score and preferences
- Four accent themes, native haptics, generated sound effects and reduced-motion option
- Local/system fonts and bundled assets. Gameplay requires no network
- GitHub Actions tests game rules and creates a production web build on every push

Orbit Dash and Hex Tiles are roadmap placeholders, not playable games. Community ZIP import/download and isolated third-party game execution are not implemented yet.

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

After changing web assets, run `npm run build && npx cap sync android`. Build the APK from Android Studio or run `cd android && ./gradlew assembleDebug`.

## Offline behavior
The app's web assets are bundled into the native application. Progress and preferences are stored in localStorage inside the app WebView. No account, server or connection is needed to play. Sound is generated locally with Web Audio. Haptics use Capacitor's native plugin when available.

## Community package security plan
Third-party packages must not execute inside the privileged launcher WebView. The future installer must validate a manifest and SHA-256 digest, enforce archive size limits, reject path traversal and symlinks, extract atomically into per-game storage, and launch each title in a separate restricted WebView with a narrow bridge. This security boundary is planned, not implemented in this release.
