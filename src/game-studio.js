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
  if (typeof html !== "string" || !/<html[\s>]/i.test(html) || !/<body[\s>]/i.test(html)) errors.push("HTML needs both an html element and a body element.");
  if (typeof html === "string" && !/<script[^>]+src=["']game\.js["']/i.test(html)) errors.push('Add <script src="game.js"></script> so your game logic loads.');
  if (typeof html === "string" && !/<link[^>]+href=["']style\.css["']/i.test(html)) errors.push('Add <link rel="stylesheet" href="style.css"> to load your styles.');
  for (const [name, value] of [["HTML",html],["CSS",css],["JavaScript",js]]) {
    if (typeof value !== "string") errors.push(name + " content is missing.");
    else if (new TextEncoder().encode(value).byteLength > 5 * 1024 * 1024) errors.push(name + " is larger than the 5 MB file limit.");
  }
  const total = [html,css,js].filter(v => typeof v === "string").reduce((n,v) => n + new TextEncoder().encode(v).byteLength, 0);
  if (total > 20 * 1024 * 1024) errors.push("The project is larger than the 20 MB package limit.");
  if (/<script[^>]+type=["']module["']/i.test(html || "")) errors.push("ES modules are not supported by the offline game player yet. Use a classic game.js script.");
  if (/https?:\/\//i.test((html || "") + (css || "") + (js || ""))) errors.push("This starter project should not depend on remote URLs. Keep assets inside the ZIP.");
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


const VISUAL_STARTER = [
  {id:"title",type:"heading",text:"Tap Garden",color:"#f4f1fa",size:34},
  {id:"subtitle",type:"text",text:"Every tap grows your little garden.",color:"#aaa6b7",size:14},
  {id:"plant",type:"emoji",text:"🌱",color:"#ffffff",size:76},
  {id:"score",type:"score",text:"0",color:"#f4f1fa",size:32},
  {id:"grow",type:"button",text:"GROW THE GARDEN",color:"#21182f",size:14,action:"increment-score"}
];
const VISUAL_PALETTE = [
  {type:"heading",label:"Heading",glyph:"T"},{type:"text",label:"Text",glyph:"¶"},
  {type:"button",label:"Button",glyph:"▰"},{type:"score",label:"Score",glyph:"01"},
  {type:"emoji",label:"Emoji",glyph:"✿"},{type:"image",label:"Image",glyph:"▧"}
];
const VISUAL_TEMPLATES = {
  "tap-score": VISUAL_STARTER,
  "color-switch": [
    {id:"title",type:"heading",text:"Color Switch",color:"#ffffff",size:34},
    {id:"hint",type:"text",text:"Tap to change the mood.",color:"#aaa6b7",size:14},
    {id:"color",type:"button",text:"CHANGE COLOR",color:"#21182f",size:14,action:"change-color"},
    {id:"label",type:"button",text:"TAP AGAIN",color:"#21182f",size:14,action:"change-text"}
  ],
  "quick-quiz": [
    {id:"title",type:"heading",text:"Quick Quiz",color:"#ffffff",size:34},
    {id:"question",type:"text",text:"What is 2 + 2?",color:"#aaa6b7",size:18},
    {id:"answer",type:"button",text:"4",color:"#21182f",size:18,action:"increment-score"},
    {id:"score",type:"score",text:"0",color:"#80b8ff",size:30}
  ]
};
const escapeHTML = value => String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function normalizeVisualScene(scene) {
  if (!Array.isArray(scene) || scene.length > 24) return VISUAL_STARTER.map(item=>({...item}));
  const ids=new Set(), allowed=new Set(VISUAL_PALETTE.map(x=>x.type));
  const normalized=[];
  for(const item of scene){
    if(!item || !allowed.has(item.type) || typeof item.id!=="string" || ids.has(item.id)) continue;
    ids.add(item.id);
    normalized.push({
      id:item.id.slice(0,48),type:item.type,text:String(item.text??"").slice(0,100),
      color:/^#[0-9a-f]{6}$/i.test(item.color)?item.color:"#f4f1fa",
      size:Math.max(10,Math.min(item.type==="image"?320:88,Number(item.size)||16)),
      action:item.type==="button" && ["none","increment-score","change-color","change-text"].includes(item.action)?item.action:"none",
      assetId:item.type==="image" && typeof item.assetId==="string"?item.assetId.slice(0,64):""
    });
  }
  return normalized;
}
export function buildVisualGameProject(title, scene, assets = []) {
  const items=normalizeVisualScene(scene);
  const safeTitle=String(title||"My Pocket Game").trim().slice(0,60)||"My Pocket Game";
  const html='<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<title>'+escapeHTML(safeTitle)+'</title>\n<link rel="stylesheet" href="style.css">\n</head>\n<body>\n<main class="scene">\n'+items.map(item=>{
    const text=escapeHTML(item.text);
    const style=' style="color:'+item.color+';font-size:'+item.size+'px"';
    if(item.type==="heading") return '<h1 class="item item-heading"'+style+'>'+text+'</h1>';
    if(item.type==="text") return '<p class="item item-text"'+style+'>'+text+'</p>';
    if(item.type==="emoji") return '<div class="item item-emoji"'+style+' aria-label="Game art">'+text+'</div>';
    if(item.type==="image"){
      const asset=assets.find(x=>x.id===item.assetId);
      return asset?'<img class="item item-image" src="'+escapeHTML(asset.data)+'" alt="'+text+'" style="width:'+item.size+'px">':'<div class="item item-text">[Missing image: '+text+']</div>';
    }
    if(item.type==="score") return '<div class="item item-score"'+style+'><span id="game-score">'+text+'</span><small>SCORE</small></div>';
    return '<button class="item item-button"'+style+' data-action="'+item.action+'" type="button">'+text+'</button>';
  }).join("\n")+'\n</main>\n<script src="game.js"></script>\n</body>\n</html>';
  const css=':root{color-scheme:dark;font-family:system-ui,sans-serif;background:#11131a;color:#f4f1fa}*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:22px;background:radial-gradient(ellipse at 50% 0,#29213d,#11131a 65%)}.scene{width:min(100%,440px);min-height:360px;padding:28px 20px;border:1px solid #393346;border-radius:24px;background:#1b1b25;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;box-shadow:0 20px 55px #0006}.item{margin:0;max-width:100%;overflow-wrap:anywhere}.item-image{max-height:220px;object-fit:contain;border-radius:14px}.item-heading{font-size:'+Math.max(10,Math.min(88,items.find(x=>x.type==="heading")?.size||34))+'px;letter-spacing:-1.5px}.item-text{font-size:'+Math.max(10,Math.min(88,items.find(x=>x.type==="text")?.size||14))+'px;color:#aaa6b7}.item-emoji{font-size:'+Math.max(10,Math.min(88,items.find(x=>x.type==="emoji")?.size||76))+'px}.item-score{display:grid;gap:2px;font-size:'+Math.max(10,Math.min(88,items.find(x=>x.type==="score")?.size||32))+'px;font-weight:850}.item-score small{font-size:9px;letter-spacing:2px;color:#aaa6b7}.item-button{border:0;border-radius:13px;padding:15px 20px;background:#b9a2ff;color:#21182f;font-weight:850;font-size:14px;width:min(100%,300px)}.item-button:active{transform:scale(.98)}';
  const js='let score=Number('+JSON.stringify(Number(items.find(x=>x.type==="score")?.text)||0)+');const scoreNode=document.querySelector("#game-score");document.querySelectorAll("[data-action]").forEach(button=>button.addEventListener("click",()=>{const action=button.dataset.action;if(action==="increment-score"){score++;if(scoreNode)scoreNode.textContent=score;}else if(action==="change-color"){document.body.style.background="#"+Math.floor(Math.random()*16777215).toString(16).padStart(6,"0");}else if(action==="change-text"){button.textContent=button.textContent==="NICE!"?"PLAY AGAIN":"NICE!";}button.animate([{transform:"scale(.96)"},{transform:"scale(1)"}],{duration:160});}));';
  return {title:safeTitle,html,css,js};
}
function setupVisualBuilder(fields, save, preview, validate) {
  const $=id=>document.getElementById(id);
  const visual=$("studio-visual-builder");
  if(!visual) return;
  const codeWorkspace=$("studio-code-workspace"), visualTab=$("studio-visual-tab"), codeTab=$("studio-code-tab");
  const setMode=mode=>{
    const visualMode=mode==="visual";
    visual.classList.toggle("hidden",!visualMode);
    codeWorkspace.hidden=visualMode;
    visualTab.classList.toggle("selected",visualMode);codeTab.classList.toggle("selected",!visualMode);
    visualTab.setAttribute("aria-selected",String(visualMode));codeTab.setAttribute("aria-selected",String(!visualMode));
  };
  visualTab.addEventListener("click",()=>setMode("visual"));
  codeTab.addEventListener("click",()=>setMode("code"));
  const sceneKey="arcade-pocket-visual-scene-v1", assetsKey="arcade-pocket-visual-assets-v1";
  let assets=[];
  try {
    const stored=JSON.parse(localStorage.getItem(assetsKey)||"[]");
    if(Array.isArray(stored)) assets=stored.filter(x=>x&&typeof x.id==="string"&&typeof x.name==="string"&&typeof x.data==="string"&&x.data.length<=720000&&/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(x.data)).slice(0,6);
  } catch {}
  let scene;
  try{scene=normalizeVisualScene(JSON.parse(localStorage.getItem(sceneKey)||"null"));}catch{scene=normalizeVisualScene(null);}
  let selected=scene[0]?.id||null;
  const getSelected=()=>scene.find(item=>item.id===selected)||null;
  const persist=()=>{
    try{localStorage.setItem(sceneKey,JSON.stringify(scene));$("studio-save-status").textContent="Visual scene saved on this device";}
    catch{$("studio-save-status").textContent="Could not save visual scene";}
  };
  const persistAssets=()=>{
    try{localStorage.setItem(assetsKey,JSON.stringify(assets));}
    catch{$("visual-status").textContent="Asset storage is full. Remove an image and try again.";}
  };
  const renderStage=()=>{
    const stage=$("visual-stage");stage.replaceChildren();
    for(const item of scene){
      const tag=item.type==="heading"?"h2":item.type==="text"?"p":item.type==="button"?"button":item.type==="image"?"img":"div";
      const el=document.createElement(tag);
      el.className="visual-object"+(item.id===selected?" selected":"")+" visual-"+item.type;
      if(item.type==="image"){
        const asset=assets.find(x=>x.id===item.assetId);
        if(asset){el.src=asset.data;el.alt=item.text;el.style.width=item.size+"px";}
        else el.alt="Missing image: "+item.text;
      } else el.textContent=item.text;
      el.style.color=item.color;
      if(item.type!=="image")el.style.fontSize=item.size+"px";
      if(item.type==="button")el.type="button";
      el.setAttribute("aria-label","Select "+item.type+" element");
      el.addEventListener("click",event=>{event.stopPropagation();selected=item.id;renderStage();renderInspector();});
      stage.append(el);
    }
    if(!scene.length){const p=document.createElement("p");p.textContent="Blank canvas. Add an element from the toolbox.";stage.append(p);}
    $("visual-count").textContent=scene.length+" / 24 ELEMENTS";
  };
  const renderAssets=()=>{
    const host=$("visual-assets");host.replaceChildren();
    if(!assets.length){const empty=document.createElement("span");empty.textContent="No images yet. Add a PNG, JPG, WebP or GIF.";host.append(empty);return;}
    for(const asset of assets){
      const row=document.createElement("div");row.className="visual-asset-row";
      const img=document.createElement("img");img.src=asset.data;img.alt=""; 
      const name=document.createElement("span");name.textContent=asset.name;
      const addButton=document.createElement("button");addButton.type="button";addButton.textContent="ADD";
      addButton.addEventListener("click",()=>addImageToScene(asset));
      const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Remove "+asset.name);
      remove.addEventListener("click",()=>{assets=assets.filter(x=>x.id!==asset.id);persistAssets();renderAssets();renderStage();});
      row.append(img,name,addButton,remove);host.append(row);
    }
  };
  const renderInspector=()=>{
    const host=$("visual-inspector");host.replaceChildren();
    const item=getSelected();
    if(!item){host.textContent="Select an element on the stage to edit it.";return;}
    const field=(label,type,value,change)=>{
      const wrap=document.createElement("label");wrap.className="visual-control";wrap.textContent=label;
      const input=document.createElement("input");input.type=type;input.value=value;
      input.addEventListener("input",()=>{change(input.value);persist();renderStage();});
      wrap.append(input);host.append(wrap);
    };
    field(item.type==="image"?"ALT TEXT":"TEXT / LABEL","text",item.text,value=>item.text=value);
    if(item.type!=="image")field("COLOR","color",item.color,value=>item.color=value);
    field(item.type==="image"?"WIDTH (PX)":"SIZE","number",item.size,value=>item.size=Math.max(10,Math.min(item.type==="image"?320:88,Number(value)||16)));
    if(item.type==="button"){
      const wrap=document.createElement("label");wrap.className="visual-control";wrap.textContent="ON TAP";
      const select=document.createElement("select");
      for(const [value,label] of [["none","Do nothing"],["increment-score","Add 1 to score"],["change-color","Change background color"],["change-text","Change button label"]]){
        const option=document.createElement("option");option.value=value;option.textContent=label;select.append(option);
      }
      select.value=item.action||"none";select.addEventListener("change",()=>{item.action=select.value;persist();});
      wrap.append(select);host.append(wrap);
    }
    const remove=document.createElement("button");remove.className="visual-remove";remove.type="button";remove.textContent="REMOVE ELEMENT";
    remove.addEventListener("click",()=>{scene=scene.filter(x=>x.id!==item.id);selected=scene[0]?.id||null;persist();renderStage();renderInspector();});
    host.append(remove);
  };
  const add=(type,extra={})=>{
    if(scene.length>=24){$("visual-status").textContent="This scene has reached the 24 element limit.";return;}
    const defaults={heading:{text:"Your Game",color:"#f4f1fa",size:32},text:{text:"A little description",color:"#aaa6b7",size:14},button:{text:"TAP ME",color:"#21182f",size:14,action:"increment-score"},score:{text:"0",color:"#f4f1fa",size:30},emoji:{text:"⭐",color:"#ffffff",size:68},image:{text:extra.name||"Image",color:"#ffffff",size:160,assetId:extra.id||""}};
    const item={id:"item-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,6),type,...defaults[type]};
    scene.push(item);selected=item.id;persist();renderStage();renderInspector();
    $("visual-status").textContent=(type==="image"?"Image":VISUAL_PALETTE.find(x=>x.type===type).label)+" added to the canvas.";
  };
  const addImageToScene=asset=>add("image",asset);
  $("visual-palette").replaceChildren();
  for(const option of VISUAL_PALETTE){
    const button=document.createElement("button");button.type="button";button.className="visual-add";
    const glyph=document.createElement("b");glyph.textContent=option.glyph;
    const label=document.createElement("span");label.textContent=option.label;
    button.append(glyph,label);
    button.addEventListener("click",()=>option.type==="image"?$("visual-asset-input").click():add(option.type));
    $("visual-palette").append(button);
  }
  $("visual-add-assets").addEventListener("click",()=>$("visual-asset-input").click());
  $("visual-asset-input").addEventListener("change",event=>{
    const file=event.target.files?.[0];if(!file)return;
    if(!["image/png","image/jpeg","image/webp","image/gif"].includes(file.type)){ $("visual-status").textContent="Choose a PNG, JPG, WebP or GIF image.";event.target.value="";return; }
    if(file.size>512*1024){$("visual-status").textContent="Images must be 512 KB or smaller.";event.target.value="";return;}
    if(assets.length>=6){$("visual-status").textContent="The local asset library supports up to 6 images.";event.target.value="";return;}
    const reader=new FileReader();
    reader.onload=()=>{
      const data=String(reader.result||"");
      if(!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(data)){ $("visual-status").textContent="This image could not be read.";return; }
      const asset={id:"asset-"+Date.now().toString(36),name:file.name.slice(0,60),data};
      assets.push(asset);persistAssets();renderAssets();addImageToScene(asset);
      $("visual-status").textContent=file.name+" added to your local asset library.";
    };
    reader.onerror=()=>{$("visual-status").textContent="Could not read that image file.";};
    reader.readAsDataURL(file);event.target.value="";
  });
  document.querySelectorAll("[data-template]").forEach(button=>button.addEventListener("click",()=>{
    const template=VISUAL_TEMPLATES[button.dataset.template];if(!template)return;
    scene=normalizeVisualScene(template.map(item=>({...item})));selected=scene[0]?.id||null;
    persist();renderStage();renderInspector();
    $("visual-status").textContent=button.textContent+" template loaded. Make it yours.";
  }));
  $("visual-clear").addEventListener("click",()=>{if(!confirm("Clear every element from this scene?"))return;scene=[];selected=null;persist();renderStage();renderInspector();});
  $("visual-reset").addEventListener("click",()=>{scene=normalizeVisualScene(VISUAL_STARTER.map(item=>({...item})));selected=scene[0].id;persist();renderStage();renderInspector();});
  $("visual-generate").addEventListener("click",()=>{
    const project=buildVisualGameProject(fields.title.value,scene,assets);
    fields.html.value=project.html;fields.css.value=project.css;fields.js.value=project.js;
    fields.html.dispatchEvent(new Event("input",{bubbles:true}));fields.css.dispatchEvent(new Event("input",{bubbles:true}));fields.js.dispatchEvent(new Event("input",{bubbles:true}));
    save();validate();preview();
    $("studio-save-status").textContent="Visual scene converted to editable code";
    $("visual-status").textContent="Code generated. Switch to Code Editor to inspect, preview or export it.";
  });
  renderAssets();renderStage();renderInspector();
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
    const inlineJs = value.js.replace(/<\/script/gi, "<\\/script");
    const previewHtml = value.html.replace(/<head([^>]*)>/i, '<head$1><style>' + value.css.replace(/<\/style/gi,"<\/style") + '</style>').replace(/<script[^>]+src=["']game\.js["'][^>]*><\/script>/i, "<script>" + inlineJs + "</script>");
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
  setupVisualBuilder(fields, save, preview, validate);
  preview(); validate(); save();
}
