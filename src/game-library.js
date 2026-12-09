const OWNER = "ne0gl1tch20";
const REPO = "offline-games-capacitor";
const BRANCH = "main";
const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/`;
const CATALOG_URL = RAW + "games/catalog.json";
const CATALOG_CACHE = "arcade-catalog-v1";
const INSTALLED_KEY = "arcade-installed-v1";
const safePath = value => typeof value === "string" && value.length < 180 && !value.startsWith("/") && !value.includes("\\") && value.split("/").every(part => part && part !== "." && part !== "..");
const cacheKey = (game, path) => `https://arcade-pocket.invalid/${game.id}/${game.version}/${path}`;
function installedState() { try { return JSON.parse(localStorage.getItem(INSTALLED_KEY) || "{}") || {}; } catch { return {}; } }
function saveInstalled(value) { localStorage.setItem(INSTALLED_KEY, JSON.stringify(value)); }
async function digest(text) {
  if (!crypto?.subtle) throw new Error("This device cannot verify game downloads.");
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2, "0")).join("");
}
export function validateCatalog(data) {
  if (!data || !Array.isArray(data.games) || data.games.length > 80) throw new Error("The game catalog is not valid.");
  const ids = new Set();
  for (const game of data.games) {
    if (!/^[a-z0-9-]{2,48}$/.test(game.id) || ids.has(game.id) || typeof game.title !== "string" || game.title.length > 60 || !Array.isArray(game.files) || game.files.length !== 1) throw new Error("A game entry in the catalog is invalid.");
    ids.add(game.id);
    if (!safePath(game.entry) || !game.entry.toLowerCase().endsWith(".html") || game.files[0]?.path !== game.entry) throw new Error("A game entry point is invalid.");
    for (const file of game.files) if (!safePath(file.path) || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error("A game asset entry is invalid.");
  }
  return data;
}
export async function loadCatalog() {
  const cache = await caches.open(CATALOG_CACHE);
  try {
    const response = await fetch(CATALOG_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("Catalog unavailable (" + response.status + ").");
    const text = await response.text();
    const data = validateCatalog(JSON.parse(text));
    await cache.put(CATALOG_URL, new Response(text, { headers: { "content-type": "application/json" } }));
    return { ...data, source: "online" };
  } catch (error) {
    const cached = await cache.match(CATALOG_URL);
    if (!cached) throw error;
    return { ...validateCatalog(await cached.json()), source: "cached" };
  }
}
export function getInstalledGames() { return installedState(); }
export async function installGame(game, onProgress = () => {}) {
  if (!navigator.onLine) throw new Error("Connect once to download this game. Installed games work offline.");
  const cacheName = `arcade-game-${game.id}-${game.version}`;
  const stageName = `arcade-stage-${game.id}-${game.version}-${Date.now()}`;
  const stage = await caches.open(stageName);
  try {
    let totalBytes = 0;
    for (let i = 0; i < game.files.length; i++) {
      const file = game.files[i], key = cacheKey(game, file.path);
      onProgress({ current: i + 1, total: game.files.length, stage: "download", file: file.path });
      const remote = await fetch(RAW + "games/" + game.id + "/" + file.path, { cache: "no-store" });
      if (!remote.ok) throw new Error("Could not download " + file.path + ".");
      const declaredSize = Number(remote.headers.get("content-length") || 0);
      if (declaredSize > 5 * 1024 * 1024) throw new Error("A game file is larger than the 5 MB per-file limit.");
      const body = await remote.text();
      const byteLength = new TextEncoder().encode(body).byteLength;
      totalBytes += byteLength;
      if (byteLength > 5 * 1024 * 1024 || totalBytes > 20 * 1024 * 1024) throw new Error("This game exceeds the download size limit.");
      if (await digest(body) !== file.sha256) throw new Error("Integrity check failed for " + file.path + ".");
      await stage.put(key, new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } }));
    }
    const finalCache = await caches.open(cacheName);
    for (const file of game.files) {
      const key = cacheKey(game, file.path), response = await stage.match(key);
      if (!response) throw new Error("A verified game file is missing from staging.");
      await finalCache.put(key, response);
    }
    const installed = installedState();
    const previous = installed[game.id];
    installed[game.id] = { version: game.version, title: game.title, installedAt: Date.now(), cacheName };
    saveInstalled(installed);
    if (previous?.cacheName && previous.cacheName !== cacheName) await caches.delete(previous.cacheName);
    await caches.delete(stageName);
    onProgress({ stage: "complete", title: game.title });
    return installed[game.id];
  } catch (error) {
    await caches.delete(stageName);
    if (installedState()[game.id]?.cacheName !== cacheName) await caches.delete(cacheName);
    throw error;
  }
}
export async function getInstalledGameDocument(game) {
  const installed = installedState()[game.id];
  if (!installed || installed.version !== game.version) throw new Error("Install this game before opening it.");
  const cache = await caches.open(installed.cacheName);
  const entry = await cache.match(cacheKey(game, game.entry));
  if (!entry) throw new Error("The installed game files are incomplete.");
  let html = await entry.text();
  const csp = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; media-src data:; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; worker-src 'none';\">";
  html = html.replace(/<head([^>]*)>/i, match => match + csp);
  return html;
}
export async function removeInstalledGame(id) {
  const installed = installedState();
  const item = installed[id];
  if (!item) return;
  await caches.delete(item.cacheName);
  delete installed[id];
  saveInstalled(installed);
}
