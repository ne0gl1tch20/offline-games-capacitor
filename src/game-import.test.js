import test from "node:test";
import assert from "node:assert/strict";
import { isSafeArchivePath, validateArchiveEntries, extractArchiveBytes } from "./game-import.js";
import { zipSync, strToU8 } from "fflate";
const entry = (name, originalSize = 100, extra = {}) => ({ name, originalSize, size: Math.max(1, originalSize / 2), os: 0, attrs: 0, flag: 0, ...extra });
test("accepts normal HTML archive and manifest", () => { const result = validateArchiveEntries([entry("index.html",500),entry("assets/game.css",200),entry("assets/game.js",800),entry("arcade-game.json",120)]); assert.equal(result.files,3); assert.equal(result.totalBytes,1500); });
test("rejects unsafe paths", () => { assert.equal(isSafeArchivePath("assets/sprites/player.webp"),true); for (const path of ["../secret.js","/index.html","assets/../../x","C:/game/index.html","assets\\\\game.js","assets//game.js"]) assert.equal(isSafeArchivePath(path),false,path); });
test("rejects duplicate paths", () => assert.throws(() => validateArchiveEntries([entry("index.html"),entry("index.html")]),/duplicate/));
test("rejects a file over 5 MB", () => assert.throws(() => validateArchiveEntries([entry("index.html",5*1024*1024+1)]),/5 MB/));
test("rejects packages over 20 MB", () => { const entries=Array.from({length:5},(_,i)=>entry("asset-"+i+".bin",5*1024*1024)); assert.throws(()=>validateArchiveEntries(entries),/20 MB/); });
test("rejects more than 30 files", () => { const entries=Array.from({length:31},(_,i)=>entry("asset-"+i+".js")); assert.throws(()=>validateArchiveEntries(entries),/30 game files/); });
test("rejects encrypted ZIP entries", () => assert.throws(() => validateArchiveEntries([entry("index.html",100,{flag:1})]),/Encrypted/));
test("rejects symbolic links", () => assert.throws(() => validateArchiveEntries([entry("index.html",100,{os:3,attrs:0xa0000000})]),/Symbolic links/));

test("rejects prototype-sensitive ZIP paths", () => { for (const path of ["__proto__/index.html", "assets/__proto__/game.js", "prototype/game.js"]) assert.equal(isSafeArchivePath(path), false, path); });

test("extracts a real ZIP archive and preserves nested game assets", () => {
  const archive = zipSync({
    "index.html": strToU8("<!doctype html><title>Test</title>"),
    "styles/game.css": strToU8("body{margin:0}"),
    "scripts/game.js": strToU8("console.log('ready')")
  });
  const files = extractArchiveBytes(archive);
  assert.equal(new TextDecoder().decode(files["index.html"]), "<!doctype html><title>Test</title>");
  assert.equal(new TextDecoder().decode(files["styles/game.css"]), "body{margin:0}");
});
test("rejects traversal paths in a real ZIP archive", () => {
  const archive = zipSync({ "../escape.js": strToU8("nope"), "index.html": strToU8("<h1>nope</h1>") });
  assert.throws(() => extractArchiveBytes(archive), /Unsafe path/);
});
