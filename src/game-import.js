import { unzipSync } from "fflate";
import { getImportedGames, saveImportedGame } from "./game-library.js";

const MAX_ARCHIVE_BYTES = 12 * 1024 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 30;
const MANIFEST = "arcade-game.json";
const MIME_EXTENSIONS = new Set(["html","css","js","json","png","jpg","jpeg","webp","gif","svg","ico","mp3","ogg","wav","mp4","webm","woff","woff2","ttf","otf"]);

export function isSafeArchivePath(path) {
  if (typeof path !== "string" || !path || path.length > 180 || path.startsWith("/") || path.includes("\\") || /^[a-z]:/i.test(path)) return false;
  const parts = path.split("/");
  return parts.every(part => part && part !== "." && part !== ".." && !part.includes("\0") && !["__proto__", "prototype", "constructor"].includes(part));
}
export function validateArchiveEntries(entries) {
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > MAX_FILES + 1) throw new Error("A game ZIP can contain at most 30 game files plus its optional manifest.");
  const paths = new Set();
  let total = 0, files = 0;
  for (const entry of entries) {
    const name = entry.name;
    if (typeof name !== "string" || name.endsWith("/")) continue;
    if (!isSafeArchivePath(name)) throw new Error("Unsafe path in ZIP: " + String(name).slice(0, 80));
    if (paths.has(name)) throw new Error("The ZIP contains a duplicate file: " + name);
    paths.add(name);
    if (name === MANIFEST) continue;
    files++;
    const size = Number(entry.originalSize);
    if (!Number.isSafeInteger(size) || size < 0 || size > MAX_FILE_BYTES) throw new Error("Each game file must be 5 MB or smaller: " + name);
    total += size;
    if (total > MAX_TOTAL_BYTES) throw new Error("The extracted game is larger than the 20 MB limit.");
    if (entry.flag & 1) throw new Error("Encrypted ZIP files are not supported.");
    const unixType = entry.os === 3 ? ((Number(entry.attrs) >>> 16) & 0xf000) : 0;
    if (unixType === 0xa000) throw new Error("Symbolic links are not allowed in game ZIPs.");
  }
  if (!files || files > MAX_FILES) throw new Error("A game ZIP must contain 1 to 30 game files.");
  return { files, totalBytes: total };
}
function cleanMetadata(value, fallbackTitle) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("The game manifest must be a JSON object.");
  const title = typeof value.title === "string" ? value.title.trim() : fallbackTitle;
  if (!title || title.length > 60) throw new Error("Game title must be between 1 and 60 characters.");
  const description = typeof value.description === "string" ? value.description.trim() : "Imported game, stored on this device.";
  if (description.length > 180) throw new Error("Game description must be 180 characters or less.");
  const category = typeof value.category === "string" ? value.category.trim().toUpperCase() : "IMPORTED";
  if (!category || category.length > 24) throw new Error("Game category must be 24 characters or less.");
  const entry = typeof value.entry === "string" ? value.entry : "index.html";
  if (!isSafeArchivePath(entry) || !entry.toLowerCase().endsWith(".html")) throw new Error("The game entry must be a safe relative HTML path.");
  return { title, description, category, entry };
}
function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 28) || "game";
}
async function sha256(bytes) {
  const result = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(result)].map(value => value.toString(16).padStart(2, "0")).join("");
}
const mimeFor = path => {
  const ext = path.split(".").pop().toLowerCase();
  return ({ html:"text/html", css:"text/css", js:"text/javascript", json:"application/json", png:"image/png", jpg:"image/jpeg", jpeg:"image/jpeg", webp:"image/webp", gif:"image/gif", svg:"image/svg+xml", ico:"image/x-icon", mp3:"audio/mpeg", ogg:"audio/ogg", wav:"audio/wav", mp4:"video/mp4", webm:"video/webm", woff:"font/woff", woff2:"font/woff2", ttf:"font/ttf", otf:"font/otf" })[ext] || "application/octet-stream";
};
export function extractArchiveBytes(compressed) {
  if (!(compressed instanceof Uint8Array) || compressed.byteLength < 1 || compressed.byteLength > MAX_ARCHIVE_BYTES) throw new Error("ZIP files must be 12 MB or smaller.");
  let extracted;
  const accepted = [];
  let preflightTotal = 0, preflightFiles = 0, archiveEntries = 0;
  try {
    extracted = unzipSync(compressed, {
      filter(entry) {
        archiveEntries++;
        if (archiveEntries > MAX_FILES + 64) throw new Error("The ZIP contains too many directory or file entries.");
        const isDirectory = entry.name.endsWith("/");
        const path = isDirectory ? entry.name.slice(0, -1) : entry.name;
        if (!isSafeArchivePath(path)) throw new Error("Unsafe path in ZIP: " + entry.name);
        if (isDirectory) return false;
        const size = Number(entry.originalSize);
        if (!Number.isSafeInteger(size) || size < 0 || size > MAX_FILE_BYTES) throw new Error("Each game file must be 5 MB or smaller: " + entry.name);
        if (entry.flag & 1) throw new Error("Encrypted ZIP files are not supported.");
        const unixType = entry.os === 3 ? ((Number(entry.attrs) >>> 16) & 0xf000) : 0;
        if (unixType === 0xa000) throw new Error("Symbolic links are not allowed in game ZIPs.");
        if (accepted.some(item => item.name === entry.name)) throw new Error("The ZIP contains a duplicate file: " + entry.name);
        accepted.push(entry);
        if (entry.name !== MANIFEST) { preflightFiles++; preflightTotal += size; }
        if (preflightFiles > MAX_FILES || preflightTotal > MAX_TOTAL_BYTES || accepted.length > MAX_FILES + 1) throw new Error("The ZIP exceeds the game package limits.");
        return true;
      }
    });
    validateArchiveEntries(accepted);
  } catch (error) {
    throw new Error(error?.message || "The ZIP could not be opened. Check that it is a valid, unencrypted ZIP file.");
  }
  if (Object.keys(extracted).length !== accepted.length) throw new Error("Some files in the ZIP could not be extracted.");
  return extracted;
}
export async function importGameArchive(file, onProgress = () => {}) {
  if (!file || !/\\.zip$/i.test(file.name || "")) throw new Error("Choose a .zip game project.");
  if (!Number.isFinite(file.size) || file.size < 1 || file.size > MAX_ARCHIVE_BYTES) throw new Error("ZIP files must be 12 MB or smaller.");
  if (!crypto?.subtle) throw new Error("This device cannot verify imported game files.");
  onProgress({ stage: "reading" });
  const compressed = new Uint8Array(await file.arrayBuffer());
  let metadata = null;
  const extracted = extractArchiveBytes(compressed);
  const manifestBytes = extracted[MANIFEST];
  if (manifestBytes) {
    try { metadata = JSON.parse(new TextDecoder().decode(manifestBytes)); }
    catch { throw new Error("arcade-game.json contains invalid JSON."); }
  }
  const fallbackTitle = (file.name || "Imported game").replace(/\.zip$/i, "").slice(0, 60);
  const info = cleanMetadata(metadata || {}, fallbackTitle);
  const filePaths = Object.keys(extracted).filter(path => path !== MANIFEST);
  if (!filePaths.includes(info.entry)) throw new Error("The selected entry file is missing: " + info.entry);
  if (!filePaths.some(path => path.toLowerCase().endsWith(".html")) || !info.entry.toLowerCase().endsWith(".html")) throw new Error("The ZIP needs an HTML game entry point.");
  const id = "import-" + slugify(info.title) + "-" + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const game = {
    id, title: info.title, description: info.description, category: info.category,
    version: "1.0.0", entry: info.entry, source: "imported", files: []
  };
  const cacheName = "arcade-game-" + id + "-" + game.version;
  const stageName = "arcade-import-stage-" + id;
  const stage = await caches.open(stageName);
  try {
    let totalBytes = 0;
    for (let i = 0; i < filePaths.length; i++) {
      const path = filePaths[i], bytes = extracted[path];
      if (!MIME_EXTENSIONS.has(path.split(".").pop().toLowerCase())) throw new Error("Unsupported game asset type: " + path);
      totalBytes += bytes.byteLength;
      if (bytes.byteLength > MAX_FILE_BYTES || totalBytes > MAX_TOTAL_BYTES) throw new Error("The extracted game exceeds the storage limits.");
      const sha = await sha256(bytes);
      game.files.push({ path, sha256: sha });
      await stage.put("https://arcade-pocket.invalid/" + id + "/" + game.version + "/" + path, new Response(bytes, { headers: { "content-type": mimeFor(path) } }));
      onProgress({ stage: "verifying", current: i + 1, total: filePaths.length, file: path });
    }
    const finalCache = await caches.open(cacheName);
    for (const item of game.files) {
      const key = "https://arcade-pocket.invalid/" + id + "/" + game.version + "/" + item.path;
      const response = await stage.match(key);
      if (!response) throw new Error("An extracted game file is missing: " + item.path);
      await finalCache.put(key, response);
    }
    await saveImportedGame(game, { cacheName, fileCount: game.files.length, totalBytes });
    await caches.delete(stageName);
    onProgress({ stage: "complete", title: game.title });
    return game;
  } catch (error) {
    await caches.delete(stageName);
    if (!getImportedGames().some(item => item.id === id)) await caches.delete(cacheName);
    throw error;
  }
}
