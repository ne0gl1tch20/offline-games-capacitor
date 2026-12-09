import test from "node:test";
import assert from "node:assert/strict";
import { validateGameProject, createGameZip } from "./game-studio.js";
import { unzipSync, strFromU8 } from "fflate";

const project = {
  title:"Tiny Runner",
  html:'<!doctype html><html><head><link rel="stylesheet" href="style.css"></head><body><button>Run</button><script src="game.js"></script></body></html>',
  css:"body{margin:0}",
  js:"document.querySelector('button').textContent='Ready'"
};
test("validates a complete offline project",()=>assert.equal(validateGameProject(project).valid,true));
test("requires a title and valid document structure",()=>{
  assert.match(validateGameProject({...project,title:""}).errors.join(" "),/title/);
  assert.match(validateGameProject({...project,html:"<h1>Oops</h1>"}).errors.join(" "),/html element and a body/);
});
test("requires local classic script and stylesheet references",()=>{
  assert.match(validateGameProject({...project,html:"<html><body>Hi</body></html>"}).errors.join(" "),/game.js/);
});
test("rejects ES modules and remote dependencies",()=>{
  assert.match(validateGameProject({...project,html:project.html.replace('src="game.js"','type="module" src="game.js"')}).errors.join(" "),/ES modules/);
  assert.match(validateGameProject({...project,js:"fetch('https://example.com')"}).errors.join(" "),/remote URLs/);
});
test("exports an import-ready ZIP with manifest and three project files",()=>{
  const files=unzipSync(createGameZip(project));
  assert.deepEqual(Object.keys(files).sort(),["arcade-game.json","game.js","index.html","style.css"].sort());
  assert.equal(JSON.parse(strFromU8(files["arcade-game.json"])).title,"Tiny Runner");
  assert.equal(strFromU8(files["game.js"]),project.js);
});
test("does not export invalid projects",()=>assert.throws(()=>createGameZip({...project,title:""}),/title/));

import { buildVisualGameProject, normalizeVisualScene } from "./game-studio.js";

test("visual scene generator creates a valid import-ready game project",()=>{
  const scene=[
    {id:"heading",type:"heading",text:"My Arcade",color:"#ffffff",size:36},
    {id:"score",type:"score",text:"0",color:"#80b8ff",size:32},
    {id:"button",type:"button",text:"PLAY",color:"#21182f",size:14,action:"increment-score"}
  ];
  const project=buildVisualGameProject("Visual Test",scene);
  assert.equal(validateGameProject(project).valid,true);
  assert.ok(project.html.includes('<script src="game.js"></script>'));
  assert.ok(project.html.includes("color:#80b8ff"));
  assert.match(project.js,/score\+\+/);
});
test("visual scene normalization clamps unsafe values and removes unknown elements",()=>{
  const scene=normalizeVisualScene([
    {id:"x",type:"button",text:"<script>",color:"red",size:999,action:"run-code"},
    {id:"x",type:"heading",text:"Duplicate",color:"#ffffff",size:20},
    {id:"bad",type:"iframe",text:"No",color:"#ffffff",size:20}
  ]);
  assert.equal(scene.length,1);
  assert.equal(scene[0].color,"#f4f1fa");
  assert.equal(scene[0].size,88);
  assert.equal(scene[0].action,"none");
});
test("visual generator escapes user-provided text",()=>{
  const project=buildVisualGameProject("Safe",[{id:"h",type:"heading",text:"<img src=x>",color:"#ffffff",size:32}]);
  assert.match(project.html,/&lt;img src=x&gt;/);
  assert.doesNotMatch(project.html,/<img src=x>/);
});

test("visual builder exports referenced local image assets without remote dependencies",()=>{
  const asset={id:"asset-a",name:"star.png",data:"data:image/png;base64,iVBORw0KGgo="};
  const scene=[{id:"art",type:"image",text:"Star art",color:"#ffffff",size:120,assetId:asset.id}];
  const project=buildVisualGameProject("Asset Game",scene,[asset]);
  assert.equal(validateGameProject(project).valid,true);
  assert.ok(project.html.includes('src="'+asset.data+'"'));
  assert.ok(project.html.includes('alt="Star art"'));
  assert.ok(project.html.includes('style="width:120px"'));
  assert.equal(normalizeVisualScene(scene)[0].assetId,"asset-a");
});
test("visual scene allows a deliberately blank canvas",()=>{
  assert.deepEqual(normalizeVisualScene([]),[]);
});
