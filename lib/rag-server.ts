import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { fetchAuthAction, fetchAuthMutation, fetchAuthQuery, isAuthenticated } from "./auth-server";
import { cosineSimilarity, embedText, type LocalMLAnalysis } from "./local-ml";
import { THERAPY_KNOWLEDGE_BASE, type TherapyKnowledgeEntry } from "./therapy-knowledge";

export type RetrievedKnowledgeItem = {
  slug: string;
  category: string;
  title: string;
  content: string;
  score: number;
};

export type RetrievedMemoryItem = {
  counsellorSlug: string;
  source: "chat" | "voice";
  summary: string;
  emotion?: string;
  createdAt: number;
  score: number;
};

export type RAGResult = {
  knowledge: RetrievedKnowledgeItem[];
  memories: RetrievedMemoryItem[];
  source: "convex-vector" | "local-vector-fallback" | "none";
};

type RagGlobalCache = {
  seededPromise?: Promise<boolean>;
  localKnowledgeEmbeddingsPromise?: Promise<Array<TherapyKnowledgeEntry & { embedding: number[] }>>;
};

const globalCache = globalThis as unknown as { __mindhavenRag?: RagGlobalCache };
if (!globalCache.__mindhavenRag) {
  globalCache.__mindhavenRag = {};
}
const ragCache = globalCache.__mindhavenRag;

function getPublicConvexClient(): ConvexHttpClient | null {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) return null;
  return new ConvexHttpClient(url);
}

async function getLocalKnowledgeEmbeddings() {
  if (!ragCache.localKnowledgeEmbeddingsPromise) {
    ragCache.localKnowledgeEmbeddingsPromise = Promise.all(
      THERAPY_KNOWLEDGE_BASE.map(async (entry) => ({
        ...entry,
        embedding: await embedText(`${entry.title}. ${entry.content}`),
      })),
    ).catch((err) => {
      ragCache.localKnowledgeEmbeddingsPromise = undefined;
      throw err;
    });
  }
  return ragCache.localKnowledgeEmbeddingsPromise;
}

/**
 * Ensures the curated CBT/grounding knowledge base is embedded and seeded into
 * Convex `knowledgeChunks` once per server process.
 */
export async function ensureKnowledgeSeeded(authed: boolean): Promise<boolean> {
  if (!ragCache.seededPromise) {
    ragCache.seededPromise = (async () => {
      try {
        const status = authed
          ? await fetchAuthQuery(api.rag.getKnowledgeStatus, {})
          : await getPublicConvexClient()?.query(api.rag.getKnowledgeStatus, {});

        if (status?.seeded && status.count >= THERAPY_KNOWLEDGE_BASE.length) {
          return true;
        }

        const embedded = await getLocalKnowledgeEmbeddings();
        const chunks = embedded.map((entry) => ({
          slug: entry.slug,
          category: entry.category,
          title: entry.title,
          content: entry.content,
          embedding: entry.embedding,
        }));

        if (authed) {
          await fetchAuthMutation(api.rag.seedKnowledgeChunks, { chunks });
        } else {
          await getPublicConvexClient()?.mutation(api.rag.seedKnowledgeChunks, { chunks });
        }
        return true;
      } catch (err) {
        console.warn("[rag-server] Convex knowledge seed skipped (schema may not be pushed yet):", err);
        return false;
      }
    })();
  }

  const ok = await ragCache.seededPromise;
  if (!ok) {
    // Allow retrying later once Convex deployment has the rag schema
    ragCache.seededPromise = undefined;
  }
  return ok;
}

/**
 * Retrieves top-k therapeutic knowledge chunks and past user memories via
 * Convex vector search, falling back to local in-memory vector similarity if
 * Convex RAG tables aren't deployed yet.
 */
export async function retrieveTherapyRAG(params: {
  queryText: string;
  queryEmbedding: number[];
  knowledgeLimit?: number;
  memoryLimit?: number;
}): Promise<RAGResult> {
  const { queryText, queryEmbedding, knowledgeLimit = 2, memoryLimit = 3 } = params;
  const hasVector = queryEmbedding.some((v) => v !== 0);
  if (!hasVector || !queryText.trim()) {
    return { knowledge: [], memories: [], source: "none" };
  }

  const authed = await isAuthenticated().catch(() => false);
  const seeded = await ensureKnowledgeSeeded(authed);

  if (seeded) {
    try {
      const result = authed
        ? await fetchAuthAction(api.rag.retrieveContext, {
            queryEmbedding,
            knowledgeLimit,
            memoryLimit,
          })
        : await getPublicConvexClient()?.action(api.rag.retrieveContext, {
            queryEmbedding,
            knowledgeLimit,
            memoryLimit,
          });

      if (result) {
        return {
          knowledge: result.knowledge.map((k) => ({
            slug: k.slug,
            category: k.category,
            title: k.title,
            content: k.content,
            score: Number(k.score.toFixed(3)),
          })),
          memories: result.memories.map((m) => ({
            counsellorSlug: m.counsellorSlug,
            source: m.source,
            summary: m.summary,
            emotion: m.emotion,
            createdAt: m.createdAt,
            score: Number(m.score.toFixed(3)),
          })),
          source: "convex-vector",
        };
      }
    } catch (err) {
      console.warn("[rag-server] Convex vectorSearch failed, using local fallback:", err);
    }
  }

  // Local in-memory vector similarity fallback over THERAPY_KNOWLEDGE_BASE
  try {
    const embedded = await getLocalKnowledgeEmbeddings();
    const scored = embedded
      .map((entry) => ({
        slug: entry.slug,
        category: entry.category,
        title: entry.title,
        content: entry.content,
        score: Number(cosineSimilarity(queryEmbedding, entry.embedding).toFixed(3)),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, knowledgeLimit);

    return {
      knowledge: scored,
      memories: [],
      source: "local-vector-fallback",
    };
  } catch {
    return { knowledge: [], memories: [], source: "none" };
  }
}

/**
 * Persists a meaningful user turn into Convex `userMemories` with its embedding
 * for future cross-session RAG recall.
 */
export async function saveUserTurnMemory(params: {
  counsellorSlug: string;
  source: "chat" | "voice";
  userText: string;
  emotion: string;
  embedding: number[];
}) {
  const summary = params.userText.replace(/\s+/g, " ").trim();
  if (summary.length < 25) return;
  if (!params.embedding.some((v) => v !== 0)) return;

  try {
    const authed = await isAuthenticated();
    if (!authed) return;

    await fetchAuthMutation(api.rag.saveMemory, {
      counsellorSlug: params.counsellorSlug || "general",
      source: params.source,
      summary: summary.slice(0, 500),
      emotion: params.emotion,
      embedding: params.embedding,
    });
  } catch (err) {
    console.warn("[rag-server] Failed to save user memory:", err);
  }
}

/**
 * Formats local ML emotion/risk signals + retrieved RAG knowledge & past
 * memories into a compact system-prompt addendum.
 */
export function formatMLAndRAGContext(ml: LocalMLAnalysis, rag: RAGResult): string {
  const sections: string[] = [];

  sections.push(
    `[LOCAL ML EMOTION & SAFETY SIGNAL (${ml.modelInfo.engine})]: ` +
      `detected_emotion=${ml.emotion} (confidence=${ml.emotionScore}), ` +
      `sentiment=${ml.sentimentLabel} (${ml.sentimentScore}), ` +
      `distress=${ml.isDistress}, crisis_risk=${ml.isCrisis}. ` +
      `Adapt your empathy and pacing to this emotional state without mentioning the classifier.`,
  );

  if (ml.isCrisis) {
    sections.push(
      "[CRITICAL SAFETY]: High crisis/self-harm risk detected. Express deep care immediately, " +
        "encourage reaching out to a trusted person nearby, and provide India's Tele-MANAS helpline: 14416 / 1800 891 4416 or Vandrevala Foundation: 9999 666 555.",
    );
  }

  const relevantMemories = rag.memories.filter((m) => m.score >= 0.35);
  if (relevantMemories.length > 0) {
    const memoryLines = relevantMemories
      .map((m) => `- (${m.source}${m.emotion ? `, ${m.emotion}` : ""}) "${m.summary}"`)
      .join("\n");
    sections.push(
      `[RETRIEVED LONG-TERM USER MEMORIES (${rag.source}) — reference naturally only if helpful]:\n${memoryLines}`,
    );
  }

  const relevantKnowledge = rag.knowledge.filter((k) => k.score >= 0.2);
  if (relevantKnowledge.length > 0) {
    const knowledgeLines = relevantKnowledge
      .map((k) => `- ${k.title}: ${k.content}`)
      .join("\n");
    sections.push(
      `[RETRIEVED THERAPEUTIC GUIDANCE (${rag.source}) — weave one appropriate approach naturally into your reply]:\n${knowledgeLines}`,
    );
  }

  return sections.join("\n\n");
}
