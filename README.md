# Offline Games

An Android-first collection of original games built into one Capacitor 8 application.

## Product rules
- The app contains only games made for this project.
- Every included game launches without an internet connection.
- Saves and preferences remain on the device.
- Internet access is reserved for checking and receiving game-content updates.
- No marketplace, community uploads, game editor, studio, accounts or mandatory network services.

## Current built-in games
- 2048
- Orbit Dash
- Hex Tiles

## Stack
- Capacitor 8 + Vite
- HTML, CSS and JavaScript
- Canvas for lightweight arcade rendering
- LocalStorage for current game progress and preferences
- Capacitor Haptics and Status Bar integration

## Development
```sh
npm install
npm test
npm run dev
npm run build
npx cap sync android
```

## Android behavior
The native status bar is kept outside the WebView. Layout uses safe-area insets and a fixed bottom navigation that stays clear of Android gesture navigation. Gameplay is touch-first and portrait-oriented.

## Update architecture
The launcher and bundled games remain available if the update endpoint is offline. The update channel is versioned separately from gameplay. Future game-content updates must be downloaded to a staging location, SHA-256 verified, validated against a strict manifest and activated atomically. A failed or interrupted update must never replace the last working game version. Saves must be migrated separately and never overwritten by content updates.

## Scope exclusions
This is not a game marketplace or game-making studio. It does not accept third-party game packages or require users to download games before first play.
