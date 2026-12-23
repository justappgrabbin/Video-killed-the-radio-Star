import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
const require=createRequire(import.meta.url), {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const server=spawn(process.execPath,['run-local.mjs'],{cwd:new URL('../',import.meta.url),stdio:'inherit'});
let browser;
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:8765/health')).ok)break;}catch{}await wait(200)}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:412,height:850}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,300));});
 await page.goto('http://127.0.0.1:4173',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:/^Morph( Drama)?$/i}).first().click({timeout:30000});const stage=page.getByTestId('stage');await stage.waitFor();
 await page.waitForFunction(()=>Number(document.querySelector('[data-testid=stage]')?.dataset.busy)>0,{},{timeout:90000});
 await page.getByRole('button',{name:'Sound',exact:true}).click();
 const panel=page.getByTestId('experience-panel');
 await panel.getByRole('button',{name:'Enter world'}).click();
 await page.waitForFunction(()=>document.querySelector('[data-testid=experience-status]')?.textContent?.includes('World composed'),{},{timeout:45000});
 const persisted=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('indiverse-experience-v1-world')));
 let w=await persisted();assert.equal(w.turn,0);console.log('PASS AutoNovel creates relational room, cast, objects and quest',w.title,w.objects);
 await panel.locator('select').first().selectOption('2');
 const object=w.objects[0].name;
 await panel.getByRole('button',{name:'get '+object,exact:true}).first().click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('indiverse-experience-v1-world')||'{}').turn===1,{},{timeout:45000});
 w=await persisted();assert.equal(w.objects[0].parent,'lead');assert.ok((await page.locator('[aria-label=Scenes] button').evaluateAll(x=>x.map(y=>y.title))).some(x=>x.includes('World')));
 await page.waitForTimeout(3500);await stage.screenshot({path:new URL('experience-stage.png',import.meta.url).pathname});
 await panel.getByRole('button',{name:'give '+object,exact:true}).first().click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('indiverse-experience-v1-world')||'{}').quest?.done,{},{timeout:45000});
 w=await persisted();assert.equal(w.objects[0].parent,'other');console.log('PASS interactive user change, real consequence, articulated action shot, scene props and goal',w.history);
 const recipes=await page.evaluate(()=>JSON.parse(localStorage.getItem('indiverse-experience-v1')));assert.equal(recipes.length,2);assert.ok(recipes.every(r=>r.address.includes('gate=')&&r.relation.length===7));console.log('PASS persistent addressed ATO recipes',recipes.map(r=>r.address));
 await panel.getByRole('button',{name:'Replay alternative'}).click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('indiverse-experience-v1-world')||'{}').turn===0,{},{timeout:45000});
 await panel.getByRole('button',{name:'Reuse analogous experience'}).click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('indiverse-experience-v1-world')||'{}').turn===1,{},{timeout:45000});
 await panel.getByRole('button',{name:'drop '+object,exact:true}).first().click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('indiverse-experience-v1-world')||'{}').turn===2,{},{timeout:45000});
 w=await persisted();assert.equal(w.quest.done,false);assert.equal(w.objects[0].parent,'scene');console.log('PASS replay and alternative consequence, analogous action reused');
 await panel.getByRole('button',{name:'Run autonomously'}).click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('indiverse-experience-v1-world')||'{}').quest?.done,{},{timeout:60000});console.log('PASS autonomous repeated decisions complete quest');
 await page.reload({waitUntil:'domcontentloaded'});assert.ok((await persisted()).quest.done);console.log('PASS persistence across reload');
 assert.deepEqual(errors,[]);console.log('PASS no uncaught browser exceptions');
}finally{await browser?.close();server.kill('SIGTERM');}
