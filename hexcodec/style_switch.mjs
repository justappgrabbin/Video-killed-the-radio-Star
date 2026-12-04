// style_switch.mjs — the grammar coder as Movement's STYLE SWITCH (user, Dec 3). Nobody says "photoreal tier, base
// depth"; people say "make it look real", "like a cartoon", "kind of dreamy". So:
//   1. a request in plain words is read for style words. A small set of seed words starts it; every time the person
//      accepts a result, the words they used are linked to that style through DISEMINER, so it learns their way of
//      saying it (and the next person's) — the vocabulary grows from use, it is not a fixed menu
//   2. if no style is asked for, the swarm chooses: it renders AS DEEP AS IT KNOWS (how many memory levels it has
//      for the thing) and leads with the dimension the swarm agreed on (gossip)
//   3. Monte Carlo sits with Design (settles WHAT the structure becomes); this switch sits with Movement (HOW it shows)
import { DISEMINERFixed } from "./vendor_klein/diseminer-engine.fixed.js";

export const DEPTHS = ["line", "color", "tone", "base"];   // simple -> lifelike
const SEED = {                                              // starting words only; everything else is learned from use
  line: ["sketch", "doodle", "cartoon", "simple", "cute", "kid", "comic"],
  color: ["clean", "flat", "diagram", "neat", "icon", "graphic", "structured"],
  tone: ["painting", "painted", "dreamy", "soft", "artsy", "abstract", "moody"],
  base: ["real", "realistic", "photo", "lifelike", "actual", "detailed", "true"],
};
const LEAD = { Being: ["3d", "solid", "sculpted", "figure", "body"], Space: ["scene", "landscape", "place", "world", "view"],
               Movement: ["moving", "action", "running", "flying", "fast"], Evolution: ["memory", "old", "aged", "history", "remember"] };
const words = t => (String(t).toLowerCase().match(/[a-z0-9]+/g) ?? []);

export class StyleSwitch {
  constructor() {
    this.dis = new DISEMINERFixed();
    const links = [];
    for (const [d, ws] of Object.entries(SEED)) for (const w of ws) links.push({ from: w, to: "depth:" + d, isTransitive: false, frequency: 1 });
    for (const [d, ws] of Object.entries(LEAD)) for (const w of ws) links.push({ from: w, to: "lead:" + d, isTransitive: false, frequency: 1 });
    this.dis.processText("", { dependencyLinks: links });
  }
  /** read a plain request; returns what it understood (or null parts where nothing was said) */
  read(request) {
    const ws = words(request), hit = (prefix) => { const v = new Map();
      for (const w of ws) for (const [t, x] of this.dis.mergedMatrix.get(w) ?? []) if (x > 0 && t.startsWith(prefix)) v.set(t.slice(prefix.length), (v.get(t.slice(prefix.length)) ?? 0) + x);
      return v.size ? [...v].sort((a, b) => b[1] - a[1])[0][0] : null; };
    return { depth: hit("depth:"), lead: hit("lead:") };
  }
  /** the person accepted a result made in this style: link the words they used to it (learning their vocabulary) */
  accept(request, style) {
    const links = words(request).filter(w => w.length > 2).flatMap(w => [
      style.depth && { from: w, to: "depth:" + style.depth, isTransitive: false, frequency: 1 },
      style.lead && { from: w, to: "lead:" + style.lead, isTransitive: false, frequency: 1 }].filter(Boolean));
    this.dis.processText(request, { dependencyLinks: links });
  }
  /** final choice: asked-for style wins; otherwise the swarm chooses by how deep it knows the thing */
  choose(request, { knownLevels = 1, agreedLead = "Space" } = {}) {
    const asked = this.read(request);
    const depth = asked.depth ?? DEPTHS[Math.max(0, Math.min(DEPTHS.length - 1, knownLevels - 1))];
    const lead = asked.lead ?? agreedLead;
    return { depth, lead, chosenBy: asked.depth || asked.lead ? "request" : "swarm (as deep as it knows)" };
  }
}
