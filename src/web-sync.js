const OWNER = "ne0gl1tch20";
const REPO = "offline-games-capacitor";
const BRANCH = "main";
const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/webplay`;
const MANIFEST_URL = `${RAW}/manifest.json`;
const ACTIVE_CACHE = "arcade-webplay-active";
const VERSION_PREFIX = "arcade-webplay-v";
const ACTIVE_KEY = new URL("/__arcade_webplay_active__", location.origin).href;
const localAssetUrl = path => new URL("/webplay/" + path, location.origin).href;

async function digest(text) {
  const bytes = new TextEncoder().encode(text);
  const hash = await window.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function activeRecord() {
  if (!("caches" in window)) return null;
  const cache = await caches.open(ACTIVE_CACHE);
  const response = await cache.match(ACTIVE_KEY);
  if (!response) return null;
  try { return await response.json(); } catch { return null; }
}
export async function getWebPlayStatus() {
  const record = await activeRecord();
  return { version: record?.version || null, ready: Boolean(record?.cacheName) };
}
export async function syncWebPlay(onProgress = () => {}) {
  if (!navigator.onLine) throw new Error("Connect to the internet to sync Web Play.");
  if (!("caches" in window) || !window.crypto?.subtle) throw new Error("This browser does not support secure offline Web Play storage.");
  const response = await fetch(MANIFEST_URL, { cache: "no-store" });
  if (!response.ok) throw new Error(`Manifest request failed (${response.status}).`);
  const manifest = await response.json();
  if (manifest.schemaVersion !== 1 || typeof manifest.version !== "string" || !/^[a-zA-Z0-9._-]{1,64}$/.test(manifest.version) || !Array.isArray(manifest.files) || !manifest.files.length || manifest.files.length > 50) {
    throw new Error("The Web Play manifest is invalid.");
  }
  const seenPaths = new Set();
  for (const file of manifest.files) {
    if (typeof file.path !== "string" || file.path.includes("..") || file.path.startsWith("/") || !/^[a-zA-Z0-9._-]+$/.test(file.path) || seenPaths.has(file.path)) {
      throw new Error("The Web Play manifest contains an unsafe or duplicate file path.");
    }
    if (!/^[a-f0-9]{64}$/i.test(file.sha256 || "")) throw new Error("A file is missing its SHA-256 digest.");
    seenPaths.add(file.path);
  }
  const old = await activeRecord();
  if (old?.version === manifest.version) {
    const current = await caches.open(old.cacheName);
    const valid = await Promise.all(manifest.files.map(async file => {
      const item = await current.match(localAssetUrl(file.path));
      if (!item) return false;
      return (await digest(await item.clone().text())).toLowerCase() === String(file.sha256).toLowerCase();
    }));
    if (valid.every(Boolean)) {
      onProgress({ stage: "complete", current: manifest.files.length, total: manifest.files.length, version: manifest.version, unchanged: true });
      return { version: manifest.version, unchanged: true };
    }
  }
  const cacheName = VERSION_PREFIX + manifest.version + "-" + Date.now();
  const staged = await caches.open(cacheName);
  let activated = false;
  try {
    let previousManifest = null, previousCache = null;
    if (old?.cacheName) {
      previousCache = await caches.open(old.cacheName);
      const oldManifestResponse = await previousCache.match(localAssetUrl("manifest.json"));
      if (oldManifestResponse) {
        try { previousManifest = await oldManifestResponse.json(); } catch {}
      }
    }
    for (let i = 0; i < manifest.files.length; i++) {
      const file = manifest.files[i];
      if (typeof file.path !== "string" || file.path.includes("..") || file.path.startsWith("/") || !/^[a-zA-Z0-9._-]+$/.test(file.path)) {
        throw new Error("The Web Play manifest contains an unsafe file path.");
      }
      if (!/^[a-f0-9]{64}$/i.test(file.sha256 || "")) throw new Error("A file is missing its SHA-256 digest.");
      const url = localAssetUrl(file.path);
      const oldFile = previousManifest?.files?.find(item => item.path === file.path && item.sha256?.toLowerCase() === file.sha256.toLowerCase());
      const oldAsset = oldFile && previousCache ? await previousCache.match(url) : null;
      if (oldAsset && (await digest(await oldAsset.clone().text())).toLowerCase() === file.sha256.toLowerCase()) {
        await staged.put(url, oldAsset.clone());
      } else {
        const asset = await fetch(`${RAW}/${file.path}`, { cache: "no-store" });
        if (!asset.ok) throw new Error(`Could not download ${file.path} (${asset.status}).`);
        const body = await asset.text();
        const actual = await digest(body);
        if (actual.toLowerCase() !== file.sha256.toLowerCase()) throw new Error(`Integrity check failed for ${file.path}. The previous version is still active.`);
        await staged.put(url, new Response(body, { headers: { "Content-Type": file.contentType || "application/octet-stream", "X-WebPlay-Version": manifest.version } }));
      }
      onProgress({ stage: "downloading", current: i + 1, total: manifest.files.length, file: file.path, version: manifest.version });
    }
    for (const required of ["index.html", "game.js", "style.css"]) {
      if (!await staged.match(localAssetUrl(required))) throw new Error(`The downloaded Web Play package is missing ${required}.`);
    }
    await staged.put(localAssetUrl("manifest.json"), new Response(JSON.stringify(manifest), { headers: { "Content-Type": "application/json" } }));
    const active = await caches.open(ACTIVE_CACHE);
    await active.put(ACTIVE_KEY, new Response(JSON.stringify({ version: manifest.version, cacheName })));
    activated = true;
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(VERSION_PREFIX) && name !== cacheName).map(name => caches.delete(name).catch(() => false)));
    onProgress({ stage: "complete", current: manifest.files.length, total: manifest.files.length, version: manifest.version });
    return { version: manifest.version, unchanged: false };
  } catch (error) {
    if (!activated) await caches.delete(cacheName);
    throw error;
  }
}
export async function buildWebPlayDocument() {
  const record = await activeRecord();
  if (!record?.cacheName) throw new Error("Web Play has not been synced on this device yet.");
  const cache = await caches.open(record.cacheName);
  const read = async path => {
    const response = await cache.match(localAssetUrl(path));
    if (!response) throw new Error("A synced Web Play file is missing. Run Sync Web Play again.");
    return response.text();
  };
  let [html, css, js] = await Promise.all([read("index.html"), read("style.css"), read("game.js")]);
  html = html.replace(/<link[^>]+href=["']\.\/style\.css["'][^>]*>/i, `<style>\n${css}\n</style>`);
  html = html.replace(/<script[^>]+src=["']\.\/game\.js["'][^>]*><\/script>/i, `<script>\n${js}\n<\/script>`);
  html = html.replace("<head>", `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none';">`);
  return { html, version: record.version };
}
