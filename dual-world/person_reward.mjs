// person_reward.mjs — the swarm is measured against the PERSON (from r65 person_reward.js, Dec 14 2026).
// Not a grade of the person: how close the swarm has come to serving that person's design.
// closeness = matchDepth (the swarm's own match law) of a unit's address against the person's chart in the unit's
// own dimension (charts.js: four charts; Space reads through Evolution's Personality side).
// In this swarm every change to a unit's address already goes through _readdress and the append-only ledger
// (addressed_swarm.mjs). Each of those changes is now scored: reward = closeness after − closeness before, kept
// append-only beside the ledger, each pointing at its ledger entry (ledger entries are frozen). These changes are the swarm's own life (color, changing lines, xugua): they are
// scored, never undone — as in r65, where changing lines were scored and only tool moves were taken back.
import { matchDepth } from "./vendor_v64/address.js";

export function attachPersonReward(S) {
  let P = null; const scores = [];        // ledger entries are frozen, so scores sit beside them, pointing at them
  const setPerson = charts => {
    if (!charts) { P = null; return; }
    const by = {}; for (const [d, c] of Object.entries(charts.charts)) by[d] = c.addresses;
    by.Space = charts.charts.Evolution.addresses.slice(0, 13); P = by;
  };
  const closenessOf = a => !P ? 0 : Math.max(0, ...(P[a.dimension] ?? []).map(p => matchDepth(a, p)));
  const field = () => S.units.reduce((s, u) => s + closenessOf(u.address), 0);
  const re0 = S._readdress.bind(S);
  S._readdress = (u, lon, why, extra = {}) => {
    const before = closenessOf(u.address);
    re0(u, lon, why, extra);
    const at = S.ledger.history.length - 1, e = S.ledger.history[at];
    if (P && e && e.unit === u.id) scores.push(Object.freeze({ ledger: at, unit: u.id, why, reward: closenessOf(u.address) - before }));
  };
  S.person = { setPerson, closenessOf, field, get set() { return !!P; },
    rewards: () => scores };
  return S.person;
}
