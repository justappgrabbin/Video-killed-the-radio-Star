// Original procedural material recipes; no external textures, no identity mutation.
export interface SkinRecipe {name:string;mesh?:'makehuman';top:number[];legs:number[];trim:number[];full:number;curvy:number}
export const SKINS:SkinRecipe[]=[
 {name:'Copper weaver',top:[156,72,41],legs:[43,34,58],trim:[232,167,96],full:.2,curvy:.5},
 {name:'Ocean traveler',top:[31,124,146],legs:[20,43,65],trim:[122,219,209],full:-.4,curvy:0},
 {name:'Jade gardener · CC0 mesh',mesh:'makehuman',top:[61,137,82],legs:[35,62,42],trim:[215,201,97],full:.6,curvy:1},
];
export function applySkin(tones:number[][],recipe:SkinRecipe|undefined){if(!recipe)return tones;const out=tones.map(x=>[...x]);out[1]=[...recipe.top];out[2]=[...recipe.legs];out[4]=[...recipe.trim];out[5]=recipe.legs.map(x=>x*.55);return out;}
