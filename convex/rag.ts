import { v } from "convex/values";
import { action, internalQuery, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";

const EMBEDDING_DIMS = 384;

const knowledgeCategoryValidator = v.union(
    v.literal("cbt"),
    v.literal("grounding"),
    v.literal("crisis"),
    v.literal("relationship"),
    v.literal("mindfulness"),
    v.literal("tarot_palmistry"),
);

export type RetrievedKnowledge = {
    _id: Id<"knowledgeChunks">;
    slug: string;
    category: Doc<"knowledgeChunks">["category"];
    title: string;
    content: string;
    score: number;
};

export type RetrievedMemory = {
    _id: Id<"userMemories">;
    counsellorSlug: string;
    source: "chat" | "voice";
    summary: string;
    emotion?: string;
    createdAt: number;
    score: number;
};

export const getKnowledgeStatus = query({
    args: {},
    handler: async (ctx) => {
        const sample = await ctx.db.query("knowledgeChunks").take(25);
        return {
            seeded: sample.length > 0,
            count: sample.length,
        };
    },
});

export const seedKnowledgeChunks = mutation({
    args: {
        chunks: v.array(
            v.object({
                slug: v.string(),
                category: knowledgeCategoryValidator,
                title: v.string(),
                content: v.string(),
                embedding: v.array(v.float64()),
            }),
        ),
    },
    handler: async (ctx, { chunks }) => {
        if (chunks.length > 50) {
            throw new Error("Batch too large (max 50 chunks).");
        }

        let inserted = 0;
        const now = Date.now();

        for (const chunk of chunks) {
            if (chunk.embedding.length !== EMBEDDING_DIMS) {
                throw new Error(`Expected ${EMBEDDING_DIMS}-dim embedding for ${chunk.slug}`);
            }
            const existing = await ctx.db
                .query("knowledgeChunks")
                .withIndex("by_slug", (q) => q.eq("slug", chunk.slug))
                .first();

            if (!existing) {
                await ctx.db.insert("knowledgeChunks", {
                    slug: chunk.slug,
                    category: chunk.category,
                    title: chunk.title,
                    content: chunk.content,
                    embedding: chunk.embedding,
                    createdAt: now,
                });
                inserted += 1;
            }
        }

        return { inserted, totalChecked: chunks.length };
    },
});

export const saveMemory = mutation({
    args: {
        counsellorSlug: v.string(),
        source: v.union(v.literal("chat"), v.literal("voice")),
        summary: v.string(),
        emotion: v.optional(v.string()),
        embedding: v.array(v.float64()),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorized");
        }
        if (args.embedding.length !== EMBEDDING_DIMS) {
            throw new Error(`Expected ${EMBEDDING_DIMS}-dim embedding.`);
        }

        const summary = args.summary.replace(/\s+/g, " ").trim().slice(0, 600);
        if (summary.length < 12) {
            return null;
        }

        return await ctx.db.insert("userMemories", {
            userKey: identity.tokenIdentifier,
            counsellorSlug: args.counsellorSlug,
            source: args.source,
            summary,
            ...(args.emotion ? { emotion: args.emotion } : {}),
            embedding: args.embedding,
            createdAt: Date.now(),
        });
    },
});

export const listRecentMemories = query({
    args: { limit: v.optional(v.number()) },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) return [];
        const limit = Math.min(Math.max(args.limit ?? 10, 1), 30);
        const rows = await ctx.db
            .query("userMemories")
            .withIndex("by_userKey_and_createdAt", (q) => q.eq("userKey", identity.tokenIdentifier))
            .order("desc")
            .take(limit);

        return rows.map((row) => ({
            _id: row._id,
            counsellorSlug: row.counsellorSlug,
            source: row.source,
            summary: row.summary,
            emotion: row.emotion,
            createdAt: row.createdAt,
        }));
    },
});

export const getKnowledgeByIds = internalQuery({
    args: {
        ids: v.array(v.id("knowledgeChunks")),
    },
    handler: async (ctx, { ids }) => {
        const docs: Doc<"knowledgeChunks">[] = [];
        for (const id of ids) {
            const doc = await ctx.db.get(id);
            if (doc) docs.push(doc);
        }
        return docs;
    },
});

export const getMemoriesByIds = internalQuery({
    args: {
        ids: v.array(v.id("userMemories")),
        userKey: v.string(),
    },
    handler: async (ctx, { ids, userKey }) => {
        const docs: Doc<"userMemories">[] = [];
        for (const id of ids) {
            const doc = await ctx.db.get(id);
            if (doc && doc.userKey === userKey) {
                docs.push(doc);
            }
        }
        return docs;
    },
});

export const retrieveContext = action({
    args: {
        queryEmbedding: v.array(v.float64()),
        knowledgeLimit: v.optional(v.number()),
        memoryLimit: v.optional(v.number()),
        category: v.optional(knowledgeCategoryValidator),
    },
    handler: async (
        ctx,
        { queryEmbedding, knowledgeLimit = 3, memoryLimit = 3, category },
    ): Promise<{ knowledge: RetrievedKnowledge[]; memories: RetrievedMemory[] }> => {
        if (queryEmbedding.length !== EMBEDDING_DIMS) {
            throw new Error(`Expected ${EMBEDDING_DIMS}-dim queryEmbedding.`);
        }

        const kLimit = Math.min(Math.max(knowledgeLimit, 1), 8);
        const mLimit = Math.min(Math.max(memoryLimit, 1), 8);

        const knowledgeHits = await ctx.vectorSearch("knowledgeChunks", "by_embedding", {
            vector: queryEmbedding,
            limit: kLimit,
            ...(category ? { filter: (q) => q.eq("category", category) } : {}),
        });

        const knowledgeScoreMap = new Map(knowledgeHits.map((h) => [h._id, h._score]));
        const knowledgeDocs: Doc<"knowledgeChunks">[] =
            knowledgeHits.length > 0
                ? await ctx.runQuery(internal.rag.getKnowledgeByIds, {
                      ids: knowledgeHits.map((h) => h._id),
                  })
                : [];

        const knowledge: RetrievedKnowledge[] = knowledgeDocs
            .map((doc) => ({
                _id: doc._id,
                slug: doc.slug,
                category: doc.category,
                title: doc.title,
                content: doc.content,
                score: knowledgeScoreMap.get(doc._id) ?? 0,
            }))
            .sort((a, b) => b.score - a.score);

        const identity = await ctx.auth.getUserIdentity();
        let memories: RetrievedMemory[] = [];

        if (identity) {
            const userKey = identity.tokenIdentifier;
            const memoryHits = await ctx.vectorSearch("userMemories", "by_embedding", {
                vector: queryEmbedding,
                limit: mLimit,
                filter: (q) => q.eq("userKey", userKey),
            });

            const memoryScoreMap = new Map(memoryHits.map((h) => [h._id, h._score]));
            const memoryDocs: Doc<"userMemories">[] =
                memoryHits.length > 0
                    ? await ctx.runQuery(internal.rag.getMemoriesByIds, {
                          ids: memoryHits.map((h) => h._id),
                          userKey,
                      })
                    : [];

            memories = memoryDocs
                .map((doc) => ({
                    _id: doc._id,
                    counsellorSlug: doc.counsellorSlug,
                    source: doc.source,
                    summary: doc.summary,
                    emotion: doc.emotion,
                    createdAt: doc.createdAt,
                    score: memoryScoreMap.get(doc._id) ?? 0,
                }))
                .sort((a, b) => b.score - a.score);
        }

        return { knowledge, memories };
    },
});
