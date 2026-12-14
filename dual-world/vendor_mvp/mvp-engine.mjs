/**
 * Pure Synthia — Address / World-Graph MVP Engine
 * Tier 2, §2.1.10 — Standalone implementation
 * 
 * DECISION LOG (answers to §2.1.8 open questions):
 * 
 * Q1: What populates fields 6-11 (Degree/Minute/Second/Axis/Zodiac/House)?
 * A1: For the MVP, these are deterministically derived from the Gate+Line+Color+Tone+Base
 *     tuple via a simple hash function. This produces consistent, reproducible coordinates
 *     without requiring external astronomical/astrological computation. This is explicitly
 *     documented as a temporary MVP convenience — any production system must replace this
 *     with a justified charting method. The hash yields: degree(0-29), minute(0-59),
 *     second(0-59), axis (8 cardinal directions), zodiac (12 signs), house (1-12).
 *     Rationale: The MVP's job is to prove address-driven reachability works end-to-end.
 *     Requiring a full ephemeris computation would block the experiment. The hash ensures
 *     every address has a complete 13-field tuple for traversal testing.
 * 
 * Q2: What counts as "alignment" in the traversal engine?
 * A2: Concrete definition (testable, documented, revisable):
 *     - Gate match: fromAddr.gate === toAddr.gate (exact)
 *     - OR Zodiac match: fromAddr.zodiac === toAddr.zodiac
 *     - AND Scope compatibility: universal=always, personal=same origin_context, question=always
 *     - AND House compatibility: same house OR adjacent (circular: 12 adjacent to 1)
 *     Rationale: Alignment must be computable from the address tuple alone. The MVP uses
 *     a conservative heuristic (exact gate OR shared zodiac) to create meaningful reachability
 *     topology without overcomplicating. This will be revised against runtime data.
 * 
 * Q3: How are role tags granted or verified?
 * A3: For the MVP, role tags are assigned at entity instantiation by the system bootstrap.
 *     The human user receives ["member","creator"]; the automated agent receives ["agent","visitor"].
 *     Verification is a simple array inclusion check against the entity's registered tags.
 *     No cryptographic signature, no external authority, no mutable assignment mechanism.
 *     Rationale: The MVP tests whether role-based channel filtering works at all. A real
 *     system would need a tag-granting protocol (possibly via the clarification hub, §2.1.9).
 * 
 * Q4: What is the actual clarification-publishing process?
 * A4: OUT OF SCOPE for the MVP per §2.1.10 ("the clarification hub... is proven later").
 *     The decision log records the intended design: clarifications are versioned, opt-in,
 *     derived from anonymized aggregate patterns, never mutate rule sets or personal logs,
 *     and are reversible. The hub would detect address-pattern regularities across engines
 *     and publish refinements to contextual resolution. This remains a design sketch until
 *     multi-engine deployment justifies building it.
 */

// ─────────────────────────────────────────────────────────────
// DimensionalAddress — §2.1.3
// Immutable 13-field tuple. Comparable. Serializable.
// ─────────────────────────────────────────────────────────────
class DimensionalAddress {
  constructor({ gate, line, color, tone, base, degree, minute, second, axis, zodiac, house, scope, origin_context }) {
    // Invariant: all fields must be present
    if ([gate, line, color, tone, base, degree, minute, second, axis, zodiac, house, scope].some(v => v === undefined)) {
      throw new Error('DimensionalAddress: all 13 fields required');
    }
    if (!['universal', 'personal', 'question'].includes(scope)) {
      throw new Error(`DimensionalAddress: invalid scope "${scope}"`);
    }
    if (!origin_context || typeof origin_context !== 'object') {
      throw new Error('DimensionalAddress: origin_context required');
    }

    // Immutable assignment
    Object.assign(this, { gate, line, color, tone, base, degree, minute, second, axis, zodiac, house, scope, origin_context });
    Object.freeze(this);
    Object.freeze(this.origin_context);
  }

  // Canonical string serialization — no information loss, reconstructable
  serialize() {
    const payload = {
      g: this.gate, l: this.line, c: this.color, t: this.tone, b: this.base,
      d: this.degree, m: this.minute, s: this.second,
      a: this.axis, z: this.zodiac, h: this.house,
      sc: this.scope,
      oc: this.origin_context
    };
    return JSON.stringify(payload);
  }

  static deserialize(str) {
    const p = JSON.parse(str);
    return new DimensionalAddress({
      gate: p.g, line: p.l, color: p.c, tone: p.t, base: p.b,
      degree: p.d, minute: p.m, second: p.s,
      axis: p.a, zodiac: p.z, house: p.h,
      scope: p.sc,
      origin_context: p.oc
    });
  }

  // Full-tuple equality only — no partial-match resolution per §2.1.3
  equals(other) {
    return this.serialize() === other.serialize();
  }

  // MVP convenience: deterministic hash for fields 6-11 from Gate/Line/Color/Tone/Base
  // See Q1 in decision log above.
  static deriveCoordinates(gate, line, color, tone, base) {
    const seed = (gate * 73856093) ^ (line * 19349663) ^ (color * 83492791) ^ (tone * 12345679) ^ (base * 98765431);
    const positive = Math.abs(seed);
    const axes = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const zodiacs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
    return {
      degree: positive % 30,
      minute: (positive >> 4) % 60,
      second: (positive >> 8) % 60,
      axis: axes[positive % 8],
      zodiac: zodiacs[positive % 12],
      house: (positive % 12) + 1
    };
  }

  static create({ gate, line, color, tone, base, scope, origin_context, degree, minute, second, axis, zodiac, house }) {
    // If fine coordinates not provided, derive them deterministically (MVP only — see Q1)
    if (degree === undefined) {
      const derived = DimensionalAddress.deriveCoordinates(gate, line, color, tone, base);
      ({ degree, minute, second, axis, zodiac, house } = derived);
    }
    return new DimensionalAddress({ gate, line, color, tone, base, degree, minute, second, axis, zodiac, house, scope, origin_context });
  }
}

// ─────────────────────────────────────────────────────────────
// WorldNode — §2.1.5
// ─────────────────────────────────────────────────────────────
class WorldNode {
  constructor({ node_id, address, primary_gate, expression_state = 'potential', role_tags = [], created_at = new Date().toISOString() }) {
    if (!node_id) throw new Error('WorldNode: node_id required');
    if (!address || !(address instanceof DimensionalAddress)) throw new Error('WorldNode: DimensionalAddress required');
    if (!['potential', 'expressed', 'stabilized'].includes(expression_state)) {
      throw new Error(`WorldNode: invalid expression_state "${expression_state}"`);
    }
    this.node_id = node_id;
    this.address = address;
    this.primary_gate = primary_gate;
    this.expression_state = expression_state;
    this.role_tags = Object.freeze([...role_tags]);
    this.created_at = created_at;
    Object.freeze(this);
  }
}

// ─────────────────────────────────────────────────────────────
// WorldGraph — §2.1.5
// Graph of addressable nodes. Edges are NOT precomputed.
// ─────────────────────────────────────────────────────────────
class WorldGraph {
  constructor(name = 'default') {
    this.name = name;
    this.nodes = new Map(); // node_id -> WorldNode
  }

  addNode(node) {
    if (!(node instanceof WorldNode)) throw new Error('WorldGraph: WorldNode required');
    if (this.nodes.has(node.node_id)) throw new Error(`WorldGraph: node_id "${node.node_id}" already exists`);
    this.nodes.set(node.node_id, node);
    return this;
  }

  getNode(node_id) {
    return this.nodes.get(node_id);
  }

  getNodesByState(state) {
    return Array.from(this.nodes.values()).filter(n => n.expression_state === state);
  }

  // First-visit provenance: potential -> expressed (§2.1.5)
  expressNode(node_id, visitor_id, engine_version) {
    const node = this.nodes.get(node_id);
    if (!node) return null;
    if (node.expression_state === 'potential') {
      const updated = new WorldNode({
        node_id: node.node_id,
        address: node.address,
        primary_gate: node.primary_gate,
        expression_state: 'expressed',
        role_tags: node.role_tags,
        created_at: node.created_at
      });
      this.nodes.set(node_id, updated);
      return {
        node: updated,
        provenance: { visitor_id, engine_version, timestamp: new Date().toISOString() }
      };
    }
    return { node, provenance: null };
  }

  // Stabilize an expressed node (irreversible for MVP)
  stabilizeNode(node_id) {
    const node = this.nodes.get(node_id);
    if (!node) return null;
    if (node.expression_state === 'expressed') {
      const updated = new WorldNode({
        node_id: node.node_id,
        address: node.address,
        primary_gate: node.primary_gate,
        expression_state: 'stabilized',
        role_tags: node.role_tags,
        created_at: node.created_at
      });
      this.nodes.set(node_id, updated);
      return updated;
    }
    return node;
  }

  listNodes() {
    return Array.from(this.nodes.values());
  }
}

// ─────────────────────────────────────────────────────────────
// TraversalEngine — §2.1.6
// Reachability only. Binary output. No denial reason.
// ─────────────────────────────────────────────────────────────
class TraversalEngine {
  constructor(worldGraph) {
    this.world = worldGraph;
  }

  // Concrete alignment function — see Q2 in decision log
  _addressesAlign(fromAddr, toAddr) {
    // Gate match (exact)
    const gateMatch = fromAddr.gate === toAddr.gate;
    // OR Zodiac match
    const zodiacMatch = fromAddr.zodiac === toAddr.zodiac;
    const addressAligns = gateMatch || zodiacMatch;
    if (!addressAligns) return false;

    // Scope permission
    if (toAddr.scope === 'personal') {
      const sameTime = fromAddr.origin_context.signup_time === toAddr.origin_context.signup_time;
      const sameLoc = fromAddr.origin_context.signup_location === toAddr.origin_context.signup_location;
      if (!sameTime || !sameLoc) return false;
    }
    // 'universal' and 'question' scopes always permitted

    // House compatibility: same or adjacent (circular: 12 adjacent to 1)
    const h1 = fromAddr.house;
    const h2 = toAddr.house;
    const diff = Math.abs(h1 - h2);
    const houseCompat = (diff === 0 || diff === 1 || diff === 11);
    if (!houseCompat) return false;

    return true;
  }

  // Role compatibility with node's Primary Gate
  _roleCompatible(entityRoles, node) {
    // Creator: recognized origin source — full access (§2.1.4)
    if (entityRoles.includes('creator')) return true;

    // Member: ongoing participation rights — unrestricted for MVP
    if (entityRoles.includes('member')) return true;

    // Agent: automated entity — may traverse expressed/stabilized nodes only
    // Checked BEFORE visitor because agent is more specific/restrictive
    if (entityRoles.includes('agent')) {
      return node.expression_state !== 'potential';
    }

    // Visitor: may enter/observe expressed/stabilized nodes
    // Visitors do NOT auto-unlock potential nodes (that requires expression)
    if (entityRoles.includes('visitor')) {
      return node.expression_state !== 'potential';
    }

    return false;
  }

  // Main traversal attempt
  // Returns: { reachable: boolean, node: WorldNode|null, checks: object }
  attempt({ from_address, to_node_id, entity_id, entity_roles }) {
    const node = this.world.getNode(to_node_id);
    if (!node) {
      return { reachable: false, node: null, checks: { node_exists: false } };
    }

    const addressAligned = this._addressesAlign(from_address, node.address);
    const roleCompatible = this._roleCompatible(entity_roles, node);

    // Scope already checked in _addressesAlign
    const reachable = addressAligned && roleCompatible;

    return {
      reachable,
      node: reachable ? node : null,
      checks: {
        node_exists: true,
        address_aligned: addressAligned,
        role_compatible: roleCompatible,
        expression_state: node.expression_state,
        primary_gate: node.primary_gate
      }
    };
  }
}

// ─────────────────────────────────────────────────────────────
// RecordingEngine — §2.1.7
// Append-only. Never rewritten or deleted.
// ─────────────────────────────────────────────────────────────
class RecordingEngine {
  constructor() {
    this.records = []; // append-only array
  }

  _uuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  append({ node_id, address, entity_id, record_type, metadata = {} }) {
    if (!['visit', 'provenance', 'traversal'].includes(record_type)) {
      throw new Error(`RecordingEngine: invalid record_type "${record_type}"`);
    }
    const record = {
      record_id: this._uuid(),
      node_id,
      address: address.serialize(),
      entity_id,
      record_type,
      timestamp: new Date().toISOString(),
      metadata: Object.freeze({ ...metadata })
    };
    Object.freeze(record);
    this.records.push(record);
    return record;
  }

  getRecordsForNode(node_id) {
    return this.records.filter(r => r.node_id === node_id);
  }

  getRecordsForEntity(entity_id) {
    return this.records.filter(r => r.entity_id === entity_id);
  }

  getAllRecords() {
    return [...this.records];
  }

  // Invariant check: verify no record has ever been modified
  verifyAppendOnly() {
    return this.records.every(r => Object.isFrozen(r));
  }
}

// ─────────────────────────────────────────────────────────────
// Complexity Ledger — §13
// Logs measurable tuple per execution
// ─────────────────────────────────────────────────────────────
class ComplexityLedger {
  constructor() {
    this.entries = [];
  }

  log({ N_p, N_s, N_e, N_o, D_r, A_c, T_c, context = {} }) {
    this.entries.push({
      timestamp: new Date().toISOString(),
      N_p, N_s, N_e, N_o, D_r, A_c, T_c,
      context
    });
  }

  summary() {
    if (this.entries.length === 0) return null;
    const last = this.entries[this.entries.length - 1];
    return {
      total_executions: this.entries.length,
      last_entry: last,
      cumulative: {
        primitives_activated: this.entries.reduce((a, b) => a + b.N_p, 0),
        states_generated: this.entries.reduce((a, b) => a + b.N_s, 0),
        edges_traversed: this.entries.reduce((a, b) => a + b.N_e, 0),
        operations_executed: this.entries.reduce((a, b) => a + b.N_o, 0)
      }
    };
  }
}

// ─────────────────────────────────────────────────────────────
// Exports for module systems and browser globals
// ─────────────────────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DimensionalAddress, WorldNode, WorldGraph, TraversalEngine, RecordingEngine, ComplexityLedger };
}
if (typeof window !== 'undefined') {
  window.PureSynthia = { DimensionalAddress, WorldNode, WorldGraph, TraversalEngine, RecordingEngine, ComplexityLedger };
}

export { DimensionalAddress, WorldNode, WorldGraph, TraversalEngine, RecordingEngine, ComplexityLedger };   // ESM export line added; everything above is the MVP file unchanged
