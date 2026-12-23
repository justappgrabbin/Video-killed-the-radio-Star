import { useState } from 'react';
import { analyzeDirection, createRecipe, type Analysis, type Prop } from './prism';
export function InteractiveControls({disabled,assetDisabled,context,onBranch,props,onProps,revision}: {disabled:boolean;assetDisabled:boolean;context:string;onBranch:(d:string)=>void;props:Prop[];onProps:(p:Prop[])=>void;revision:number}) {
  const [direction,setDirection]=useState(''); const [prompt,setPrompt]=useState('emerald tree 5');
  const [recipe,setRecipe]=useState(''); const [busy,setBusy]=useState(false); const [analysis,setAnalysis]=useState<Analysis|null>(null); const [status,setStatus]=useState('');
  const run=async (action:()=>Promise<void>)=>{setBusy(true);setStatus('');try{await action()}catch(e){setStatus(e instanceof Error?e.message:String(e))}finally{setBusy(false)}};
  const btn='min-h-11 rounded-lg px-3 py-2 text-sm font-semibold bg-blue-600 text-white disabled:opacity-40';
  const field='w-full rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-900 p-2 text-sm';
  const add=()=>run(async()=>{if(props.length>=6)throw new Error('Maximum six props per scene. Remove one first.'); const r=await createRecipe(prompt,recipe.trim()||undefined);onProps([...props,{...r,id:crypto.randomUUID(),x:.22,y:.42,scale:.4}]);setStatus(r.explanation);});
  return <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161922] p-4 space-y-4" aria-label="Interactive video">
    <div><h2 className="text-lg font-semibold">Interactive video</h2><p className="text-sm text-slate-500">Direct the next scene without restarting the current shot.</p></div>
    <div className="space-y-2"><label className="block text-sm font-medium" htmlFor="live-direction">What happens next?</label><textarea id="live-direction" className={field} rows={3} maxLength={1000} value={direction} onChange={e=>setDirection(e.target.value)} placeholder="Lin Shen finds a key. Su Wan opens the door."/>
    <button className={btn} disabled={disabled||busy||!direction.trim()} onClick={()=>void run(async()=>{
      const text=direction.trim();
      // A bridge failure is explicit: no pretend analysis and no silent rewrite of user input.
      const a=await analyzeDirection(text,context.slice(0,3000));setAnalysis(a);onBranch(text);setStatus('Future shots regenerate from your direction.');
    })}>Branch story</button> <span className="text-xs text-slate-500" data-testid="branch-revision">Branches: {revision}</span>
    {analysis&&<div className="rounded-lg bg-slate-100 dark:bg-slate-900 p-2 text-xs" data-testid="prism-analysis"><b>Prism linguistic + pattern analysis</b><p>{analysis.language} · structural hash {analysis.hash}</p>{analysis.patterns.map((p,i)=><p key={i}>{p.title} — {p.status}</p>)}{analysis.predictions.length>0&&<p>Suggestions: {analysis.predictions.join(', ')}</p>}</div>}</div>
    <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2"><h3 className="font-semibold">Procedural scenery</h3><label className="block text-sm" htmlFor="prop-prompt">Generate an asset using Prism</label><input id="prop-prompt" className={field} value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={1500}/>
      <details><summary className="text-sm cursor-pointer">Import an existing Prism recipe JSON</summary><textarea aria-label="Recipe JSON" className={field} value={recipe} onChange={e=>setRecipe(e.target.value)} maxLength={12000} rows={4}/></details>
      <button className={btn} onClick={()=>void add()} disabled={assetDisabled||busy||(!prompt.trim()&&!recipe.trim())||props.length>=6}>Insert into scene</button>
      {props.map(p=><div className="border rounded-lg p-2 space-y-2" key={p.id} data-testid="scene-prop"><div className="flex justify-between gap-2"><b className="text-sm">{p.kind}</b><button className="text-sm underline" disabled={assetDisabled||busy} onClick={()=>onProps(props.filter(q=>q.id!==p.id))}>Remove</button></div><p className="text-xs">{p.explanation}</p>
        {(['x','y','scale'] as const).map(k=><label key={k} className="flex items-center gap-2 text-xs"><span className="w-12">{k==='scale'?'Size':k.toUpperCase()}</span><input aria-label={p.kind+' '+k} type="range" min={k==='scale'?0.1:0} max={k==='scale'?1:1} step=".02" className="flex-1" value={p[k]} disabled={assetDisabled||busy} onChange={e=>onProps(props.map(q=>q.id===p.id?{...q,[k]:Number(e.target.value)}:q))}/></label>)}
        <button className="text-sm underline" onClick={()=>{setRecipe(p.recipe);setStatus('Recipe copied into the import field.');}}>Reuse recipe</button></div>)}
    </div>
    {status&&<p role="status" className="text-sm text-slate-600 dark:text-slate-300">{status}</p>}
  </section>
}
