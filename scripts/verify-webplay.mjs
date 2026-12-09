import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
const root = process.cwd();
const manifest = JSON.parse(await readFile(resolve(root, "webplay/manifest.json"), "utf8"));
if (manifest.schemaVersion !== 1 || !manifest.files?.length) throw new Error("Web Play manifest schema is invalid.");
for (const file of manifest.files) {
  const content = await readFile(resolve(root, "webplay", file.path));
  const actual = createHash("sha256").update(content).digest("hex");
  if (actual !== file.sha256) throw new Error(`SHA-256 mismatch: ${file.path} (manifest ${file.sha256}, actual ${actual})`);
}
for (const required of ["index.html", "game.js", "style.css"]) {
  if (!manifest.files.some(file => file.path === required)) throw new Error(`Required Web Play asset missing from manifest: ${required}`);
}
console.log(`Web Play manifest verified: ${manifest.version}, ${manifest.files.length} assets.`);
