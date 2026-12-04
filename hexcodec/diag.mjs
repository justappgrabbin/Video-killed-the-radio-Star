import fs from "fs";
const d=JSON.parse(fs.readFileSync("swarm_art_out.json"));const {W,H}=d;
let black=0,err=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=d.b1[y][x],t=d.B[y][x];if(c[0]+c[1]+c[2]===0)black++;err.push(Math.abs(c[0]-t[0])+Math.abs(c[1]-t[1])+Math.abs(c[2]-t[2]));}
err.sort((a,b)=>a-b);console.log("never painted:",black,"/",W*H,"| error median",err[err.length>>1],"p90",err[(err.length*0.9)|0]);
