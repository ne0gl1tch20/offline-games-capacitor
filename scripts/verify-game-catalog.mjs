import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, relative, sep } from "node:path";

const root = process.cwd();
const catalog = JSON.parse(await readFile(resolve(root, "games/catalog.json"), "utf8"));
if (!Array.isArray(catalog.games) || catalog.games.length > 80) throw new Error("Invalid game catalog.");
const ids = new Set();
for (const game of catalog.games) {
  if (!/^[a-z0-9-]{2,48}$/.test(game.id) || ids.has(game.id)) throw new Error("Invalid or duplicate game id: " + game.id);
  ids.add(game.id);
  if (!Array.isArray(game.files) || !game.files.length || !game.files.some(file => file.path === game.entry)) throw new Error("Missing entry file for " + game.id);
  for (const file of game.files) {
    if (file.path.startsWith("/") || file.path.includes("\\") || file.path.split("/").some(part => !part || part === "." || part === "..")) throw new Error("Unsafe path in " + game.id);
    const fullPath = resolve(root, "games", game.id, file.path);
    const rel = relative(resolve(root, "games", game.id), fullPath);
    if (rel.startsWith(".." + sep) || rel === "..") throw new Error("Path escapes game directory.");
    const content = await readFile(fullPath);
    const actual = createHash("sha256").update(content).digest("hex");
    if (actual !== file.sha256) throw new Error("SHA-256 mismatch: " + game.id + "/" + file.path + " expected " + file.sha256 + " got " + actual);
  }
}
console.log("Game catalog verified: " + catalog.games.length + " game(s), all package hashes match.");
