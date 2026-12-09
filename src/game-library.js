const OWNER = "ne0gl1tch20";
const REPO = "offline-games-capacitor";
const BRANCH = "main";
const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/`;
const CATALOG_URL = RAW + "games/catalog.json";
const CATALOG_CACHE = "arcade-catalog-v1";
const INSTALLED_KEY = "arcade-installed-v1";
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_PACKAGE_BYTES = 20 * 1024 * 1024;
const MAX_PACKAGE_FILES = 30;
const safePath = value => typeof value === "string" && value.length < 180 && !value.startsWith("/") && !value.includes("\\") && value.split("/").every(part => part && part !== "." && part !== "..");
const cacheKey = (game, path) => `https://arcade-pocket.invalid/${game.id}/${game.version}/${path}`;
const MIME = {
  html:"text/html", css:"text/css", js:"text/javascript", mjs:"text/javascript",
  json:"application/json", png:"image/png", jpg:"image/jpeg", jpeg:"image/jpeg",
  webp:"image/webp", gif:"image/gif", svg:"image/svg+xml", ico:"image/x-icon",
  mp3:"audio/mpeg", ogg:"audio/ogg", wav:"audio/wav", mp4:"video/mp4",
  webm:"video/webm", woff:"font/woff", woff2:"font/woff2", ttf:"font/ttf", otf:"font/otf"
};
function mimeFor(path) { const ext = path.split(".").pop().toLowerCase(); return MIME[ext] || "application/octet-stream"; }
function installedState() { try { return JSON.parse(localStorage.getItem(INSTALLED_KEY) || "{}") || {}; } catch { return {}; } }
function saveInstalled(value) { localStorage.setItem(INSTALLED_KEY, JSON.stringify(value)); }
async function digest(bytes) {
  if (!crypto?.subtle) throw new Error("This device cannot verify game downloads.");
  const input = bytes instanceof ArrayBuffer ? bytes : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const hash = await crypto.subtle.digest("SHA-256", input);
  return [...new Uint8Array(hash)].map(n => n.toString(16).padStart(2, "0")).join("");
}
export function validateCatalog(data) {
  if (!data || !Array.isArray(data.games) || data.games.length > 80) throw new Error("The game catalog is not valid.");
  const ids = new Set();
  for (const game of data.games) {
    if (!/^[a-z0-9-]{2,48}$/.test(game.id) || ids.has(game.id) || typeof game.title !== "string" || !game.title.trim() || game.title.length > 60 || !Array.isArray(game.files) || !game.files.length || game.files.length > MAX_PACKAGE_FILES) throw new Error("A game entry in the catalog is invalid.");
    ids.add(game.id);
    if (!safePath(game.entry) || !game.entry.toLowerCase().endsWith(".html") || !game.files.some(file => file.path === game.entry)) throw new Error("A game entry point is invalid.");
    const paths = new Set();
    for (const file of game.files) {
      if (!safePath(file.path) || paths.has(file.path) || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error("A game asset entry is invalid.");
      paths.add(file.path);
    }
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
const IMPORTED_KEY = "arcade-imported-games-v1";
export function getImportedGames() {
  try {
    const items = JSON.parse(localStorage.getItem(IMPORTED_KEY) || "[]");
    const installed = installedState();
    return Array.isArray(items) ? items.filter(game => installed[game.id]?.version === game.version).map(game => ({ ...game, source: "imported" })) : [];
  } catch { return []; }
}
export async function saveImportedGame(game, installInfo) {
  const imported = getImportedGames().filter(item => item.id !== game.id);
  const installed = installedState();
  const previous = installed[game.id];
  imported.push(game);
  try {
    localStorage.setItem(IMPORTED_KEY, JSON.stringify(imported));
    installed[game.id] = { version: game.version, title: game.title, installedAt: Date.now(), ...installInfo };
    saveInstalled(installed);
  } catch (error) {
    localStorage.setItem(IMPORTED_KEY, JSON.stringify(imported.filter(item => item.id !== game.id)));
    throw new Error("Not enough app storage to save this imported game.");
  }
  if (previous?.cacheName && previous.cacheName !== installInfo.cacheName) await caches.delete(previous.cacheName);
}
export async function installGame(game, onProgress = () => {}) {
  if (!navigator.onLine) throw new Error("Connect once to download this game. Installed games work offline.");
  validateCatalog({ games: [game] });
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
      if (declaredSize > MAX_FILE_BYTES) throw new Error("A game file is larger than the 5 MB per-file limit.");
      const body = await remote.arrayBuffer();
      totalBytes += body.byteLength;
      if (body.byteLength > MAX_FILE_BYTES || totalBytes > MAX_PACKAGE_BYTES) throw new Error("This game exceeds the download size limit.");
      if (await digest(body) !== file.sha256) throw new Error("Integrity check failed for " + file.path + ".");
      await stage.put(key, new Response(body, { headers: { "content-type": mimeFor(file.path) } }));
    }
    const finalCache = await caches.open(cacheName);
    for (const file of game.files) {
      const key = cacheKey(game, file.path), response = await stage.match(key);
      if (!response) throw new Error("A verified game file is missing from staging.");
      await finalCache.put(key, response);
    }
    const installed = installedState();
    const previous = installed[game.id];
    installed[game.id] = { version: game.version, title: game.title, installedAt: Date.now(), cacheName, fileCount: game.files.length, totalBytes };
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
function bytesToDataUrl(buffer, mime) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return "data:" + mime + ";base64," + btoa(binary);
}
function resolveAssetPath(fromPath, reference, assets) {
  const raw = reference.trim();
  if (!raw || raw.startsWith("#") || /^(data:|blob:|https?:|mailto:|tel:|\/\/)/i.test(raw)) return null;
  const clean = raw.split(/[?#]/, 1)[0];
  if (!clean) return null;
  let decoded;
  try { decoded = decodeURIComponent(clean); } catch { throw new Error("A game contains an invalid asset URL."); }
  const stack = fromPath.split("/").slice(0, -1);
  for (const part of decoded.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") { if (!stack.length) throw new Error("A game asset points outside its package."); stack.pop(); }
    else stack.push(part);
  }
  const path = stack.join("/");
  if (!assets.has(path)) throw new Error("A game asset is missing from its package: " + path);
  return path;
}
function rewriteCss(css, fromPath, assets, imported = new Set()) {
  let output = css.replace(/@import\s+(?:url\()?\s*(['"]?)(.*?)\1\s*\)?\s*;/gi, (whole, quote, ref) => {
    const path = resolveAssetPath(fromPath, ref, assets);
    if (!path) throw new Error("Remote CSS imports are not allowed in downloaded games.");
    if (imported.has(path)) throw new Error("A CSS import cycle was found in this game package.");
    const asset = assets.get(path);
    if (!asset.text || asset.mime !== "text/css") throw new Error("A CSS import must point to a CSS file.");
    const next = new Set(imported); next.add(path);
    return rewriteCss(asset.text, path, assets, next);
  });
  return output.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (whole, quote, ref) => {
    if (/^(data:|blob:|https?:|\/\/|#)/i.test(ref.trim())) return whole;
    const path = resolveAssetPath(fromPath, ref, assets);
    if (!path) return whole;
    return "url('" + assets.get(path).dataUrl + "')";
  });
}
export async function getInstalledGameDocument(game) {
  const installed = installedState()[game.id];
  if (!installed || installed.version !== game.version) throw new Error("Install this game before opening it.");
  const cache = await caches.open(installed.cacheName);
  const assets = new Map();
  for (const file of game.files) {
    const response = await cache.match(cacheKey(game, file.path));
    if (!response) throw new Error("The installed game files are incomplete: " + file.path);
    const buffer = await response.arrayBuffer();
    const mime = mimeFor(file.path);
    assets.set(file.path, { buffer, mime, text: mime.startsWith("text/") || /javascript|json|svg/.test(mime) ? new TextDecoder().decode(buffer) : null, dataUrl: bytesToDataUrl(buffer, mime) });
  }
  const entry = assets.get(game.entry);
  if (!entry) throw new Error("The game entry file is missing.");
  const documentData = new DOMParser().parseFromString(entry.text, "text/html");
  documentData.querySelectorAll("base").forEach(node => node.remove());
  for (const script of documentData.querySelectorAll("script[src]")) {
    const path = resolveAssetPath(game.entry, script.getAttribute("src"), assets);
    if (!path) throw new Error("Remote scripts are not allowed in downloaded games.");
    const asset = assets.get(path);
    if (!asset.text || !/javascript/.test(asset.mime)) throw new Error("A script reference must point to a JavaScript file.");
    if (script.type === "module" || script.type === "importmap") throw new Error("JavaScript modules are not supported in this game package format yet.");
    script.textContent = asset.text;
    script.removeAttribute("src");
  }
  for (const link of documentData.querySelectorAll('link[rel~="stylesheet"][href]')) {
    const path = resolveAssetPath(game.entry, link.getAttribute("href"), assets);
    if (!path) throw new Error("Remote stylesheets are not allowed in downloaded games.");
    const asset = assets.get(path);
    if (!asset.text || asset.mime !== "text/css") throw new Error("A stylesheet reference must point to a CSS file.");
    const style = documentData.createElement("style");
    style.textContent = rewriteCss(asset.text, path, assets);
    link.replaceWith(style);
  }
  for (const style of documentData.querySelectorAll("style")) style.textContent = rewriteCss(style.textContent, game.entry, assets);
  const attrMap = [["img","src"],["source","src"],["audio","src"],["video","src"],["video","poster"],["input","src"]];
  for (const [selector, attr] of attrMap) for (const node of documentData.querySelectorAll(selector + "[" + attr + "]")) {
    const value = node.getAttribute(attr);
    if (/^(data:|blob:)/i.test(value)) continue;
    const path = resolveAssetPath(game.entry, value, assets);
    if (!path) { if (/^(https?:|\/\/)/i.test(value)) throw new Error("Remote media is not allowed in downloaded games."); continue; }
    node.setAttribute(attr, assets.get(path).dataUrl);
  }
  for (const node of documentData.querySelectorAll("[style]")) node.setAttribute("style", rewriteCss(node.getAttribute("style"), game.entry, assets));
  for (const link of documentData.querySelectorAll('link[rel~="icon"][href]')) {
    const path = resolveAssetPath(game.entry, link.getAttribute("href"), assets);
    if (path) link.setAttribute("href", assets.get(path).dataUrl);
  }
  for (const node of documentData.querySelectorAll("a[href]")) {
    const href = node.getAttribute("href");
    if (!href || href.startsWith("#") || /^(https?:|mailto:|tel:|data:|blob:|\/\/)/i.test(href)) continue;
    const path = resolveAssetPath(game.entry, href, assets);
    if (path) node.setAttribute("href", assets.get(path).dataUrl);
  }
  for (const node of documentData.querySelectorAll("[srcset]")) {
    const entries = node.getAttribute("srcset").split(",").map(item => item.trim().split(/\s+/, 2));
    const rewritten = entries.map(([url, descriptor]) => {
      const path = resolveAssetPath(game.entry, url, assets);
      if (!path) throw new Error("Remote srcset images are not allowed in downloaded games.");
      return assets.get(path).dataUrl + (descriptor ? " " + descriptor : "");
    });
    node.setAttribute("srcset", rewritten.join(", "));
  }
  const csp = documentData.createElement("meta");
  csp.httpEquiv = "Content-Security-Policy";
  csp.content = "default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline' data:; img-src data:; font-src data:; media-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'";
  documentData.head.prepend(csp);
  return "<!doctype html>\n" + documentData.documentElement.outerHTML;
}
export async function removeInstalledGame(id) {
  const installed = installedState();
  const item = installed[id];
  if (item?.cacheName) await caches.delete(item.cacheName);
  delete installed[id];
  saveInstalled(installed);
  const imported = getImportedGames().filter(game => game.id !== id);
  localStorage.setItem(IMPORTED_KEY, JSON.stringify(imported));
}
