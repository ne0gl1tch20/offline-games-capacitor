const OWNER = "ne0gl1tch20";
const REPO = "offline-games-capacitor";
const BRANCH = "main";
const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/webplay`;
const MANIFEST_URL = `${RAW}/manifest.json`;
const ACTIVE_CACHE = "arcade-webplay-active";
const VERSION_PREFIX = "arcade-webplay-v";
const ACTIVE_KEY = new URL("/__arcade_webplay_active__", location.origin).href;

async function digest(text) {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function activeVersion() {
  if (!("caches" in window)) return null;
  const cache = await caches.open(ACTIVE_CACHE);
  const response = await cache.match(ACTIVE_KEY);
  return response ? response.text() : null;
}
export async function getWebPlayStatus() {
  const version = await activeVersion();
  return { version, ready: Boolean(version) };
}
export async function syncWebPlay(onProgress = () => {}) {
  if (!navigator.onLine) throw new Error("Connect to the internet to sync Web Play.");
  if (!("caches" in window) || !crypto?.subtle) throw new Error("This browser does not support secure offline Web Play storage.");
  const response = await fetch(MANIFEST_URL, { cache: "no-store" });
  if (!response.ok) throw new Error(`Manifest request failed (${response.status}).`);
  const manifest = await response.json();
  if (manifest.schemaVersion !== 1 || typeof manifest.version !== "string" || !Array.isArray(manifest.files) || !manifest.files.length) {
    throw new Error("The Web Play manifest is invalid.");
  }
  const oldVersion = await activeVersion();
  if (oldVersion === manifest.version) {
    const checkCache = await caches.open(VERSION_PREFIX + manifest.version);
    const valid = await Promise.all(manifest.files.map(async file => {
      const item = await checkCache.match(new URL("/webplay/" + file.path, location.origin).href);
      return Boolean(item);
    }));
    if (valid.every(Boolean)) {
      onProgress({ stage: "complete", current: manifest.files.length, total: manifest.files.length, version: manifest.version, unchanged: true });
      return { version: manifest.version, unchanged: true };
    }
  }
  const cacheName = VERSION_PREFIX + manifest.version;
  await caches.delete(cacheName);
  const staged = await caches.open(cacheName);
  try {
    for (let i = 0; i < manifest.files.length; i++) {
      const file = manifest.files[i];
      if (typeof file.path !== "string" || file.path.includes("..") || file.path.startsWith("/") || !/^[a-zA-Z0-9._-]+$/.test(file.path)) {
        throw new Error("The Web Play manifest contains an unsafe file path.");
      }
      if (!/^[a-f0-9]{64}$/i.test(file.sha256 || "")) throw new Error("A file is missing its SHA-256 digest.");
      const asset = await fetch(`${RAW}/${file.path}`, { cache: "no-store" });
      if (!asset.ok) throw new Error(`Could not download ${file.path} (${asset.status}).`);
      const body = await asset.text();
      const actual = await digest(body);
      if (actual.toLowerCase() !== file.sha256.toLowerCase()) throw new Error(`Integrity check failed for ${file.path}. The previous version is still active.`);
      const localUrl = new URL("/webplay/" + file.path, location.origin).href;
      await staged.put(localUrl, new Response(body, { headers: { "Content-Type": file.contentType || "application/octet-stream", "X-WebPlay-Version": manifest.version } }));
      onProgress({ stage: "downloading", current: i + 1, total: manifest.files.length, file: file.path, version: manifest.version });
    }
    const index = await staged.match(new URL("/webplay/index.html", location.origin).href);
    const script = await staged.match(new URL("/webplay/game.js", location.origin).href);
    const style = await staged.match(new URL("/webplay/style.css", location.origin).href);
    if (!index || !script || !style) throw new Error("The downloaded Web Play package is incomplete.");
    const active = await caches.open(ACTIVE_CACHE);
    await active.put(ACTIVE_KEY, new Response(manifest.version));
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(VERSION_PREFIX) && name !== cacheName).map(name => caches.delete(name)));
    onProgress({ stage: "complete", current: manifest.files.length, total: manifest.files.length, version: manifest.version });
    return { version: manifest.version, unchanged: false };
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}
export async function buildWebPlayDocument() {
  const version = await activeVersion();
  if (!version) throw new Error("Web Play has not been synced on this device yet.");
  const cache = await caches.open(VERSION_PREFIX + version);
  const read = async path => {
    const response = await cache.match(new URL("/webplay/" + path, location.origin).href);
    if (!response) throw new Error("A synced Web Play file is missing. Run Sync Web Play again.");
    return response.text();
  };
  let [html, css, js] = await Promise.all([read("index.html"), read("style.css"), read("game.js")]);
  html = html.replace(/<link[^>]+href=["']\.\/style\.css["'][^>]*>/i, `<style>\n${css}\n</style>`);
  html = html.replace(/<script[^>]+src=["']\.\/game\.js["'][^>]*><\/script>/i, `<script>\n${js}\n<\/script>`);
  html = html.replace("<head>", `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none';">`);
  return { html, version };
}
