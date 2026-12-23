// Bounded independent TypeScript adaptation of LIGHT containment/action/quest semantics.
// Upstream MIT: facebookresearch/LIGHT, 71a06cae8573048b1af41507ac52fe33b650fab3.
import type { Drama, Beat } from '../swarm/drama';
import { readTale, type Names } from '../swarm/novel';
import { completeAnalogy, toBitString, verifyInvolution } from '../swarm/vendor/klein/boolean-ato.mjs';
import { canonicalAddress, normalizeAddress } from '../swarm/vendor/klein/address-space.mjs';
export type ActorId = 'lead'|'other';
export type Verb = 'get'|'give'|'drop'|'talk'|'move'|'inspect';
export interface Action { actor: ActorId; verb: Verb; target: string }
export interface Actor { id: ActorId; name: string; room: string; gate: number; type?: string; motivation: string; trust: number; tension: number }
export interface ObjectNode { id:string; name:string; parent:string; portable:boolean }
export interface World { version:1; title:string; seed:number; gate:number; line:number; rooms:{id:string;name:string}[]; actors:Record<ActorId,Actor>; objects:ObjectNode[]; quest:{object:string;recipient:ActorId;done:boolean}; turn:number; history:string[] }
export interface Recipe { version:1; id:string; address:string; unresolved:string[]; before:World; action:Action; after:World; outcome:string; relation:string; features:string[] }
export const FEATURES = ['portable','held by lead','held by other','in room','quest complete','trust positive','tension elevated'];
export const hash = (s:string) => {let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,'0');};
export function createWorld(drama:Drama,names:Names,seed:number,types:Partial<Record<ActorId,string>>={},request=''):World {
  const text=request||drama.beats.filter(b=>b.event||b.speaker==='narrator').map(b=>b.event||b.text).join('. ');
  const clauses=readTale(text,names).clauses.filter(c=>typeof c!=='string');
  const candidates=clauses.flatMap(c=>c.o && /^(find|found|take|get|give|drop|bring|carry|pick|open|close|hold|receive|offer|hide|steal|put|see|show|return|buy|sell|read|lose|want|need)$/.test(c.v) && !c.o.startsWith('@') && !/^(it|this|that|nothing|everything|something|someone|the truth)$/i.test(c.o) ? [c.o] : []);
  const items=[...new Set(candidates.map(x=>x.replace(/^(the|a|an) /i,'').trim().slice(0,60)).filter(Boolean))].slice(0,4);
  if(!items.length)items.push('message');
  const place=clauses.flatMap(c=>c.pps.filter(([p,o])=>['in','at','near','inside'].includes(p)&&!o.startsWith('@')).map(([,o])=>o))[0]||'meeting place';
  const actor=(id:ActorId):Actor=>({id,name:id==='lead'?names.lead:names.other,room:'scene',gate:id==='lead'?drama.gate:drama.partnerGate,type:types[id],motivation:id==='lead'?'Understand and resolve the situation':'Receive the needed object and establish trust',trust:0,tension:0});
  return {version:1,title:drama.title,seed,gate:drama.gate,line:drama.line,rooms:[{id:'scene',name:place},{id:'quiet',name:'quiet adjoining space'}],actors:{lead:actor('lead'),other:actor('other')},objects:items.map((name,i)=>({id:'object-'+i,name,parent:'scene',portable:true})),quest:{object:'object-0',recipient:'other',done:false},turn:0,history:[]};
}
function peer(id:ActorId):ActorId{return id==='lead'?'other':'lead';}
export function actions(w:World,id:ActorId):Action[]{
  const a=w.actors[id], b=w.actors[peer(id)], same=a.room===b.room, out:Action[]=[];
  for(const o of w.objects){
    if(o.parent===a.room){out.push({actor:id,verb:'inspect',target:o.id});if(o.portable&&w.objects.filter(x=>x.parent===id).length<3)out.push({actor:id,verb:'get',target:o.id});}
    if(o.parent===id){out.push({actor:id,verb:'drop',target:o.id});if(same)out.push({actor:id,verb:'give',target:o.id});}
  }
  if(same)out.push({actor:id,verb:'talk',target:b.id});
  for(const room of w.rooms)if(room.id!==a.room)out.push({actor:id,verb:'move',target:room.id});
  return out;
}
export function describe(w:World,a:Action){const target=w.objects.find(o=>o.id===a.target)?.name||w.rooms.find(r=>r.id===a.target)?.name||w.actors[a.target as ActorId]?.name||a.target;return a.verb+' '+target;}
export function applyAction(w:World,a:Action):{world:World;outcome:string}{
  if(!actions(w,a.actor).some(x=>x.verb===a.verb&&x.target===a.target))throw Error('This action is not reachable in the current world.');
  const n:World=JSON.parse(JSON.stringify(w)), actor=n.actors[a.actor], other=n.actors[peer(a.actor)], o=n.objects.find(x=>x.id===a.target), name=actor.name;
  let outcome='';
  switch(a.verb){
    case 'get':o!.parent=a.actor;actor.tension=Math.max(0,actor.tension-1);outcome=name+' picks up the '+o!.name+'.';break;
    case 'give':o!.parent=other.id;actor.trust++;other.trust++;other.tension=Math.max(0,other.tension-1);outcome=name+' gives the '+o!.name+' to '+other.name+'.';break;
    case 'drop':o!.parent=actor.room;actor.tension++;outcome=name+' drops the '+o!.name+'.';break;
    case 'move':actor.room=a.target;actor.tension=Math.max(0,actor.tension-1);outcome=name+' enters the '+n.rooms.find(r=>r.id===a.target)!.name+'.';break;
    case 'talk':actor.trust++;other.trust++;outcome=name+' tells '+other.name+', “Let us work this out together.”';break;
    case 'inspect':outcome=name+' examines the '+o!.name+'.';break;
  }
  const done=n.objects.find(x=>x.id===n.quest.object)?.parent===n.quest.recipient;
  if(done&&!n.quest.done)outcome+=' The shared goal is fulfilled.';
  n.quest.done=done;n.turn++;n.history.push(outcome);return {world:n,outcome};
}
function vector(w:World,target:string){const o=w.objects.find(x=>x.id===target);return [!!o?.portable,o?.parent==='lead',o?.parent==='other',w.rooms.some(r=>r.id===o?.parent),w.quest.done,w.actors.lead.trust>0,w.actors.lead.tension>0].map(Number);}
export function learn(w:World,a:Action):Recipe{
  const {world:after,outcome}=applyAction(w,a),v=vector(w,a.target),next=vector(after,a.target),relation=completeAnalogy(v,next,v);
  if(!verifyInvolution(v,next)||toBitString(relation.result)!==toBitString(next))throw Error('ATO verification failed');
  const addr=normalizeAddress({dimension:'Evolution',gate:w.actors[a.actor].gate,line:w.line,scope:'Personal'},{allowUnresolved:true});
  return {version:1,id:hash(JSON.stringify([w,a])),address:canonicalAddress(addr),unresolved:[...addr.unresolved],before:w,action:a,after,outcome,relation:toBitString(relation.relation),features:FEATURES};
}
export function verifyRecipe(r:Recipe):boolean{try{return JSON.stringify(learn(r.before,r.action))===JSON.stringify(r);}catch{return false;}}
export function reuse(w:World,r:Recipe):Action|undefined{if(!verifyRecipe(r))return;for(const a of actions(w,r.action.actor).filter(a=>a.verb===r.action.verb)){const before=vector(w,a.target),previous=vector(r.before,r.action.target);if(toBitString(before)!==toBitString(previous))continue;const predicted=completeAnalogy(previous,vector(r.after,r.action.target),before);if(toBitString(predicted.result)===toBitString(vector(applyAction(w,a).world,a.target)))return a;}}
export function choose(w:World,recipes:Recipe[]):Action|undefined{if(w.quest.done)return;const candidates=actions(w,'lead'),o=w.objects.find(x=>x.id===w.quest.object)!;const desired=o.parent==='lead'?'give':'get';const preferred=candidates.find(a=>a.target===o.id&&a.verb===desired);if(preferred){for(const r of recipes){const a=reuse(w,r);if(a?.verb===preferred.verb&&a.target===preferred.target)return a;}return preferred;}const targetRoom=o.parent==='other'?w.actors.other.room:w.rooms.some(r=>r.id===o.parent)?o.parent:w.actors.other.room;return candidates.find(a=>a.verb==='move'&&a.target===(o.parent==='lead'?w.actors.other.room:targetRoom));}
export function eventBeat(w:World,r:Recipe):Beat{return {id:'experience-'+r.id,label:'World · '+r.action.verb,gate:w.actors[r.action.actor].gate,line:w.line,figure:'two',shot:'wide',frame:'two',speaker:r.action.verb==='talk'?(r.action.actor==='lead'?'you':'partner'):'narrator',text:r.outcome,seconds:Math.max(4,2+r.outcome.split(' ').length*.35),event:r.outcome,move:{type:r.action.verb==='talk'?'nod':r.action.verb==='give'?'heart':r.action.verb==='move'?'away':'point',by:r.action.actor==='lead'?0:1,own:true},moods:['calm','calm']};}
