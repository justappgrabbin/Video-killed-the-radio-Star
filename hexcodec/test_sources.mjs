import { sourceOf } from "./centers.mjs";
// purposes written plainly from what each existing piece does
const TOOLS = {
  "gossip_recognize": "immediate recognition of the whole through gossip between particles",
  "hexklein_correct": "correction of mistakes, keeps continuity, never worse",
  "clarify": "interpretation and pattern recognition that clarifies meaning, understanding",
  "swarm_art": "generation of pictures, sustained activity of particles, organization by size",
  "style_switch": "control of style, commitment to a choice",
  "forms_from_book / paraphrase": "articulation and transmission of what was learned",
  "fill (lifecycle)": "manifestation of missing pieces, external realization, leaves a clone",
  "analyze_program": "inquiry into unresolved conditions in a program",
  "teach_build": "reception of words and pictures, creative potential",
  "hexmotion": "transformation and variation of movement over time",
  "engine_wire assignRoles": "orientation and relational direction, assigning roles",
  "breathGate / speed": "pressure, constraint and release of timing",
};
for (const [t, p] of Object.entries(TOOLS)) {
  const s = sourceOf(p);
  console.log(t.padEnd(30), s.map(x => `${x.center}(${x.hits.join(",")})`).join(" | ") || "—");
}
