import test from "node:test";
import assert from "node:assert/strict";
import { validateCatalog } from "./game-library.js";

const valid = () => ({
  version: 1,
  games: [{
    id: "pocket-breakout",
    title: "Pocket Breakout",
    version: "1.1.0",
    entry: "index.html",
    files: [
      { path: "index.html", sha256: "a".repeat(64) },
      { path: "styles/game.css", sha256: "b".repeat(64) },
      { path: "scripts/game.js", sha256: "c".repeat(64) },
      { path: "assets/ball.webp", sha256: "d".repeat(64) }
    ]
  }]
});

test("accepts a multi-file offline game package", () => {
  const game = validateCatalog(valid()).games[0];
  assert.equal(game.files.length, 4);
  assert.equal(game.entry, "index.html");
});

test("rejects path traversal in package files", () => {
  const data = valid(); data.games[0].files[1].path = "../secret.js";
  assert.throws(() => validateCatalog(data), /asset entry/);
});

test("rejects an entry point that is not included in the package", () => {
  const data = valid(); data.games[0].entry = "missing.html";
  assert.throws(() => validateCatalog(data), /entry point/);
});

test("rejects non-HTML entry points", () => {
  const data = valid(); data.games[0].entry = "scripts/game.js";
  assert.throws(() => validateCatalog(data), /entry point/);
});

test("rejects malformed integrity hashes", () => {
  const data = valid(); data.games[0].files[0].sha256 = "not-a-hash";
  assert.throws(() => validateCatalog(data), /asset entry/);
});

test("rejects duplicate game identifiers", () => {
  const data = valid(); data.games.push({ ...data.games[0] });
  assert.throws(() => validateCatalog(data), /invalid/);
});

test("rejects duplicate paths inside a package", () => {
  const data = valid(); data.games[0].files.push({ ...data.games[0].files[1] });
  assert.throws(() => validateCatalog(data), /asset entry/);
});

test("rejects packages with more than 30 files", () => {
  const data = valid();
  while (data.games[0].files.length <= 30) {
    const n = data.games[0].files.length;
    data.games[0].files.push({ path: "assets/file-" + n + ".png", sha256: "e".repeat(64) });
  }
  assert.throws(() => validateCatalog(data), /invalid/);
});
