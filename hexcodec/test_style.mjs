import { StyleSwitch } from "./style_switch.mjs";
const S = new StyleSwitch();
const show = (req, ctx) => { const c = S.choose(req, ctx); console.log(`"${req}" -> ${c.lead} leading, read to ${c.depth} (${c.chosenBy})`); };
show("make me a dragon that looks real");
show("draw a cute little dragon like a cartoon");
show("a dreamy painted landscape");
show("show me a dragon", { knownLevels: 1, agreedLead: "Movement" });
show("show me a dragon", { knownLevels: 4, agreedLead: "Movement" });
show("make it look legit like it's actually there");                 // words it has never been taught
S.accept("make it look legit like it's actually there", { depth: "base" });
show("can you make this one legit too");                             // learned from the last one
