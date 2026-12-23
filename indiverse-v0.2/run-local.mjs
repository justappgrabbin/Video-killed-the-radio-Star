// Dependency-free local launcher for the prebuilt prototype (Node 20+, Java 17+).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=dirname(fileURLToPath(import.meta.url)), dist=resolve(root,'toonflow-morph-drama/dist'), bridge=resolve(root,'prism-bridge');
if(!existsSync(resolve(dist,'index.html'))||!existsSync(resolve(bridge,'build/prism.jar'))) throw Error('Run the build steps in README first.');
const child=spawn('java',['-cp','build/prism.jar'+(process.platform==='win32'?';':':')+'build/runtime/*','prism.bridge.BridgeKt'],{cwd:bridge,stdio:'inherit'});
child.on('error',e=>{console.error(e.message);process.exit(1)});
child.on('exit',code=>{if(!closing){console.error('Prism exited: '+code);process.exit(1)}});
let closing=false;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.svg':'image/svg+xml','.txt':'text/plain','.onnx':'application/octet-stream','.woff2':'font/woff2'};
const send=(res,status,obj)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(obj));};
const server=createServer(async(req,res)=>{
 try {
  const uri=new URL(req.url,'http://localhost');
  if(uri.pathname.startsWith('/api/prism/')){
    const operation=uri.pathname.split('/').pop();
    if(!['analyze','visual'].includes(operation)||req.method!=='POST')return send(res,404,{error:'Unknown operation'});
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>32768)return send(res,413,{error:'Request too large'});chunks.push(chunk)}
    const r=await fetch('http://127.0.0.1:8765/'+operation,{method:'POST',body:Buffer.concat(chunks),headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(14000)});
    res.writeHead(r.status,{'Content-Type':'application/json'});return res.end(await r.text());
  }
  if(uri.pathname==='/api/voice/status')return send(res,200,{ready:false});
  if(uri.pathname==='/api/health')return send(res,200,{ok:true,service:'local interactive video'});
  if(uri.pathname.startsWith('/api/'))return send(res,503,{error:'Optional cloud services are disabled in local mode.'});
  if(!['GET','HEAD'].includes(req.method))return send(res,405,{error:'Method not allowed'});
  let p=resolve(dist,'.'+decodeURIComponent(uri.pathname));
  if(p!==dist&&!p.startsWith(dist+sep))return send(res,403,{error:'Forbidden'});
  if(p===dist||!existsSync(p)&&!extname(p))p=resolve(dist,'index.html');
  if(!existsSync(p)||!statSync(p).isFile())return send(res,404,{error:'Not found'});
  res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream','Content-Length':statSync(p).size,'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'});
  if(req.method==='HEAD')return res.end();createReadStream(p).pipe(res);
 }catch(e){if(!res.headersSent)send(res,503,{error:'Local bridge unavailable: '+e.message});else res.destroy();}
});
server.on('error', e=>{console.error(e.message);closing=true;child.kill();process.exit(1)});
server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('Interactive video: http://127.0.0.1:'+server.address().port));
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{closing=true;child.kill();server.close(()=>process.exit(0));});
