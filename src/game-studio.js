import { zipSync, strToU8 } from "fflate";

const STARTER_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>My Pocket Game</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="game">
    <p class="eyebrow">A TINY ARCADE PROJECT</p>
    <h1>Tap Garden</h1>
    <p class="hint">Every tap grows your little garden.</p>
    <div class="plant" id="plant" aria-hidden="true">🌱</div>
    <div class="score"><span id="score">0</span><small>GROWTH POINTS</small></div>
    <button id="grow">GROW THE GARDEN</button>
    <p class="note">Made with Arcade Pocket Studio</p>
  </main>
  <script src="game.js"><\/script>
</body>
</html>`;
const STARTER_CSS = `:root{color-scheme:dark;font-family:system-ui,sans-serif;background:#11131a;color:#f4f1fa}*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px}.game{width:min(100%,440px);text-align:center;padding:34px 22px;border:1px solid #343142;border-radius:26px;background:linear-gradient(150deg,#211e2c,#171923);box-shadow:0 24px 70px #0006}.eyebrow{font-size:10px;letter-spacing:2px;color:#b9a2ff}.game h1{font-size:clamp(34px,9vw,52px);letter-spacing:-2px;margin:10px 0}.hint,.note{color:#aaa6b7;font-size:13px}.plant{font-size:88px;margin:28px auto 12px;filter:drop-shadow(0 10px 18px #0005);transition:transform .25s}.score{display:grid;gap:2px;margin:16px}.score span{font-size:34px;font-weight:800;font-variant-numeric:tabular-nums}.score small{font-size:9px;letter-spacing:1.5px;color:#aaa6b7}button{width:100%;border:0;border-radius:14px;padding:16px;background:#b9a2ff;color:#21182f;font-weight:850;letter-spacing:.7px}button:active{transform:scale(.98)}.note{font-size:10px;margin:20px 0 0}`;
const STARTER_JS = `let growth = 0;
const plants = ["🌱", "🌿", "🪴", "🌷", "🌳"];
const score = document.querySelector("#score");
const plant = document.querySelector("#plant");
document.querySelector("#grow").addEventListener("click", () => {
  growth += 1;
  score.textContent = growth;
  plant.textContent = plants[Math.min(plants.length - 1, Math.floor(growth / 4))];
  plant.animate(
    [{ transform: "scale(.82) rotate(-8deg)" }, { transform: "scale(1.08) rotate(5deg)" }, { transform: "scale(1)" }],
    { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" }
  );
});`;

export function validateGameProject({ title, html, css, js }) {
  const errors = [];
  const cleanTitle = String(title ?? "").trim();
  if (!cleanTitle || cleanTitle.length > 60) errors.push("Give your game a title between 1 and 60 characters.");
  if (typeof html !== "string" || !/<html[\\s>]/i.test(html) || !/<body[\\s>]/i.test(html)) errors.push("HTML needs both an html element and a body element.");
  if (typeof html === "string" && !/<script[^>]+src=["']game\\.js["']/i.test(html)) errors.push('Add <script src="game.js"></script> so your game logic loads.');
  if (typeof html === "string" && !/<link[^>]+href=["']style\\.css["']/i.test(html)) errors.push('Add <link rel="stylesheet" href="style.css"> to load your styles.');
  for (const [name, value] of [["HTML",html],["CSS",css],["JavaScript",js]]) {
    if (typeof value !== "string") errors.push(name + " content is missing.");
    else if (new TextEncoder().encode(value).byteLength > 5 * 1024 * 1024) errors.push(name + " is larger than the 5 MB file limit.");
  }
  const total = [html,css,js].filter(v => typeof v === "string").reduce((n,v) => n + new TextEncoder().encode(v).byteLength, 0);
  if (total > 20 * 1024 * 1024) errors.push("The project is larger than the 20 MB package limit.");
  if (/<script[^>]+type=["']module["']/i.test(html || "")) errors.push("ES modules are not supported by the offline game player yet. Use a classic game.js script.");
  if (/https?:\\/\\//i.test((html || "") + (css || "") + (js || ""))) errors.push("This starter project should not depend on remote URLs. Keep assets inside the ZIP.");
  return { valid: errors.length === 0, errors, totalBytes: total };
}

export function createGameZip({ title, description = "Made with Arcade Pocket Studio.", html, css, js }) {
  const result = validateGameProject({ title, html, css, js });
  if (!result.valid) throw new Error(result.errors.join(" "));
  const manifest = { title: title.trim(), description: description.trim().slice(0,180), category: "CREATED", entry: "index.html" };
  return zipSync({
    "arcade-game.json": strToU8(JSON.stringify(manifest, null, 2)),
    "index.html": strToU8(html),
    "style.css": strToU8(css),
    "game.js": strToU8(js)
  }, { level: 6 });
}

export function setupGameStudio() {
  const $ = id => document.getElementById(id);
  const fields = { title:$("studio-title"), html:$("studio-html"), css:$("studio-css"), js:$("studio-js") };
  if (!fields.title || !fields.html || !fields.css || !fields.js) return;
  const key = "arcade-pocket-studio-draft-v1";
  let draft = {};
  try { draft = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch {}
  fields.title.value = draft.title || "Tap Garden";
  fields.html.value = draft.html || STARTER_HTML;
  fields.css.value = draft.css || STARTER_CSS;
  fields.js.value = draft.js || STARTER_JS;
  let timer;
  const read = () => ({ title:fields.title.value, html:fields.html.value, css:fields.css.value, js:fields.js.value });
  const save = () => {
    try { localStorage.setItem(key, JSON.stringify(read())); $("studio-save-status").textContent = "Draft saved on this device"; }
    catch { $("studio-save-status").textContent = "Could not save draft. Device storage may be full."; }
  };
  const preview = () => {
    const value = read();
    const safe = validateGameProject(value);
    const inlineJs = value.js.replace(/<\\/script/gi, "<\\\\/script");
    const previewHtml = value.html.replace(/<head([^>]*)>/i, '<head$1><style>' + value.css.replace(/<\\/style/gi,"<\\\\/style") + '</style>').replace(/<script[^>]+src=["']game\\.js["'][^>]*><\\/script>/i, "<script>" + inlineJs + "</script>");
    $("studio-preview-frame").srcdoc = safe.valid ? previewHtml : "<!doctype html><meta name='viewport' content='width=device-width'><body style='font:16px system-ui;background:#171820;color:#eee;padding:24px'><h2>Preview needs a fix</h2><p>" + safe.errors.map(e=>e.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))).join("</p><p>") + "</p></body>";
  };
  const validate = () => {
    const result = validateGameProject(read());
    const host = $("studio-validation"); host.replaceChildren();
    const heading = document.createElement("strong");
    heading.textContent = result.valid ? "READY TO EXPORT" : "NEEDS A QUICK FIX";
    heading.className = result.valid ? "valid" : "invalid"; host.append(heading);
    for (const error of result.errors) { const p=document.createElement("p"); p.textContent=error; host.append(p); }
    if (result.valid) { const p=document.createElement("p"); p.textContent = (result.totalBytes/1024).toFixed(1)+" KB · 3 files · offline-ready package"; host.append(p); }
    return result;
  };
  Object.values(fields).forEach(field => field.addEventListener("input", () => {
    $("studio-save-status").textContent = "Saving…";
    clearTimeout(timer); timer=setTimeout(save,250);
  }));
  $("studio-preview").addEventListener("click", () => { save(); preview(); validate(); });
  $("studio-validate").addEventListener("click", validate);
  $("studio-export").addEventListener("click", () => {
    save();
    try {
      const value = read(), bytes = createGameZip(value);
      const url = URL.createObjectURL(new Blob([bytes], {type:"application/zip"}));
      const a=document.createElement("a"); a.href=url; a.download=(value.title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "my-game")+".zip";
      document.body.append(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      $("studio-export-status").textContent="ZIP created. Import it from the Game Shelf to install it offline.";
    } catch(error) { $("studio-export-status").textContent=error.message || "Could not export this project."; }
  });
  $("studio-reset").addEventListener("click", () => {
    if (!confirm("Replace this draft with the starter project?")) return;
    fields.title.value="Tap Garden"; fields.html.value=STARTER_HTML; fields.css.value=STARTER_CSS; fields.js.value=STARTER_JS;
    save(); preview(); validate();
  });
  preview(); validate(); save();
}
