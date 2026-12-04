import fs from "fs";
import * as C from "./hexcodec.mjs";
const W=64,H=64,N=12;
const frame=t=>{const cx=12+t*4,cy=32;return Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>Math.min(255,x*2+y+((x-cx)**2+(y-cy)**2<100?180:0))));};
const fr=Array.from({length:N},(_,t)=>frame(t));
const vid=C.videoFromFrames(fr,W,H,"base",8);
let ok=true;for(let i=1;i<N;i++){const s=vid.forward();ok&&=JSON.stringify(C.decodeFrame(s,"base"))===JSON.stringify(C.decodeFrame(vid.encoded[i],"base"));}
let s;for(let i=0;i<N-1;i++)s=vid.back();
const backOk=JSON.stringify(C.decodeFrame(s,"base"))===JSON.stringify(C.decodeFrame(vid.keyframe,"base"));
const a=new C.Address(3,7,9,42,987654);
const js={psnr:Object.fromEntries(Object.keys(C.TIERS).map(t=>[t,Math.round(C.psnr(fr[0],C.decodeFrame(C.encodeFrame(fr[0],W,H,t,8),t))*1e6)/1e6])),
 stats:vid.stats(),dec5:C.decodeFrame(vid.encoded[5],"base"),addr:a.pack(),read:a.readings(),hex:a.asHexagrams(),params:a.asParams()};
const py=JSON.parse(fs.readFileSync("py.json"));
for(const k of Object.keys(py)) console.log((JSON.stringify(py[k])===JSON.stringify(js[k])?"MATCH ":"DIFF  ")+k);
console.log("JS playback exact:",ok,"| JS back button exact:",backOk, "| bits:",C.ADDRESS_BITS);
console.log(js.read, js.psnr);
