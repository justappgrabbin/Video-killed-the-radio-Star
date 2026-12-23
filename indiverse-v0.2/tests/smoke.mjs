import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const server=spawn(process.execPath,['run-local.mjs'],{cwd:new URL('../',import.meta.url),stdio:'inherit'});
let browser;
const base='http://127.0.0.1:4173';
async function api(path,body){const r=await fetch(base+'/api/prism/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,200);return r.json();}
try {
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:8765/health')).ok)break;}catch{} await wait(200);}
 const a=await api('analyze',{prompt:'Lin Shen finds a key. Su Wan opens the door. 2 4 6 8',context:'The room is quiet'});
 assert.ok(a.hash); assert.ok(a.patterns.some(p=>p.title.includes('Constant-Difference'))); console.log('PASS original Kotlin linguistic/pattern engines',JSON.stringify(a));
 const v=await api('visual',{prompt:'emerald tree 5'});assert.equal(v.kind,'LSYSTEM_TREE');assert.match(v.svg,/<line /);assert.ok(!v.svg.includes('width="100%"'));const v2=await api('visual',{prompt:'',recipe:v.recipe});assert.equal(v2.svg,v.svg);console.log('PASS original Kotlin procedural generation and recipe roundtrip');
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:412,height:850}});
 await page.addInitScript(() => {window.__prismDraws=0; const draw=CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage=function(im,...args){if(im instanceof HTMLImageElement && im.naturalWidth===400 && im.naturalHeight===260 && im.src.startsWith('blob:'))window.__prismDraws++;return draw.call(this,im,...args)};});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('browser console:',m.text().slice(0,300));});
 await page.goto(base,{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:/^Morph( Drama)?$/i}).first().click({timeout:30000});
 const stage=page.getByTestId('stage'); await stage.waitFor({timeout:30000});await page.getByRole('button',{name:'Branch story'}).waitFor();
 await page.waitForFunction(()=>Number(document.querySelector('[data-testid=stage]')?.dataset.busy)>0,{},{timeout:90000});
 console.log('PASS stage actually rendered',await stage.getAttribute('data-busy'));
 await page.getByRole('button',{name:'Sound',exact:true}).click(); // deterministic test without optional speech
 const before=await page.locator('[aria-label=Scenes] button').evaluateAll(bs=>bs.map(b=>b.title));
 await page.getByLabel('What happens next?').fill('Lin Shen finds a key. Su Wan opens the door.');
 await page.getByRole('button',{name:'Branch story'}).click();
 await page.waitForFunction(()=>document.querySelector('[data-testid=branch-revision]')?.textContent?.includes('1'),{},{timeout:30000});
 const after=await page.locator('[aria-label=Scenes] button').evaluateAll(bs=>bs.map(b=>b.title));assert.equal(after[0],before[0]);assert.notDeepEqual(after,before);
 assert.ok(await page.getByTestId('prism-analysis').isVisible());console.log('PASS live UI branching preserves first shot and changes future',before.length,after.length);
 await page.getByRole('button',{name:'Insert into scene'}).click();
 await page.getByTestId('scene-prop').first().waitFor({timeout:30000});
 await page.waitForFunction(()=>window.__prismDraws>0,{},{timeout:30000});
 await page.waitForTimeout(1800);
 await stage.screenshot({path:new URL('stage-with-prop.png',import.meta.url).pathname});
 const px=await stage.evaluate(c=>c.toDataURL());
 await page.getByRole('button',{name:'Remove',exact:true}).first().click();
 await page.waitForTimeout(1500);assert.notEqual(await stage.evaluate(c=>c.toDataURL()),px);
 assert.equal(await page.getByTestId('scene-prop').count(),0);console.log('PASS live procedural asset insertion and removal');
 await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForTimeout(1200);
 assert.ok(await page.getByRole('button',{name:'Pause',exact:true}).isVisible());
 await page.getByLabel('What happens next?').fill('Su Wan drops a cake. Lin Shen laughs.');
 await page.getByRole('button',{name:'Branch story'}).click();
 await page.waitForFunction(()=>document.querySelector('[data-testid=branch-revision]')?.textContent?.includes('2'),{},{timeout:30000});
 assert.ok(await page.getByRole('button',{name:'Pause',exact:true}).isVisible());
 await page.getByRole('button',{name:'Pause',exact:true}).click();console.log('PASS playback stays running during second live branch');
 await page.screenshot({path:new URL('interactive-mobile.png',import.meta.url).pathname,fullPage:false});
 assert.deepEqual(errors,[]);console.log('PASS no uncaught browser errors');
 const worker=readdirSync(new URL('../toonflow-morph-drama/dist/assets/',import.meta.url)).find(x=>/^worker-.*\.js$/.test(x));
 assert.ok(worker);
 const voice=await page.evaluate(async worker=>{return await new Promise((resolve,reject)=>{const w=new Worker('/assets/'+worker,{type:'module'});const timer=setTimeout(()=>{w.terminate();reject(new Error('voice timed out'))},60000);w.onerror=e=>{clearTimeout(timer);w.terminate();reject(new Error(e.message))};w.onmessage=({data:m})=>{if(m.kind==='open')w.postMessage({kind:'say',id:1,text:'The stage is alive.',voice:'Bella',speed:1});else if(m.kind==='failed'){clearTimeout(timer);w.terminate();reject(new Error(m.why));}else if(m.kind==='said'){clearTimeout(timer);w.terminate();const a=m.audio;resolve({samples:a?.length??0,peak:a?.reduce((n,x)=>Math.max(n,Math.abs(x)),0)??0});}};w.postMessage({kind:'open',base:location.origin+'/voice/'});});},worker);
 assert.ok(voice.samples>200&&voice.peak>0.001);console.log('PASS original bundled Kitten voice actually synthesizes audio',voice);
} finally {await browser?.close();server.kill('SIGTERM');}
