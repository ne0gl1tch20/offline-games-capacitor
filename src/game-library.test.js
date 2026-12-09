import test from "node:test";
import assert from "node:assert/strict";
import { validateCatalog } from "./game-library.js";

const valid = () => ({
  version: 1,
  games: [{
    id: "pocket-breakout",
    title: "Pocket Breakout",
    version: "1.0.0",
    entry: "index.html",
    files: [{ path: "index.html", sha256: "a".repeat(64) }]
  }]
});

test("accepts a well-formed self-contained HTML game package", () => {
  assert.equal(validateCatalog(valid()).games[0].id, "pocket-breakout");
});

test("rejects path traversal in package files", () => {
  const data = valid(); data.games[0].files[0].path = "../secret.html"; data.games[0].entry = "../secret.html";
  assert.throws(() => validateCatalog(data), /entry point|asset entry/);
});

test("rejects non-HTML entry points", () => {
  const data = valid(); data.games[0].entry = "main.js"; data.games[0].files[0].path = "main.js";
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
