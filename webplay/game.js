(() => {
const $=id=>document.getElementById(id), N=4;
const empty=()=>Array.from({length:N},()=>Array(N).fill(0));
let board=empty(),score=0,best=0,previous=null,start=null;
function spawn(){const spots=[];board.forEach((row,r)=>row.forEach((v,c)=>{if(!v)spots.push([r,c])}));if(!spots.length)return;const [r,c]=spots[Math.floor(Math.random()*spots.length)];board[r][c]=Math.random()<.9?2:4}
function fresh(){board=empty();score=0;previous=null;spawn();spawn();render()}
function compress(line){const vals=line.filter(Boolean),out=[];let gained=0;for(let i=0;i<vals.length;i++){if(vals[i]===vals[i+1]){out.push(vals[i]*2);gained+=vals[i]*2;i++}else out.push(vals[i])}while(out.length<N)out.push(0);return {line:out,gained}}
function canMove(){return board.some(row=>row.includes(0))||board.some((row,r)=>row.some((v,c)=>(c<3&&v===row[c+1])||(r<3&&v===board[r+1][c])))}
function move(dir){const before=JSON.stringify(board),next=board.map(r=>[...r]);let gained=0;for(let i=0;i<N;i++){let line=dir==="left"||dir==="right"?[...next[i]]:next.map(r=>r[i]);if(dir==="right"||dir==="down")line.reverse();const x=compress(line);gained+=x.gained;line=x.line;if(dir==="right"||dir==="down")line.reverse();if(dir==="left"||dir==="right")next[i]=line;else line.forEach((v,r)=>next[r][i]=v)}if(JSON.stringify(next)===before)return;previous={board:board.map(r=>[...r]),score};board=next;score+=gained;best=Math.max(best,score);spawn();render()}
function render(){$("score").textContent=score.toLocaleString();$("best").textContent=best.toLocaleString();$("board").innerHTML="";board.forEach(row=>row.forEach(v=>{const cell=document.createElement("div");cell.className="tile"+(v?" v"+v:"");cell.setAttribute("role","gridcell");if(v)cell.textContent=v;$("board").append(cell)}));$("undo").disabled=!previous;const over=!canMove();$("overlay").classList.toggle("hidden",!over);if(over){$("result").textContent="No moves left";$("message").textContent="Start a fresh board and try again."}}
$("restart").addEventListener("click",fresh);$("continue").addEventListener("click",fresh);$("undo").addEventListener("click",()=>{if(!previous)return;board=previous.board;score=previous.score;previous=null;render()});
const keys={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down"};window.addEventListener("keydown",e=>{if(keys[e.key]){e.preventDefault();move(keys[e.key])}});
$("board").addEventListener("pointerdown",e=>{start=[e.clientX,e.clientY]});$("board").addEventListener("pointerup",e=>{if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;if(Math.max(Math.abs(dx),Math.abs(dy))<20)return;move(Math.abs(dx)>Math.abs(dy)?(dx>0?"right":"left"):(dy>0?"down":"up"))});
fresh();
})();