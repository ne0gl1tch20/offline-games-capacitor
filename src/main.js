import "./style.css";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { newGame, move } from "./game.js";
const $ = id => document.getElementById(id);
const STORE = "arcade-pocket-v1";
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch {}
let state = saved.game?.board?.length === 4 ? saved.game : newGame();
let previous = null;
let best = Number(saved.best || 0);
let settings = { theme: saved.theme || "violet", haptics: saved.haptics !== false, sound: !!saved.sound, reducedMotion: !!saved.reducedMotion };
let touchStart = null;
function persist() {
  try { localStorage.setItem(STORE, JSON.stringify({ best, ...settings, game: state })); } catch {}
}
function showView(name) {
  ["home", "game", "settings"].forEach(v => $(v + "-view").classList.toggle("active", v === name));
  $("nav-home").classList.toggle("selected", name !== "settings");
  $("nav-settings").classList.toggle("selected", name === "settings");
  document.querySelector(".bottom-nav").classList.toggle("game-hidden", name === "game");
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
function applySettings() {
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.classList.toggle("reduced-motion", settings.reducedMotion);
  $("haptics-toggle").checked = settings.haptics; $("sound-toggle").checked = settings.sound; $("motion-toggle").checked = settings.reducedMotion;
  document.querySelectorAll(".swatch").forEach(el => el.classList.toggle("selected", el.dataset.color === settings.theme));
}
$("launch-2048").addEventListener("click", () => { showView("game"); render(); });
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
applySettings(); render(); persist();
