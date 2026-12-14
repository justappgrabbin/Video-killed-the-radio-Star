# Arcadia — study area (research-only build)
- ruvnet-ARCADIA/ : github.com/ruvnet/ARCADIA as it is now (Rust, MIT/Apache-2.0 — keep LICENSE-MIT / LICENSE-APACHE with anything taken from it).
- arcadia.ts : the user's earlier Arcadia router (agents in MySQL, Synthia server for charts). Known errors: gate->center table,
  authority gets channels instead of centers, type rules, keyword emotions.
Purpose: study how it works, then the swarm builds its own version (vector coordinator: what a cluster is being, how its parts
sit with the whole, how it expresses). Nothing here is loaded by the swarm. Its vector store (VIVIAN) uses Qdrant + OpenAI
embeddings; the swarm's own version would use its addresses and gate functions instead.
