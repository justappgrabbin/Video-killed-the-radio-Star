// Independent CPU recipe generator: semantic condition vector + seeded composition.
// Not the Five Dollar Model neural network or its weights.
import { createRecipe, type Prop } from './prism';
import { hash, type World } from './world';
export function semanticPrompt(name:string,seed:number,kind:'room'|'object'){
 const t=name.toLowerCase(),features=[/wood|tree|forest|leaf|garden/.test(t),/water|sea|river|rain/.test(t),/metal|key|tool|machine/.test(t),/light|fire|sun|lamp/.test(t),/book|message|letter|paper/.test(t)];
 const palette=features[0]?'emerald':features[1]?'cyan':features[2]?'mauve':features[3]?'gold':features[4]?'amber':['mauve','cyan','amber'][parseInt(hash(name+seed),16)%3];
 const shape=kind==='room'?'geometric tessellation':features[4]?'polygon construct':features[0]?'fractal tree':features[2]?'radial symmetry gear':'radial symmetry emblem';
 return {features:features.map(Number),palette,shape,prompt:palette+' '+shape+' '+name};
}
export async function worldProps(w:World):Promise<Prop[]> {
 const room=w.rooms.find(r=>r.id===w.actors.lead.room)!;
 const entries=[{id:'world-room',name:room.name,x:.5,y:.26,scale:.44,kind:'room' as const},...w.objects.filter(o=>o.parent===room.id||o.parent==='lead'||(o.parent==='other'&&w.actors.other.room===room.id)).map((o,i)=>({id:'world-'+o.id,name:o.name,x:o.parent==='lead'?.32:o.parent==='other'?.69:.32+i*.16,y:o.parent===room.id?.72:.53,scale:.13,kind:'object' as const}))];
 return Promise.all(entries.map(async e=>{const p=semanticPrompt(e.name,w.seed,e.kind);const first=await createRecipe(p.prompt);const parameters=JSON.parse(first.recipe);parameters.seed=parseInt(hash(e.name+w.seed),16);const generated=await createRecipe('',JSON.stringify(parameters));return {...generated,id:e.id,x:e.x,y:e.y,scale:e.scale};}));
}
