export interface Analysis { language: string; confidence: number; predictions: string[]; grammar: string[]; patterns: {title: string; category: string; status: string; confidence: number}[]; hash: string }
export interface RecipeResult { recipe: string; svg: string; explanation: string; kind: string }
export interface Prop extends RecipeResult { id: string; x: number; y: number; scale: number }
export interface SceneProp { image: HTMLImageElement; x: number; y: number; scale: number }
async function call<T>(path: string, body: object): Promise<T> {
  const native = (window as Window & {IndiversePrism?:{execute:(operation:string,body:string)=>string}}).IndiversePrism;
  if(native){const data=JSON.parse(native.execute(path,JSON.stringify(body)));if(data.error)throw new Error(data.error);return data as T;}
  const r = await fetch('/api/prism/' + path, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.error || 'Prism bridge unavailable');
  return data as T;
}
export const analyzeDirection = (prompt: string, context: string) => call<Analysis>('analyze', {prompt, context});
export const createRecipe = (prompt: string, recipe?: string) => call<RecipeResult>('visual', {prompt, recipe});
export async function imageFor(p: Prop): Promise<SceneProp> {
  const url = URL.createObjectURL(new Blob([p.svg], {type:'image/svg+xml'}));
  try {
    const image = new Image(); image.src = url; await image.decode();
    return {image, x:p.x, y:p.y, scale:p.scale};
  } finally { URL.revokeObjectURL(url); }
}
export function drawProps(g: CanvasRenderingContext2D, width: number, height: number, props: SceneProp[]) {
  for (const p of props) {
    const w = width * p.scale, h = w * p.image.naturalHeight / p.image.naturalWidth;
    g.drawImage(p.image, p.x * width - w/2, p.y * height - h/2, w, h);
  }
}
