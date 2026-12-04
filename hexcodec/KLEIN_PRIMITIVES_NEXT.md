# Next session: Klein primitives distributed across the mesh

Goal (user): extract the primitives from the Klein tools so the swarm spreads them over
the mesh; the function side stays light; primitives compose cumulatively into bigger functions.

Primitives already present in vendored code (verify each by running before use):
1. strong equivalence *AB (bitwise XNOR) — strong-equivalence-ato / boolean-ato
2. analogy completion A:B::C:? (built on 1)
3. transitive closure (Warshall) — DISEMINER mergedMatrix / allLinksTrue
4. coin / test / generalize / recycle — AUTOLING (reading.js, AutolingEngine)
5. categorial combination — BooleanCategorialGrammar
6. state transition — FiniteStateMachine / FSMTransition
7. weighted historical sampling — HistoricalMonteCarloAutomaton
8. dependency link — DependencyParser / DependencyRelation
9. NAND unit + keep-what-passes — lifecycle.js (already composes upward: learned ops reused as units)

Plan: each swarm unit holds ONE primitive; a bigger function = a bonded chain of units
(lifecycle.js already proves the pattern with NAND -> learned ops). Resolve each primitive
with resolve.mjs (measured mechanics), not by name. Confirm list against Klein's papers in
the research library before treating it as complete.

## Three levels (user, Dec 4) — fill tools for every function at each level
From the user's earlier chain (memory: automata-kinds-mapping):
- Level 1 TOOLS: the automata units = 8 trigrams x greater/lesser = 16. Each holds one Klein primitive.
- Level 2 GATES: two tools bonded = a gate (node). Gate meaning is EARNED from what its two tools do, not labelled first.
- Level 3 CHANNELS: two gates bonded = a channel (edge function); edge strength grows with repeated co-activation.
Task: for each function (recognize, clarify, paint, fill, style, paraphrase, motion, roles, timing...)
fill all three levels with tools, resolved by measured mechanics (resolve.mjs). Nothing hardcoded;
pairings emerge. Confirm with user that these are the three levels before building.

## Correction: each Klein tool is a TRIPLE (made of three tools) — user, Dec 4
Not yet looked up. Read Klein's papers to find each tool's three parts. Source directory:
Drive file 1rmPY96xxviwrQyoX8AjqOSxQw3JfhgAI (Resonance_Research_Google_Drive_Links.pdf).
Klein papers listed: Analogical Foundations of Creativity; Computational Grammar Coder; Syntactic
Dependence & Coherent Discourse; Automatic Paraphrasing & Essay Generation; Control of Style;
DISEMINER; Historical Change in Language (+ Russian); AUTOLING 1968 TR; Meta-symbolic Propp/Levi-Strauss
(TR272?); Automatic Novel Writing 1973. Their file links are the first links at the end of that PDF,
in listed order (some entries have no file) — match by opening each.
Levels then: 3 parts -> Klein tool (triple) -> function.

## Incoming (Dec 4, not yet studied): hexaswarm morph JSONs (articulated figure t477/t515, branching organism t509), Swarm Factory implementation plans (2 versions; v1 is zero-LLM native), glb.js (GLB surface sampler). In hexcodec/incoming/.

## Feeding (user, Dec 4): use the user's OWN reader, don't write a new one
synthia v42 reading.js `readFile(S, file)` = the feeder: every unit reads its share of a file with its own
AUTOLING (frame words vs slots -> patterns), reports understood % and GAPS; `gossipGrammar(S)` shares by contact.
Also needs.js has an "ingest" operation (morph-mir). Wire: dropped file -> readFile across swarm -> gossip.
QUALITY CONTROL (user): keep two things apart —
  DO   = what the swarm runs (code/recipes it executes) — enters only by passing its tests (keep-what-passes, health)
  GROW = what it learns from (books, repos, pictures) — patterns only, never executed directly
A grown pattern moves to DO only after it is built into a unit and passes. Every item tagged do|grow with provenance.

## Primitive level (user, Dec 4): computational CAPABILITY primitives, not machine instructions
Candidate inventory (user's, not final/minimal): Lexer, Tokenizer, Parser, AST, Regex, ATO, Async, Iterator,
Generator, Reducer, Mapper, Unifier, Combinator, Resolver, Automaton, Encoder, Decoder, Comparator, Evaluator, Dispatcher.
Already present in user's code (verify each by running): Tokenizer/Lexer = reading.js tokens/frameOf;
AST/Parser = ast_reader.mjs (acorn); ATO = strong-equivalence/boolean-ato; Automaton = TemporalGate, FSM;
Comparator = hexternary cmp; Encoder/Decoder = hexcodec pack/unpack, block transform/inverse;
Resolver/Reducer-ish = DISEMINER closure; Combinator = categorial grammar; Evaluator = lifecycle runHost.
Missing as standalone units: Regex, Async, Iterator, Generator, Mapper, Unifier, Dispatcher.
Plan: each primitive = one swarm unit kind; place by measured mechanics (resolve.mjs) into the
4 dimensions x 4 media grid (sound/visual/language/code); x4 ways -> addresses toward 64.

## Behavior discovery (user saw it): EmergenceDetector — already vendored
vendor_klein/gas/authorities/execution-spine/src/pure-synthia/emergence/detector.js (also GapDetector, GenerativeEmergence.discover).
New behavior counts only if NOVEL (not stored) + GENERATED (full provenance from registered primitives/operators)
+ EVALUATED (passes criteria). Also testCrossScaleEmergence, testChannelEmergence (persistent by repeated use).
Use it as the DO-gate: a grown pattern becomes a DO unit only if the detector passes it. Wire, don't rewrite.

## Genotype / phenotype (user, Dec 4)
User's meaning: genotype = UNSEEN (what something is underneath), phenotype = SEEN (how it shows).
Applies to people too (person's unseen makeup vs expressed behavior), not only swarm configs.
Do not lock GA/PSO onto these words yet; user is still finding the right function. Ask before wiring.

## Resume order for next chat
1 merge into synthia v42 (run its 49 tests before/after)  2 wire reading.js readFile + do/grow tags
3 EmergenceDetector as do-gate  4 primitives inventory as unit kinds, placed by resolve.mjs
5 64 = 16 functions x 4 ways  6 Klein tool triples from the papers  7 lean core / archive split
