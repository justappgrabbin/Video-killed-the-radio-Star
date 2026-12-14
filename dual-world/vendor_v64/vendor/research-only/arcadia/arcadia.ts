// ============================================================================
// ARCADIA ROUTER — Backend connects to Synthia server + persists to MySQL
//
// The backend proxies all Synthia calls so the frontend never hits CORS.
// All agent state lives in MySQL via Drizzle, not localStorage.
// ============================================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { agents } from "../../db/schema";
import { eq, desc, and, gte } from "drizzle-orm";

const SYNTIA_URL = "https://synthia-server.onrender.com";

// ── Internal Synthia proxy ─────────────────────────────────────────────────

async function syntia(path: string, opts: { method?: string; body?: unknown } = {}) {
  const res = await fetch(`${SYNTIA_URL}${path}`, {
    method: opts.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) throw new Error(`Synthia ${res.status}: ${await res.text().catch(() => "")}`);
  return res.json();
}

export const arcadiaRouter = createRouter({
  // ── Health check ──────────────────────────────────────────────────────────
  syntiaHealth: publicQuery.query(async () => {
    try {
      const h = await syntia("/health");
      return { ok: true, ...h };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }),

  // ── Create agent with real HD profile from Synthia ────────────────────────
  createAgent: publicQuery
    .input(
      z.object({
        name: z.string().min(1).max(255),
        birthDate: z.string(), // YYYY-MM-DD
        birthTime: z.string(), // HH:MM
        relationship: z.enum(["companion", "mirror", "both"]).default("both"),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();

      // 1. Call Synthia server from backend (no CORS)
      let profile: Record<string, unknown> | null = null;
      try {
        profile = await syntia("/consciousness/profile", {
          method: "POST",
          body: { birth_date: input.birthDate, birth_time: input.birthTime },
        });
      } catch {
        // Synthia offline — create with defaults
      }

      const activeGates = (profile?.active_gates as number[]) || [];
      const definedChannels = (profile?.defined_channels as Array<[number, number]>) || [];
      const primaryGate = activeGates[0] || 1;
      const circuitFamily = deriveCircuitFamily(primaryGate);
      const designType = deriveDesignType(definedChannels);
      const authority = deriveAuthority(definedChannels, activeGates);
      const strategy = deriveStrategy(designType);
      const definedCenters = deriveDefinedCenters(definedChannels);

      // 2. Insert into MySQL
      const result = await db.insert(agents).values({
        name: input.name,
        circuitFamily,
        primaryGate,
        active: "active",
        // Life state
        energy: 80,
        maxEnergy: 100,
        age: 0,
        generation: 0,
        childrenCount: 0,
        mutationRate: 0.1,
        substratePosition: Math.floor(Math.random() * 81),
        perceptionRadius: 3 + Math.floor(Math.random() * 5),
        totalExperience: 0,
        environmentalCoherence: 0.5,
        alive: "yes",
        // HD data stored as JSON
        designGates: JSON.stringify(activeGates),
        personalityGates: JSON.stringify([]),
        experienceLog: JSON.stringify([]),
        goals: JSON.stringify([]),
        emotionalHistory: JSON.stringify([]),
        // Synthia profile stored as JSON blob
        // (we'll use a separate field — but for now store key values)
      });

      const insertId = Number(result[0].insertId);

      // 3. Return full agent with profile
      return {
        id: insertId,
        name: input.name,
        profile,
        designType,
        strategy,
        authority,
        circuitFamily,
        primaryGate,
        activeGates,
        definedChannels,
        definedCenters,
        relationship: input.relationship,
        energy: 80,
        maxEnergy: 100,
        age: 0,
        generation: 0,
        position: Math.floor(Math.random() * 81),
        coherence: 0.5,
      };
    }),

  // ── List all agents ───────────────────────────────────────────────────────
  listAgents: publicQuery.query(async () => {
    const db = getDb();
    const rows = await db.select().from(agents).orderBy(desc(agents.updatedAt));
    return rows.map((a) => ({
      ...a,
      designGates: safeJson<number[]>(a.designGates, []),
      personalityGates: safeJson<number[]>(a.personalityGates, []),
      goals: safeJson<string[]>(a.goals, []),
      experienceLog: safeJson(a.experienceLog, []),
      emotionalHistory: safeJson(a.emotionalHistory, []),
    }));
  }),

  // ── Get single agent ─────────────────────────────────────────────────────
  getAgent: publicQuery
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = getDb();
      const rows = await db.select().from(agents).where(eq(agents.id, input.id)).limit(1);
      const a = rows[0];
      if (!a) return null;
      return {
        ...a,
        designGates: safeJson<number[]>(a.designGates, []),
        personalityGates: safeJson<number[]>(a.personalityGates, []),
        goals: safeJson<string[]>(a.goals, []),
        experienceLog: safeJson(a.experienceLog, []),
        emotionalHistory: safeJson(a.emotionalHistory, []),
      };
    }),

  // ── Sync agent state (called by frontend every step) ──────────────────────
  syncAgent: publicQuery
    .input(
      z.object({
        id: z.number(),
        energy: z.number().optional(),
        maxEnergy: z.number().optional(),
        age: z.number().optional(),
        totalExperience: z.number().optional(),
        environmentalCoherence: z.number().optional(),
        alive: z.enum(["yes", "no"]).optional(),
        causeOfDeath: z.string().optional(),
        lastAction: z.string().optional(),
        substratePosition: z.number().optional(),
        experienceLog: z.string().optional(), // JSON string
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const { id, ...updates } = input;
      await db.update(agents).set(updates).where(eq(agents.id, id));
      return { success: true };
    }),

  // ── Process event ────────────────────────────────────────────────────────
  processEvent: publicQuery
    .input(
      z.object({
        id: z.number(),
        event: z.string().min(1),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const rows = await db.select().from(agents).where(eq(agents.id, input.id)).limit(1);
      const agent = rows[0];
      if (!agent) throw new Error("Agent not found");

      const emotionMap: Record<string, string> = {
        helped: "joy",
        hurt: "anger",
        threatened: "fear",
        discovered: "surprise",
        betrayed: "sadness",
        unpleasant: "disgust",
        promised: "trust",
        expected: "anticipation",
      };

      let newEmotion = agent.emotion;
      for (const [key, emotion] of Object.entries(emotionMap)) {
        if (input.event.toLowerCase().includes(key)) {
          newEmotion = emotion;
          break;
        }
      }

      const decisionsMade = agent.decisionsMade + 1;
      const emotionalHistory = [
        ...(safeJson<Array<{ emotion: string; intensity: number; timestamp: number }>>(agent.emotionalHistory, [])),
        { emotion: newEmotion, intensity: 0.5 + Math.random() * 0.5, timestamp: Date.now() },
      ].slice(-20);

      let cognitiveLevel = agent.cognitiveLevel;
      if (decisionsMade > 50) cognitiveLevel = "abstract";
      else if (decisionsMade > 25) cognitiveLevel = "strategic";
      else if (decisionsMade > 10) cognitiveLevel = "tactical";

      let awarenessLevel = agent.awarenessLevel;
      if (emotionalHistory.length > 15) awarenessLevel = "transcendent";
      else if (emotionalHistory.length > 10) awarenessLevel = "self_aware";
      else if (emotionalHistory.length > 5) awarenessLevel = "conscious";
      else if (emotionalHistory.length > 0) awarenessLevel = "aware";

      const recentEmotions = emotionalHistory.slice(-5);
      const variety = new Set(recentEmotions.map((e) => e.emotion)).size;
      const coherence = Math.max(0, 1 - (variety - 1) * 0.2);

      await db.update(agents).set({
        emotion: newEmotion as typeof agent.emotion,
        decisionsMade,
        emotionalHistory: JSON.stringify(emotionalHistory),
        memorySize: emotionalHistory.length,
        cognitiveLevel: cognitiveLevel as typeof agent.cognitiveLevel,
        awarenessLevel: awarenessLevel as typeof agent.awarenessLevel,
        coherence,
      }).where(eq(agents.id, input.id));

      return { success: true, emotion: newEmotion, coherence, cognitiveLevel, awarenessLevel };
    }),

  // ── Delete agent ──────────────────────────────────────────────────────────
  deleteAgent: publicQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.delete(agents).where(eq(agents.id, input.id));
      return { success: true };
    }),

  // ── Stats ───────────────────────────────────────────────────────────────
  stats: publicQuery.query(async () => {
    const db = getDb();
    const all = await db.select().from(agents);
    return {
      total: all.length,
      active: all.filter((a) => a.active === "active").length,
      alive: all.filter((a) => a.alive === "yes").length,
      avgCoherence: all.length > 0 ? all.reduce((s, a) => s + a.coherence, 0) / all.length : 0,
      totalDecisions: all.reduce((s, a) => s + a.decisionsMade, 0),
      byAwareness: {
        dormant: all.filter((a) => a.awarenessLevel === "dormant").length,
        aware: all.filter((a) => a.awarenessLevel === "aware").length,
        conscious: all.filter((a) => a.awarenessLevel === "conscious").length,
        self_aware: all.filter((a) => a.awarenessLevel === "self_aware").length,
        transcendent: all.filter((a) => a.awarenessLevel === "transcendent").length,
      },
      byCircuit: all.reduce((acc, a) => {
        const fam = a.circuitFamily || "none";
        acc[fam] = (acc[fam] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      avgEnergy: all.length > 0 ? all.reduce((s, a) => s + a.energy, 0) / all.length : 0,
      avgAge: all.length > 0 ? all.reduce((s, a) => s + a.age, 0) / all.length : 0,
    };
  }),
});

// ── Helpers ────────────────────────────────────────────────────────────────

function safeJson<T>(val: unknown, fallback: T): T {
  if (!val) return fallback;
  if (typeof val === "string") {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  if (Array.isArray(val)) return val as unknown as T;
  return (val as T) ?? fallback;
}

function deriveCircuitFamily(gate: number): string {
  const families: Record<string, number[]> = {
    individuality: [1, 8, 14, 27, 50, 57],
    collective: [4, 17, 24, 44, 64],
    tribal: [5, 9, 15, 26, 37, 40, 51, 54, 59],
    knowing: [61, 63],
    sensing: [10, 20, 34],
    defense: [2, 3, 7, 18, 48, 60],
  };
  for (const [fam, gates] of Object.entries(families)) {
    if (gates.includes(gate)) return fam;
  }
  return "individuality";
}

function deriveDesignType(channels: Array<[number, number]>): string {
  const centers = deriveDefinedCenters(channels);
  const hasSacral = centers.includes("Sacral");
  const hasThroat = centers.includes("Throat");
  if (!hasSacral) {
    if (hasThroat && centers.includes("Ego/Heart")) return "Manifestor";
    return "Projector";
  }
  if (hasSacral && centers.includes("Spleen") && !hasThroat) return "Reflector";
  return "Generator";
}

function deriveStrategy(type: string): string {
  const map: Record<string, string> = {
    Generator: "Wait to Respond",
    Projector: "Wait for Invitation",
    Manifestor: "Inform",
    Reflector: "Wait a Lunar Cycle",
  };
  return map[type] || "Wait to Respond";
}

function deriveAuthority(centers: string[], gates: number[]): string {
  if (centers.includes("Solar Plexus")) return "Emotional";
  if (centers.includes("Sacral")) return "Sacral";
  if (centers.includes("Spleen")) return "Splenic";
  if (centers.includes("Ego/Heart")) return "Ego";
  if (centers.includes("G Center")) return "Self";
  if (centers.includes("Ajna")) return "Mental";
  return "No Inner Authority";
}

function deriveDefinedCenters(channels: Array<[number, number]>): string[] {
  const centerGates: Record<string, number[]> = {
    Head: [64, 61, 63],
    Ajna: [47, 24, 4, 11],
    Throat: [56, 62, 23, 43, 20, 57, 16, 31, 8, 33, 12, 45],
    "G Center": [1, 13, 25, 46, 10, 15, 2, 49],
    "Ego/Heart": [51, 21, 26, 40],
    "Solar Plexus": [55, 39, 36, 22, 37, 6, 59, 49],
    Sacral: [9, 5, 34, 42, 3, 53, 29, 60],
    Spleen: [48, 18, 46, 57, 28, 44, 50, 32],
    Root: [19, 41, 60, 38, 54, 61],
  };
  const allGates = new Set<number>();
  for (const [a, b] of channels) {
    allGates.add(a);
    allGates.add(b);
  }
  const defined = new Set<string>();
  for (const [center, gates] of Object.entries(centerGates)) {
    if (gates.some((g) => allGates.has(g))) defined.add(center);
  }
  return Array.from(defined);
}
