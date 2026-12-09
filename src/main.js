import "./style.css";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { newGame, move } from "./game.js";
import { mountArcadeGame } from "./arcade-games.js";

const $ = id => document.getElementById(id);
const STORE = "offline-games-v2";
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch {}
let state = saved.game?.board?.length === 4 ? saved.game : newGame();
let previous = null;
let best = Number(saved.best || 0);
let settings = { theme:saved.theme || "violet", haptics:saved.haptics !== false, sound:!!saved.sound, reducedMotion:!!saved.reducedMotion };
let touchStart = null;
let unmountArcade = null;
function persist(){try{localStorage.setItem(STORE,JSON.stringify({best,...settings,game:state}));}catch{}}
function showView(name){
  ["home","game","arcade-game","settings"].forEach(v=>$(v+"-view").classList.toggle("active",v===name));
  $("nav-home").classList.toggle("selected",name!=="settings");
  $("nav-settings").classList.toggle("selected",name==="settings");
  document.querySelector(".bottom-nav").classList.toggle("game-hidden",name==="game"||name==="arcade-game");
  window.scrollTo({top:0,behavior:settings.reducedMotion?"instant":"smooth"});
}
function feedback(){
  if(settings.haptics) Haptics.impact({style:ImpactStyle.Light}).catch(()=>{});
  if(settings.sound){try{const A=window.AudioContext||window.webkitAudioContext;if(A){const c=new A(),o=c.createOscillator(),g=c.createGain();o.type="sine";o.frequency.value=520;g.gain.setValueAtTime(.035,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.065);o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.07);o.onended=()=>c.close();}}catch{}}
}
function render(){
  $("score").textContent=state.score.toLocaleString();$("best").textContent=best.toLocaleString();
  const board=$("board");board.replaceChildren();
  state.board.forEach(row=>row.forEach(value=>{const cell=document.createElement("div");cell.className="tile"+(value?" v"+value:"");cell.setAttribute("role","gridcell");cell.setAttribute("aria-label",value?String(value):"empty");if(value){const span=document.createElement("span");span.textContent=value;cell.append(span);}board.append(cell);}));
  $("undo-btn").disabled=!previous;$("game-overlay").classList.toggle("hidden",!state.over&&!state.won);
  if(state.over||state.won){$("overlay-title").textContent=state.won?"2048 reached!":"No moves left";$("overlay-copy").textContent=state.won?"Keep going for a bigger tile.":"The board is full. Try another run?";$("overlay-action").textContent=state.won?"Keep playing":"Try again";}
}
function startFresh(){previous=null;state=newGame();persist();render();}
function play(direction){
  if(state.over)return;const result=move(state,direction);
  if(!result.moved){if(result.over!==state.over){state=result;persist();render();}return;}
  previous={board:state.board.map(row=>[...row]),score:state.score,over:state.over,won:state.won};state=result;best=Math.max(best,state.score);persist();render();feedback();
}
function launchArcade(mode){
  if(unmountArcade)unmountArcade();const hex=mode==="hex-tiles";
  $("arcade-title").textContent=hex?"Hex Tiles":"Orbit Dash";
  $("arcade-caption").textContent=hex?"Tap two connected tiles with the same number to merge.":"Tap left or right to switch lanes. Avoid the blocks.";
  $("arcade-score").textContent="0";showView("arcade-game");
  unmountArcade=mountArcadeGame($("arcade-canvas"),mode,value=>{$("arcade-score").textContent=value.toLocaleString();});
}
function applySettings(){
  document.documentElement.dataset.theme=settings.theme;
  document.documentElement.classList.toggle("reduced-motion",settings.reducedMotion);
  $("haptics-toggle").checked=settings.haptics;$("sound-toggle").checked=settings.sound;$("motion-toggle").checked=settings.reducedMotion;
  document.querySelectorAll(".swatch").forEach(el=>el.classList.toggle("selected",el.dataset.color===settings.theme));
}
async function checkUpdates(){
  const button=$("check-updates"),status=$("update-status");button.disabled=true;button.textContent="CHECKING";
  if(!navigator.onLine){status.textContent="You're offline. All installed games remain playable.";button.disabled=false;button.textContent="RETRY";return;}
  status.textContent="Checking the game update channel…";
  try{
    const response=await fetch("https://raw.githubusercontent.com/ne0gl1tch20/offline-games-capacitor/main/updates/manifest.json",{cache:"no-store"});
    if(!response.ok)throw new Error("Update service unavailable.");
    const manifest=await response.json();
    if(manifest.schemaVersion!==1||typeof manifest.version!=="string")throw new Error("The update manifest is invalid.");
    const current=localStorage.getItem("offline-games-content-version")||"1.0.0";
    if(manifest.version===current){status.textContent="You're up to date · v"+current;}
    else{status.textContent="Game content v"+manifest.version+" is available. A verified update is ready to be installed in a later update-system milestone.";}
    button.textContent="CHECK AGAIN";
  }catch(error){status.textContent=error.message||"Couldn't check for updates. Your games are unaffected.";button.textContent="RETRY";}
  button.disabled=false;
}
$("launch-2048").addEventListener("click",()=>{showView("game");render();});
$("launch-orbit").addEventListener("click",()=>launchArcade("orbit-dash"));
$("launch-hex").addEventListener("click",()=>launchArcade("hex-tiles"));
$("back-home").addEventListener("click",()=>showView("home"));
$("arcade-back").addEventListener("click",()=>{unmountArcade?.();unmountArcade=null;showView("home");});
$("open-settings").addEventListener("click",()=>showView("settings"));
$("game-settings").addEventListener("click",()=>showView("settings"));
$("settings-back").addEventListener("click",()=>showView("home"));
$("nav-home").addEventListener("click",()=>showView("home"));
$("nav-settings").addEventListener("click",()=>showView("settings"));
$("new-btn").addEventListener("click",startFresh);
$("undo-btn").addEventListener("click",()=>{if(!previous)return;state=previous;previous=null;persist();render();});
$("overlay-action").addEventListener("click",()=>{if(state.won){state={...state,won:false};persist();render();}else startFresh();});
$("swatches").addEventListener("click",e=>{const swatch=e.target.closest("[data-color]");if(!swatch)return;settings.theme=swatch.dataset.color;applySettings();persist();});
[["haptics-toggle","haptics"],["sound-toggle","sound"],["motion-toggle","reducedMotion"]].forEach(([id,key])=>$(id).addEventListener("change",e=>{settings[key]=e.target.checked;applySettings();persist();}));
$("check-updates").addEventListener("click",checkUpdates);
const keys={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down",a:"left",d:"right",w:"up",s:"down"};
window.addEventListener("keydown",e=>{const dir=keys[e.key];if(!dir||!$("game-view").classList.contains("active"))return;e.preventDefault();play(dir);});
$("board").addEventListener("touchstart",e=>{const t=e.changedTouches[0];touchStart=[t.clientX,t.clientY];},{passive:true});
$("board").addEventListener("touchend",e=>{if(!touchStart)return;const t=e.changedTouches[0],dx=t.clientX-touchStart[0],dy=t.clientY-touchStart[1];touchStart=null;if(Math.max(Math.abs(dx),Math.abs(dy))<22)return;play(Math.abs(dx)>Math.abs(dy)?(dx>0?"right":"left"):(dy>0?"down":"up"));},{passive:true});
if(Capacitor.isNativePlatform()){StatusBar.setOverlaysWebView({overlay:false}).catch(()=>{});StatusBar.setBackgroundColor({color:"#151719"}).catch(()=>{});StatusBar.setStyle({style:Style.Light}).catch(()=>{});}
applySettings();render();persist();
