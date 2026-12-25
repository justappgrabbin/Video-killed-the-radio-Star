# Eco-Simulator (Brett Layman, 2019)

Source: https://github.com/BLayman/Artificial-Life-Simulator, commit fa8af51c57f9007809b9c09fb4423e3b43d603ef.
License: dual, GPL 3.0 or Apache 2.0 with an extra condition (LICENSE.txt). The Apache option asks that anyone who gets the
app can either get this source, or sees this line for at least 2 seconds (or until they press something):
"This project derives from one or more projects with source code found at: https://github.com/BLayman/Artificial-Life-Simulator"

`eco.js` ports ResourceStore, Land, CreatureResource, Action, ConsumeFromLand, Convert, Deposit, Attack, MoveAction,
ReproAction, Network, NonInputNode, Creature and Copier.normRand. Left in Unity: menus, camera, textures, threads,
k-means colouring, file output, and the classes that only throw NotImplementedException in the source (Comm*, Memory*).

Changes from the source:
1. Convert.perform overwrote its own `amtToProduce` when a store was full, so a creature that filled up once made less for
   the rest of its life. Here the amount is worked out fresh each time.
2. Random numbers come from the swarm's own seeded source, so a run can be repeated.
3. Nodes are arrays of weights instead of node objects; the arithmetic is the same.

`../../coupling.js` is ours: it says what the resources ARE in the swarm (gates and channels).
