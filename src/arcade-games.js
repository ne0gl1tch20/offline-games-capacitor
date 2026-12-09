const COLORS = { bg: "#171820", panel: "#242630", ink: "#f5f2ec", muted: "#aaa8b4", accent: "#b6a0ff", coral: "#ff987f", mint: "#83dfbf" };

export function mountArcadeGame(canvas, mode, onScore = () => {}) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let raf = 0, alive = true, score = 0, best = 0, last = 0, elapsed = 0;
  let width = 0, height = 0, dpr = 1;
  let lane = 1, obstacles = [], spawnIn = 0.9, ended = false;
  let cells = [], selected = -1, moves = 0;
  const hexDirs = [[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
  const hexDistance = (a,b) => (Math.abs(a.q-b.q)+Math.abs(a.q+a.r-b.q-b.r)+Math.abs(a.r-b.r))/2;
  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width); height = Math.max(1, rect.height);
    canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  function rounded(x,y,w,h,r,color) {
    ctx.fillStyle=color; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
  }
  function initHex() {
    cells=[]; for(let q=-2;q<=2;q++) for(let r=-2;r<=2;r++) if(Math.abs(q+r)<=2) cells.push({q,r,value:[2,2,2,4,4,8][Math.floor(Math.random()*6)]});
    score=0; moves=0; selected=-1; ended=false; onScore(score);
  }
  function hexCenter(cell,size) {
    return {x:width/2+size*Math.sqrt(3)*(cell.q+cell.r/2),y:height*.47+size*1.5*cell.r};
  }
  function drawHex() {
    ctx.fillStyle=COLORS.bg;ctx.fillRect(0,0,width,height);
    ctx.fillStyle=COLORS.muted;ctx.font="600 11px system-ui";ctx.textAlign="center";ctx.fillText("TAP TWO CONNECTED MATCHING TILES",width/2,25);
    const size=Math.min((width-38)/Math.sqrt(3)/6,(height-100)/9,34);
    cells.forEach((cell,i)=>{
      const p=hexCenter(cell,size),s=size*.94;
      ctx.beginPath();for(let k=0;k<6;k++){const a=Math.PI/3*k-Math.PI/6;const x=p.x+s*Math.cos(a),y=p.y+s*Math.sin(a);k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();
      ctx.fillStyle=cell.value>=64?COLORS.coral:cell.value>=16?COLORS.accent:cell.value>=8?"#5d536f":"#353744";ctx.fill();
      if(i===selected){ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.stroke();}
      ctx.fillStyle=COLORS.ink;ctx.font="700 "+Math.max(12,size*.48)+"px system-ui";ctx.fillText(cell.value,p.x,p.y+size*.16);
    });
    ctx.fillStyle=COLORS.ink;ctx.font="700 25px system-ui";ctx.fillText(score.toLocaleString(),width/2,height-43);
    ctx.fillStyle=COLORS.muted;ctx.font="11px system-ui";ctx.fillText("SCORE",width/2,height-25);
  }
  function hexTap(x,y) {
    const size=Math.min((width-38)/Math.sqrt(3)/6,(height-100)/9,34);
    let hit=-1,dist=Infinity;cells.forEach((c,i)=>{const p=hexCenter(c,size),d=Math.hypot(p.x-x,p.y-y);if(d<size*.9&&d<dist){hit=i;dist=d;}});
    if(hit<0)return;
    if(selected<0){selected=hit;return;}
    if(selected===hit){selected=-1;return;}
    const a=cells[selected],b=cells[hit];
    if(a.value===b.value&&hexDistance(a,b)===1){
      a.value*=2;score+=a.value;cells.splice(hit,1);moves++;let empty=[];
      for(let q=-2;q<=2;q++)for(let r=-2;r<=2;r++)if(Math.abs(q+r)<=2&&!cells.some(c=>c.q===q&&c.r===r))empty.push({q,r});
      if(empty.length){const p=empty[Math.floor(Math.random()*empty.length)];cells.push({...p,value:Math.random()<.8?2:4});}
      onScore(score);
    }
    selected=-1;
  }
  function drawOrbit(dt) {
    elapsed+=dt;spawnIn-=dt;
    if(spawnIn<=0){obstacles.push({lane:Math.floor(Math.random()*3),y:-30});spawnIn=Math.max(.42,1.05-score/5000);}
    obstacles.forEach(o=>o.y+=dt*(220+Math.min(score*.025,180)));
    obstacles=obstacles.filter(o=>o.y<height+30);
    const playerY=height*.78;
    if(obstacles.some(o=>o.lane===lane&&o.y>playerY-19&&o.y<playerY+19))ended=true;
    score=Math.floor(elapsed*10);onScore(score);
    ctx.fillStyle=COLORS.bg;ctx.fillRect(0,0,width,height);
    ctx.fillStyle=COLORS.muted;ctx.font="600 11px system-ui";ctx.textAlign="center";ctx.fillText("TAP LEFT OR RIGHT TO CHANGE LANES",width/2,26);
    const laneW=Math.min(94,(width-44)/3),start=width/2-laneW*1.5;
    for(let i=0;i<3;i++){rounded(start+i*laneW+5,55,laneW-10,height-105,18,i===lane?"#343044":"#20222b");}
    obstacles.forEach(o=>rounded(start+o.lane*laneW+laneW*.28,o.y-13,laneW*.44,26,9,COLORS.coral));
    rounded(start+lane*laneW+laneW*.24,playerY-16,laneW*.52,32,11,COLORS.mint);
    ctx.fillStyle=COLORS.ink;ctx.font="700 25px system-ui";ctx.fillText(score.toLocaleString(),width/2,height-25);
    if(ended){ctx.fillStyle="#101116d9";ctx.fillRect(0,0,width,height);ctx.fillStyle=COLORS.ink;ctx.font="700 27px system-ui";ctx.fillText("Run over",width/2,height/2-12);ctx.font="13px system-ui";ctx.fillStyle=COLORS.muted;ctx.fillText("Tap to try again",width/2,height/2+17);}
  }
  function frame(now) {
    if(!alive)return;const dt=Math.min((now-last)/1000||0,.04);last=now;
    if(mode==="hex-tiles")drawHex();else if(!ended)drawOrbit(dt);else drawOrbit(0);
    raf=requestAnimationFrame(frame);
  }
  function pointer(e) {
    const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    if(mode==="hex-tiles"){hexTap(x,y);return;}
    if(ended){lane=1;obstacles=[];elapsed=0;score=0;spawnIn=.8;ended=false;onScore(0);return;}
    lane=x<width/3?0:x>width*2/3?2:1;
  }
  canvas.addEventListener("pointerdown",pointer);
  const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;
  observer?.observe(canvas);resize();if(mode==="hex-tiles")initHex();
  raf=requestAnimationFrame(frame);
  return ()=>{alive=false;cancelAnimationFrame(raf);observer?.disconnect();canvas.removeEventListener("pointerdown",pointer);};
}
