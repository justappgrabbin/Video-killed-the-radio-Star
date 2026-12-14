// A built board becomes a working thing: a playable game for game domains, a usable app for app domains.
// The page is handed to v64's own become() (living.html show()), so the swarm becomes it.
// Every cell keeps its role from the board; the domain only gives it words. Neighbours are the solid's own.
import { BOARD } from './geometry.mjs';

export function realize(board, domain, { title = '' } = {}) {
  const data = JSON.stringify({ board, terms: domain.terms, kind: domain.kind, id: domain.id,
    cells: BOARD.cells.map(c => ({ pos: c.pos, kind: c.kind })), adj: BOARD.adj });
  const esc = s => String(s).replace(/[<&>]/g, c => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;' }[c]));
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#0d0d12;color:#dde;font:15px system-ui}#bar{padding:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
button{background:#1b1e2a;color:#dde;border:1px solid #445;border-radius:6px;padding:8px 12px;font-size:15px;min-height:44px}svg{width:100%;height:70vh;touch-action:none}
text{font-size:3px;fill:#eef;text-anchor:middle;dominant-baseline:middle;pointer-events:none}#log{padding:0 8px;font-size:13px;color:#bcd}</style></head><body>
<div id="bar"><b>${esc(domain.id)}</b><span id="st"></span><button id="l">◀ turn</button><button id="r">turn ▶</button></div>
<svg id="sv" viewBox="-60 -60 120 120"></svg><div id="log">${esc(title)}</div>
<script>
const D=${data};const sv=document.getElementById("sv"),st=document.getElementById("st"),log=document.getElementById("log");
const ROLE=["empty","wall","interactable","hazard","collectable"],COL=["#2a3348","#5a5f70","#3d8bfd","#e5484d","#f5c542"];
let yaw=0.6,pitch=0.35;const s=D.board.slice(),PASS=t=>t===0||t===3||t===4;
let at=s.findIndex(PASS);if(at<0)at=0;let hp=3,score=0,pressed=0,open=s.map(()=>false);
const proj=p=>{const x=p[0]*Math.cos(yaw)+p[2]*Math.sin(yaw),z=-p[0]*Math.sin(yaw)+p[2]*Math.cos(yaw),y=p[1]*Math.cos(pitch)-z*Math.sin(pitch);return{x:x*50,y:-y*50,z};};
function word(i){return D.terms[s[i]];}
function act(i){
 if(D.kind==="game"){
  if(i!==at&&!D.adj[at].includes(i)){log.textContent="too far: you can only step to a touching cell";return;}
  if(s[i]===1){log.textContent="a "+word(i)+" blocks the way";return;}
  if(s[i]===2&&!open[i]){open[i]=true;log.textContent="you opened the "+word(i);draw();return;}
  at=i;if(s[i]===3){hp--;log.textContent="the "+word(i)+" hurts you";}
  if(s[i]===4){score++;log.textContent="you took the "+word(i);s[i]=0;}
  if(hp<=0){log.textContent="you fell. tap any cell to start again";hp=3;score=0;s.splice(0,s.length,...D.board);open.fill(false);at=s.findIndex(PASS);}
 }else{
  if(s[i]===2){pressed++;log.textContent=word(i)+" pressed ("+pressed+")";}
  else if(s[i]===3){s[i]=0;log.textContent=word(i)+" dismissed";}
  else if(s[i]===4){log.textContent="opened "+word(i)+" "+i+" — neighbours: "+D.adj[i].map(j=>word(j)).join(", ");}
  else log.textContent=word(i);
 }draw();}
function draw(){const P=D.cells.map(c=>proj(c.pos)),order=P.map((p,i)=>i).sort((a,b)=>P[a].z-P[b].z);let h="";
 for(const i of order){const p=P[i],r=D.cells[i].kind==="pentagon"?7:4.5,n=D.cells[i].kind==="pentagon"?5:3,f=0.55+0.45*(p.z+1)/2;
  const pts=[...Array(n)].map((_,k)=>{const a=k/n*6.283-1.57;return(p.x+r*Math.cos(a)).toFixed(2)+","+(p.y+r*Math.sin(a)).toFixed(2)}).join(" ");
  const c=s[i]===2&&open[i]?"#2a3348":COL[s[i]];
  h+='<polygon points="'+pts+'" fill="'+c+'" opacity="'+f.toFixed(2)+'" stroke="'+(i===at&&D.kind==="game"?"#fff":"#111")+'" stroke-width="'+(i===at&&D.kind==="game"?1:0.3)+'" data-i="'+i+'"/>';
  h+='<text x="'+p.x.toFixed(2)+'" y="'+p.y.toFixed(2)+'">'+(i===at&&D.kind==="game"?"you":word(i))+'</text>';}
 sv.innerHTML=h;st.textContent=D.kind==="game"?"life "+hp+" · found "+score:"pressed "+pressed;}
sv.onclick=e=>{const i=e.target.dataset?.i;if(i!==undefined)act(+i);};
document.getElementById("l").onclick=()=>{yaw-=0.5;draw();};document.getElementById("r").onclick=()=>{yaw+=0.5;draw();};
draw();
</script></body></html>`;
}
