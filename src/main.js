import "./style.css";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { newGame, move } from "./game.js";
import { syncWebPlay, getWebPlayStatus, buildWebPlayDocument } from "./web-sync.js";
import { mountArcadeGame } from "./arcade-games.js";
import { loadCatalog, getInstalledGames, getImportedGames, installGame, getInstalledGameDocument } from "./game-library.js";
import { importGameArchive } from "./game-import.js";
import { setupGameStudio } from "./game-studio.js";
const $ = id => document.getElementById(id);
const STORE = "arcade-pocket-v1";
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch {}
let state = saved.game?.board?.length === 4 ? saved.game : newGame();
let previous = null;
let best = Number(saved.best || 0);
let settings = { theme: saved.theme || "violet", haptics: saved.haptics !== false, sound: !!saved.sound, reducedMotion: !!saved.reducedMotion };
let touchStart = null;
let unmountArcade = null;
function persist() {
  try { localStorage.setItem(STORE, JSON.stringify({ best, ...settings, game: state })); } catch {}
}
function showView(name) {
  ["home", "game", "arcade-game", "downloaded-game", "webplay", "settings", "studio"].forEach(v => $(v + "-view").classList.toggle("active", v === name));
  $("nav-home").classList.toggle("selected", name !== "settings");
  $("nav-settings").classList.toggle("selected", name === "settings");
  document.querySelector(".bottom-nav").classList.toggle("game-hidden", name === "game" || name === "webplay" || name === "arcade-game" || name === "downloaded-game" || name === "studio");
}
function feedback() {
  if (settings.haptics) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
  if (settings.sound) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx(), osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = "sine"; osc.frequency.value = 520; gain.gain.setValueAtTime(0.045, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
        osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.075);
        osc.onended = () => ctx.close();
      }
    } catch {}
  }
}
function render() {
  $("score").textContent = state.score.toLocaleString();
  $("best").textContent = best.toLocaleString();
  const board = $("board"); board.innerHTML = "";
  state.board.forEach(row => row.forEach(value => {
    const cell = document.createElement("div");
    cell.className = "tile" + (value ? " v" + value : "");
    cell.setAttribute("role", "gridcell"); cell.setAttribute("aria-label", value ? String(value) : "empty");
    if (value) { const span = document.createElement("span"); span.textContent = value; cell.append(span); }
    board.append(cell);
  }));
  $("undo-btn").disabled = !previous;
  $("game-overlay").classList.toggle("hidden", !state.over && !state.won);
  if (state.over || state.won) {
    $("overlay-title").textContent = state.won ? "2048 reached!" : "No moves left";
    $("overlay-copy").textContent = state.won ? "You made it. Keep going for a bigger tile." : "The board is full. Give it another run?";
    $("overlay-action").textContent = state.won ? "Keep playing" : "Try again";
  }
}
function startFresh() { previous = null; state = newGame(); persist(); render(); }
function play(direction) {
  if (state.over) return;
  const result = move(state, direction);
  if (!result.moved) { if (result.over !== state.over) { state = result; persist(); render(); } return; }
  previous = { board: state.board.map(row => [...row]), score: state.score, over: state.over, won: state.won };
  state = result; best = Math.max(best, state.score); persist(); render(); feedback();
}
function undo() { if (!previous) return; state = previous; previous = null; persist(); render(); }
async function refreshWebPlayStatus() {
  try {
    const status = await getWebPlayStatus();
    const message = status.ready ? `Version ${status.version} is stored on this device.` : "Not synced yet. Connect once and tap Sync Now.";
    $("webplay-sync-status").textContent = message;
    $("home-sync-status").textContent = status.ready ? `Offline copy ready · v${status.version}` : "Sync the latest web game assets from GitHub.";
  } catch (error) {
    $("webplay-sync-status").textContent = "Offline cache storage is unavailable in this browser.";
  }
}
async function syncWebPlayNow() {
  const button = $("sync-webplay");
  button.disabled = true; button.textContent = "SYNCING…";
  $("webplay-sync-status").textContent = "Checking the GitHub manifest…";
  let finalMessage = "", syncFailed = false;
  try {
    const result = await syncWebPlay(progress => {
      if (progress.stage === "downloading") $("webplay-sync-status").textContent = `Verifying ${progress.current}/${progress.total}: ${progress.file}`;
      else if (progress.stage === "complete") $("webplay-sync-status").textContent = `Activating verified version ${progress.version}…`;
    });
    finalMessage = result.unchanged ? `Already up to date · v${result.version}` : `Synced and verified · v${result.version}`;
  } catch (error) {
    syncFailed = true;
    finalMessage = error.message || "Sync failed. The previous version remains available.";
  } finally {
    button.disabled = false; button.textContent = "SYNC NOW";
    try {
      const status = await getWebPlayStatus();
      $("webplay-sync-status").textContent = status.ready && syncFailed
        ? `${finalMessage} Previous version ${status.version} remains active.`
        : finalMessage;
      $("home-sync-status").textContent = status.ready ? `Offline copy ready · v${status.version}` : "Web Play has not been synced on this device.";
    } catch {
      $("webplay-sync-status").textContent = finalMessage;
    }
  }
}
async function openWebPlay() {
  showView("webplay");
  $("webplay-error").classList.add("hidden");
  $("webplay-frame").srcdoc = "";
  try {
    let status = await getWebPlayStatus();
    if (navigator.onLine) {
      try { await syncWebPlay(); status = await getWebPlayStatus(); }
      catch (error) { if (!status.ready) throw error; }
    }
    const documentData = await buildWebPlayDocument();
    $("webplay-version").textContent = `v${documentData.version}`;
    $("webplay-frame").srcdoc = documentData.html;
  } catch (error) {
    $("webplay-error").textContent = error.message || "Web Play could not be opened.";
    $("webplay-error").classList.remove("hidden");
  }
}
function applySettings() {
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.classList.toggle("reduced-motion", settings.reducedMotion);
  $("haptics-toggle").checked = settings.haptics; $("sound-toggle").checked = settings.sound; $("motion-toggle").checked = settings.reducedMotion;
  document.querySelectorAll(".swatch").forEach(el => el.classList.toggle("selected", el.dataset.color === settings.theme));
}
$("launch-2048").addEventListener("click", () => { showView("game"); render(); });
$("launch-webplay").addEventListener("click", openWebPlay);
function launchArcade(mode) {
  if (unmountArcade) unmountArcade();
  const hex = mode === "hex-tiles";
  $("arcade-title").textContent = hex ? "Hex Tiles" : "Orbit Dash";
  $("arcade-caption").textContent = hex ? "Tap a tile, then a connected tile with the same number to merge." : "Tap the left or right side to switch lanes. Avoid the blocks.";
  $("arcade-score").textContent = "0";
  showView("arcade-game");
  unmountArcade = mountArcadeGame($("arcade-canvas"), mode, value => { $("arcade-score").textContent = value.toLocaleString(); });
}
$("launch-orbit").addEventListener("click", () => launchArcade("orbit-dash"));

let catalogGames = [];
function renderCatalog() {
  const host = $("catalog-list"); host.replaceChildren();
  const installed = getInstalledGames();
  if (!catalogGames.length) {
    const empty = document.createElement("p"); empty.className = "catalog-empty";
    empty.textContent = "No downloadable games are listed yet."; host.append(empty); return;
  }
  for (const game of catalogGames) {
    const item = document.createElement("article"); item.className = "catalog-card";
    const art = document.createElement("div"); art.className = "catalog-art"; art.textContent = game.title.slice(0, 1);
    const copy = document.createElement("div"); copy.className = "catalog-copy";
    const tag = document.createElement("span"); tag.className = "catalog-tag"; tag.textContent = game.category || "GAME";
    const title = document.createElement("strong"); title.textContent = game.title;
    const desc = document.createElement("p"); desc.textContent = game.description || "A small game for offline play.";
    const status = document.createElement("small"); status.className = "catalog-version";
    const current = installed[game.id]?.version === game.version;
    const imported = game.source === "imported";
    status.textContent = current ? (imported ? "IMPORTED · ON THIS DEVICE" : "ON THIS DEVICE · v" + game.version) : (imported ? "IMPORT NEEDS REPAIR" : "DOWNLOAD · " + (game.files.length + " FILE" + (game.files.length === 1 ? "" : "S")));
    copy.append(tag, title, desc, status);
    const action = document.createElement("button"); action.className = "catalog-action";
    action.textContent = current ? "PLAY" : (imported ? "MISSING" : (navigator.onLine ? "GET GAME" : "NEEDS WIFI"));
    action.disabled = imported && !current || !current && !navigator.onLine;
    action.addEventListener("click", async () => {
      action.disabled = true;
      try {
        if (!current && !imported) {
          action.textContent = "CHECKING…";
          await installGame(game, progress => {
            if (progress.stage === "download") action.textContent = "DOWNLOADING " + progress.current + "/" + progress.total;
          });
          renderCatalog();
        } else {
          $("downloaded-game-title").textContent = game.title;
          $("downloaded-game-frame").srcdoc = await getInstalledGameDocument(game);
          showView("downloaded-game");
        }
      } catch (error) {
        action.disabled = false; action.textContent = "RETRY";
        status.textContent = error.message || "Could not install this game.";
      }
    });
    item.append(art, copy, action); host.append(item);
  }
}
async function refreshCatalog() {
  const status = $("catalog-status");
  const imported = getImportedGames();
  try {
    const catalog = await loadCatalog();
    catalogGames = [...catalog.games, ...imported];
    status.textContent = imported.length ? "YOUR GAMES" : (catalog.source === "online" ? "GAME SHELF" : "SAVED CATALOG");
  } catch (error) {
    catalogGames = imported;
    status.textContent = imported.length ? "LOCAL GAMES" : "OFFLINE";
  }
  renderCatalog();
}
$("import-game-button").addEventListener("click", () => $("game-zip-input").click());
$("game-zip-input").addEventListener("change", async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  const button = $("import-game-button"), status = $("import-status");
  button.disabled = true; button.textContent = "IMPORTING…";
  status.textContent = "Opening ZIP and checking its contents…";
  try {
    const game = await importGameArchive(file, progress => {
      if (progress.stage === "verifying") status.textContent = "Checking " + progress.current + "/" + progress.total + " · " + progress.file;
      else if (progress.stage === "reading") status.textContent = "Reading project archive…";
    });
    status.textContent = game.title + " is installed and ready to play offline.";
    await refreshCatalog();
  } catch (error) {
    status.textContent = error.message || "This game ZIP could not be imported.";
  } finally {
    button.disabled = false; button.textContent = "＋ IMPORT ZIP";
    event.target.value = "";
  }
});
$("downloaded-game-back").addEventListener("click", () => { $("downloaded-game-frame").srcdoc = ""; showView("home"); });
$("open-studio").addEventListener("click", () => showView("studio"));
$("studio-back").addEventListener("click", () => showView("home"));

$("launch-hex").addEventListener("click", () => launchArcade("hex-tiles"));
$("arcade-back").addEventListener("click", () => { if (unmountArcade) unmountArcade(); unmountArcade = null; showView("home"); });
$("webplay-back").addEventListener("click", () => { $("webplay-frame").srcdoc = ""; showView("home"); });
$("sync-webplay").addEventListener("click", syncWebPlayNow);
window.addEventListener("online", refreshWebPlayStatus);
window.addEventListener("online", refreshCatalog);
window.addEventListener("offline", refreshCatalog);
$("back-home").addEventListener("click", () => showView("home"));
$("open-settings").addEventListener("click", () => showView("settings"));
$("game-settings").addEventListener("click", () => showView("settings"));
$("settings-back").addEventListener("click", () => showView("home"));
$("nav-home").addEventListener("click", () => showView("home"));
$("nav-settings").addEventListener("click", () => showView("settings"));
$("new-btn").addEventListener("click", startFresh);
$("restart-btn").addEventListener("click", startFresh);
$("undo-btn").addEventListener("click", undo);
$("overlay-action").addEventListener("click", () => {
  if (state.won) { state = { ...state, won: false }; persist(); render(); }
  else startFresh();
});
$("swatches").addEventListener("click", e => {
  const swatch = e.target.closest("[data-color]"); if (!swatch) return;
  settings.theme = swatch.dataset.color; applySettings(); persist();
});
[["haptics-toggle","haptics"],["sound-toggle","sound"],["motion-toggle","reducedMotion"]].forEach(([id,key]) =>
  $(id).addEventListener("change", e => { settings[key] = e.target.checked; applySettings(); persist(); }));
const keys = { ArrowLeft:"left", ArrowRight:"right", ArrowUp:"up", ArrowDown:"down", a:"left", d:"right", w:"up", s:"down" };
window.addEventListener("keydown", e => {
  const dir = keys[e.key]; if (!dir || !$("game-view").classList.contains("active")) return;
  e.preventDefault(); play(dir);
});
$("board").addEventListener("touchstart", e => {
  const t = e.changedTouches[0]; touchStart = [t.clientX, t.clientY];
}, { passive: true });
$("board").addEventListener("touchend", e => {
  if (!touchStart) return;
  const t = e.changedTouches[0], dx = t.clientX - touchStart[0], dy = t.clientY - touchStart[1];
  touchStart = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
  play(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
}, { passive: true });
if (Capacitor.isNativePlatform()) {
  StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  StatusBar.setBackgroundColor({ color: "#101116" }).catch(() => {});
  StatusBar.setStyle({ style: Style.Light }).catch(() => {});
}
setupGameStudio();
applySettings(); render(); persist(); refreshWebPlayStatus(); refreshCatalog();
