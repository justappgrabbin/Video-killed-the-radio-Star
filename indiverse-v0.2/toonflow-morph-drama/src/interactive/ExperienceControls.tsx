import { useEffect, useState, useRef } from 'react';
import { actions, choose, createWorld, describe, eventBeat, learn, reuse, verifyRecipe, type Action, type Recipe, type World } from './world';
import { worldProps } from './semantic';
import { SKINS, type SkinRecipe } from './skin';
import type { Beat, Drama } from '../swarm/drama';
import type { Prop } from './prism';
const KEY='indiverse-experience-v1';
interface CultivationResponse {
 configured:boolean; attached:boolean; processes?:number; world?:{world:World; recipes:Recipe[]}; recipe?:Recipe;
 nourishment?:{umami:number}; metabolism?:{interoceptive?:{dataHunger:number}};
 physiology?:{felt?:{dominantWant:string}};
}
async function cultivationRequest(op:string, body:object={}):Promise<CultivationResponse>{
 const response=await fetch('/api/cultivation/'+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'Local cultivation request failed');
 return result;
}
function read<T>(key:string,fallback:T):T{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}}
const button='rounded-lg border border-white/20 px-3 py-2 text-xs hover:bg-white/10 disabled:opacity-40';
export function ExperienceControls({drama,seed,request,names,types,disabled,onBranch,onVisual,onSkin,onReplay}:{drama:Drama;seed:number;request:string;names:{lead:string;other:string};types:Partial<Record<'lead'|'other',string>>;disabled:boolean;onBranch:(direction:string,event?:Beat)=>void;onVisual:(props:Prop[])=>void;onSkin:(slot:number,skin:SkinRecipe|undefined)=>void;onReplay:()=>void}){
 const [world,setWorld]=useState<World|null>(()=>read(KEY+'-world',null)),[recipes,setRecipes]=useState<Recipe[]>(()=>read(KEY,[])),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[skins,setSkins]=useState<number[]>(()=>read(KEY+'-skins',[-1,-1]));
 const [cultivation,setCultivation]=useState<CultivationResponse|null>(null),[speech,setSpeech]=useState('');
 const savedStory=useRef<{world:World|null;recipes:Recipe[]}|null>(null);
 const attached=Boolean(cultivation?.attached);
 useEffect(()=>{if(attached)return;try{localStorage.setItem(KEY,JSON.stringify(recipes));localStorage.setItem(KEY+'-world',JSON.stringify(world));localStorage.setItem(KEY+'-skins',JSON.stringify(skins));}catch{setStatus('Local storage quota exceeded; export recipes before leaving.');}},[world,recipes,skins,attached]);
 const [running,setRunning]=useState(false);const tick=useRef<()=>void>(()=>{});
 const fail=(e:unknown)=>{setRunning(false);setStatus(e instanceof Error?e.message:String(e));};
 const showResidence=async(result:CultivationResponse)=>{
   setCultivation(result);
   if(result.world){setWorld(result.world.world);setRecipes(result.world.recipes);onVisual(await worldProps(result.world.world));}
 };
 const connect=async()=>{if(!world||busy)return;setRunning(false);setBusy(true);try{
   const prior={world,recipes};
   const result=await cultivationRequest('start',{world:{...world,actors:{...world.actors,lead:{...world.actors.lead,name:'Synthia'}}},consent:true});
   savedStory.current=prior;await showResidence(result);
   setStatus('Recovered Synthia body connected. Experiences are saved in its local checkpoint.');
 }catch(e){fail(e);}finally{setBusy(false);}};
 const disconnect=async()=>{setBusy(true);setRunning(false);try{
   await cultivationRequest('stop');const prior=savedStory.current;setCultivation(null);savedStory.current=null;
   if(prior){setWorld(prior.world);setRecipes(prior.recipes);if(prior.world)onVisual(await worldProps(prior.world));}
   setStatus('Cultivation checkpoint saved; story mode restored.');
 }catch(e){fail(e);}finally{setBusy(false);}};
 const speak=async()=>{if(!world||!attached||busy||!speech.trim())return;setBusy(true);try{
   await showResidence(await cultivationRequest('utterance',{text:speech,turn:world.turn}));
   setSpeech('');setStatus('Your words reached the body’s native physiology. No agent reply was fabricated.');
 }catch(e){fail(e);}finally{setBusy(false);}};
 const start=async()=>{setRunning(false);setBusy(true);try{const w=createWorld(drama,names,seed,types,request);onVisual(await worldProps(w));setWorld(w);onSkin(0,SKINS[skins[0]]);onSkin(1,SKINS[skins[1]]);setStatus('World composed from AutoNovel. Choose an action.');}catch(e){fail(e);}finally{setBusy(false);}};
 const run=async(a:Action)=>{if(!world||busy)return;setBusy(true);try{
 if(attached){
   const result=await cultivationRequest('step',{action:a,turn:world.turn});
   await showResidence(result);
   setStatus('Verified: '+(result.recipe?.outcome||'World action')+' · Umami '+(result.nourishment?.umami??0).toFixed(2));
   return;
 }
 const r=learn(world,a);if(!verifyRecipe(r))throw Error('Recipe verification failed');const visual=await worldProps(r.after);onBranch(r.outcome+' Continue from these verified consequences. '+r.after.actors.other.motivation,eventBeat(world,r));onVisual(visual);setWorld(r.after);setRecipes(old=>old.some(q=>q.id===r.id)?old:[...old,r].slice(-80));setStatus('Verified and saved: '+r.outcome);}catch(e){fail(e);}finally{setBusy(false);}};
 const replay=async()=>{setRunning(false);if(!world)return;const first=recipes.find(r=>r.before.title===world.title&&r.before.seed===world.seed&&r.before.turn===0);if(!first)return;setBusy(true);try{const props=await worldProps(first.before);onReplay();onVisual(props);setWorld(first.before);setStatus('Initial world restored; choose an alternative.');}catch(e){fail(e);}finally{setBusy(false);}};
 const auto=async()=>{if(!world||busy||attached)return;setBusy(true);try{let w=world;for(let i=0;i<3;i++){const a=choose(w,recipes);if(!a){setRunning(false);break;}const r=learn(w,a);if(!verifyRecipe(r))throw Error('Recipe verification failed');const visual=await worldProps(r.after);onBranch(r.outcome,eventBeat(w,r));onVisual(visual);w=r.after;setWorld(w);setRecipes(old=>old.some(q=>q.id===r.id)?old:[...old,r].slice(-80)); // One narrative branch per React render; next autonomous step remains a user-triggered bounded turn.
 break;}if(w.quest.done)setRunning(false);setStatus(w.quest.done?'Autonomous objective fulfilled.':'Autonomous turn completed.');}catch(e){fail(e);}finally{setBusy(false);}};
 tick.current=()=>void auto();
 useEffect(()=>{if(!running||busy||disabled||!world||world.quest.done)return;const timer=window.setTimeout(()=>tick.current(),4000);return ()=>window.clearTimeout(timer);},[running,busy,disabled,world]);
 return <section className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4" data-testid="experience-panel">
 <h3 className="font-semibold">Experiential world</h3><div className="flex flex-wrap gap-2"><button className={button} disabled={disabled||busy||attached} onClick={()=>void start()}>Enter world</button><button className={button} disabled={!world||disabled||busy||world.quest.done||attached} onClick={()=>void auto()}>Agent decides</button><button className={button} disabled={!world||disabled||world.quest.done||attached} onClick={()=>setRunning(x=>!x)}>{running?'Pause autonomy':'Run autonomously'}</button><button className={button} disabled={!world||disabled||busy||attached||!recipes.some(r=>r.before.title===world.title&&r.before.seed===world.seed&&r.before.turn===0)} onClick={()=>void replay()}>Replay alternative</button></div>
 {world&&<div className="space-y-2 border-t border-white/10 pt-3">
 {attached?<><div className="flex flex-wrap items-center gap-2"><strong>Local Synthia residence</strong><span className="text-xs">{cultivation?.processes} body processes · Motive: {cultivation?.physiology?.felt?.dominantWant||'observing'} · Data hunger: {Math.round((cultivation?.metabolism?.interoceptive?.dataHunger??0)*100)}%</span><button className={button} disabled={busy} onClick={()=>void disconnect()}>Save and disconnect</button></div>
 <form className="flex gap-2" onSubmit={e=>{e.preventDefault();void speak();}}><input className="min-w-0 flex-1 rounded bg-slate-900 p-2 text-sm" value={speech} maxLength={1000} onChange={e=>setSpeech(e.target.value)} placeholder="Say something to Synthia" aria-label="Your actual utterance"/><button className={button} disabled={busy||!speech.trim()||world.actors.lead.room!==world.actors.other.room}>Speak</button></form>
 <p className="text-xs">Practice actions are selected by you; the recovered organism records verified consequences. Cultivation does not generate scripted dialogue or run the story’s autonomous actions. The film stage remains a separate visualization.</p></>:<><p className="text-xs">Connect the preserved local Synthia body. Your practice actions and words will be saved in its private training checkpoint.</p><button className={button} disabled={busy||disabled} onClick={()=>void connect()}>Connect Synthia and consent to cultivation</button></>}
 </div>}
 {world&&<><p className="text-sm">{world.title} · Turn {world.turn} · {world.quest.done?'Goal fulfilled':'Goal: deliver '+world.objects.find(o=>o.id===world.quest.object)?.name+' to '+world.actors.other.name}</p><div className="grid gap-2 sm:grid-cols-2">{Object.values(world.actors).map(a=><div key={a.id} className="rounded border border-white/10 p-2 text-xs"><strong>{a.name}</strong> · Gate {a.gate} {a.type||''}<p>{a.motivation}</p><p>{world.rooms.find(r=>r.id===a.room)?.name} · Trust {a.trust} · Tension {a.tension}</p><div className="mt-2 flex flex-wrap gap-1">{actions(world,a.id).filter(x=>!attached||x.verb!=='talk').map(x=><button key={x.verb+x.target} className={button} disabled={busy||disabled} onClick={()=>void run(x)}>{describe(world,x)}</button>)}</div></div>)}</div><p className="text-xs">{world.objects.map(o=>o.name+' → '+(world.actors[o.parent as 'lead'|'other']?.name||world.rooms.find(r=>r.id===o.parent)?.name)).join(' · ')}</p></>}
 <div className="flex flex-wrap gap-2">{names.lead&&[names.lead,names.other].map((name,i)=><label key={i} className="text-xs">{name} skin <select className="rounded bg-slate-900 p-2" value={skins[i]} onChange={e=>{const n=Number(e.target.value);setSkins(s=>s.map((v,k)=>k===i?n:v));onSkin(i,SKINS[n]);}}><option value={-1}>Original</option>{SKINS.map((s,k)=><option key={s.name} value={k}>{s.name}</option>)}</select></label>)}</div>
 <div className="flex flex-wrap gap-2"><span className="text-xs">{recipes.length} local experience recipes</span>{world&&!attached&&recipes.some(r=>reuse(world,r))&&<button className={button} disabled={busy||disabled} onClick={()=>{const a=recipes.map(r=>reuse(world,r)).find(Boolean);if(a)void run(a);}}>Reuse analogous experience</button>}<button className={button} disabled={!recipes.length} onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(recipes,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='indiverse-experiences.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Export experiences</button></div><p role="status" data-testid="experience-status" className="text-xs text-emerald-200">{busy?'Composing and verifying…':status}</p>
 </section>;
}
