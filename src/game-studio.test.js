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
