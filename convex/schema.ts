import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
    users: defineTable({
        name: v.string(),
        email: v.string(),
        authId: v.string(),
        dodoCustomerId: v.optional(v.string()),
        image: v.optional(v.string()),
        createdAt: v.number(),
        displayName: v.optional(v.string()),
        gender: v.optional(v.union(v.literal("male"), v.literal("female"))),
        birthDate: v.optional(v.string()), // YYYY-MM-DD
        birthTime: v.optional(v.string()), // HH:MM (24h) or empty/undefined if unknown
        birthTimeUnknown: v.optional(v.boolean()),
        birthPlace: v.optional(v.string()),
        profileImageStorageId: v.optional(v.id("_storage")),
        onboardedAt: v.optional(v.number()),
    }).index("by_authId", ["authId"]),

    counsellors: defineTable({
        slug: v.string(),
        name: v.string(),
        portrait: v.string(),
        specialties: v.array(v.string()),
        languages: v.array(v.string()),
        experienceYears: v.number(),
        rating: v.number(),
        ordersCount: v.number(),
        pricePerMin: v.number(),
        originalPricePerMin: v.number(),
        waitMinutes: v.number(),
        isCelebrity: v.boolean(),
        isNew: v.boolean(),
        categories: v.array(v.string()),
        tagline: v.optional(v.string()),
        bio: v.optional(v.string()),
        signature: v.optional(v.string()),
        hometown: v.optional(v.string()),
        region: v.optional(v.string()),
        personaPrompt: v.optional(v.string()),
    }).index("by_slug", ["slug"]),

    calls: defineTable({
        userId: v.id("users"),
        counsellorSlug: v.string(),
        counsellorName: v.string(),
        counsellorPortrait: v.string(),
        startedAt: v.number(),
        endedAt: v.optional(v.number()),
        durationSec: v.optional(v.number()),
    }).index("by_userId_startedAt", ["userId", "startedAt"]),

    callTurns: defineTable({
        callId: v.id("calls"),
        role: v.union(v.literal("user"), v.literal("bot")),
        text: v.string(),
        emotion: v.optional(v.string()),
        emotionScore: v.optional(v.number()),
        ts: v.number(),
    }).index("by_callId_ts", ["callId", "ts"]),

    chatProfiles: defineTable({
        userKey: v.string(),
        counsellorSlug: v.string(),
        name: v.string(),
        dob: v.string(),
        birthPlace: v.string(),
        birthTime: v.optional(v.string()),
        createdAt: v.number(),
        updatedAt: v.number(),
    }).index("by_userKey_and_counsellorSlug", ["userKey", "counsellorSlug"]),

    chatMessages: defineTable({
        userKey: v.string(),
        counsellorSlug: v.string(),
        role: v.union(v.literal("user"), v.literal("assistant")),
        content: v.string(),
        emotion: v.optional(v.string()),
        emotionScore: v.optional(v.number()),
        createdAt: v.number(),
    }).index("by_userKey_and_counsellorSlug_and_createdAt", ["userKey", "counsellorSlug", "createdAt"]),

    circles: defineTable({
        name: v.string(),
        slug: v.string(),
        description: v.string(),
        icon: v.string(),
        memberCount: v.number(),
        createdAt: v.number(),
    }).index("by_slug", ["slug"]),

    communityPosts: defineTable({
        circleId: v.optional(v.id("circles")),
        userId: v.id("users"),
        title: v.optional(v.string()),
        content: v.string(),
        isAnonymous: v.boolean(),
        anonymousName: v.string(),
        likesCount: v.number(),
        commentsCount: v.number(),
        moderationStatus: v.union(v.literal("safe"), v.literal("pending"), v.literal("flagged")),
        toxicityScore: v.optional(v.number()),
        createdAt: v.number(),
        updatedAt: v.number(),
    })
        .index("by_circleId_and_createdAt", ["circleId", "createdAt"])
        .index("by_createdAt", ["createdAt"])
        .index("by_userId", ["userId"])
        .index("by_moderationStatus", ["moderationStatus"]),

    communityComments: defineTable({
        postId: v.id("communityPosts"),
        userId: v.id("users"),
        content: v.string(),
        isAnonymous: v.boolean(),
        anonymousName: v.string(),
        createdAt: v.number(),
    }).index("by_postId_and_createdAt", ["postId", "createdAt"]),

    communityPostLikes: defineTable({
        postId: v.id("communityPosts"),
        userId: v.id("users"),
        createdAt: v.number(),
    })
        .index("by_postId_and_userId", ["postId", "userId"])
        .index("by_userId", ["userId"]),

    communityReports: defineTable({
        targetType: v.union(v.literal("post"), v.literal("comment")),
        targetId: v.string(),
        reportedByUserId: v.id("users"),
        reason: v.union(v.literal("HARASSMENT"), v.literal("SELF_HARM"), v.literal("HATE_SPEECH"), v.literal("SPAM")),
        details: v.optional(v.string()),
        status: v.union(v.literal("PENDING"), v.literal("RESOLVED")),
        createdAt: v.number(),
    })
        .index("by_targetId", ["targetId"])
        .index("by_reportedByUserId", ["reportedByUserId"]),

    // Kindred Connect (1-on-1 Realtime Anonymous Peer Video & Chat)
    connectQueue: defineTable({
        userKey: v.string(),
        pseudonym: v.string(),
        enteredAt: v.number(),
        status: v.union(v.literal("waiting"), v.literal("matched"), v.literal("cancelled")),
        matchedRoomId: v.optional(v.id("connectRooms")),
    })
        .index("by_status_and_enteredAt", ["status", "enteredAt"])
        .index("by_userKey", ["userKey"]),

    connectRooms: defineTable({
        user1Key: v.string(),
        user1Name: v.string(),
        user2Key: v.string(),
        user2Name: v.string(),
        status: v.union(v.literal("active"), v.literal("ended")),
        startedAt: v.number(),
        endedAt: v.optional(v.number()),
    }).index("by_status", ["status"]),

    connectSignals: defineTable({
        roomId: v.id("connectRooms"),
        senderKey: v.string(),
        type: v.union(v.literal("offer"), v.literal("answer"), v.literal("ice-candidate"), v.literal("leave")),
        payload: v.string(),
        createdAt: v.number(),
    }).index("by_roomId_and_createdAt", ["roomId", "createdAt"]),

    connectMessages: defineTable({
        roomId: v.id("connectRooms"),
        senderKey: v.string(),
        senderName: v.string(),
        text: v.string(),
        createdAt: v.number(),
    }).index("by_roomId_and_createdAt", ["roomId", "createdAt"]),

    // RAG Knowledge Base (curated CBT, somatic grounding, crisis & reflective wisdom)
    knowledgeChunks: defineTable({
        slug: v.string(),
        category: v.union(
            v.literal("cbt"),
            v.literal("grounding"),
            v.literal("crisis"),
            v.literal("relationship"),
            v.literal("mindfulness"),
            v.literal("tarot_palmistry"),
        ),
        title: v.string(),
        content: v.string(),
        embedding: v.array(v.float64()),
        createdAt: v.number(),
    })
        .index("by_slug", ["slug"])
        .vectorIndex("by_embedding", {
            vectorField: "embedding",
            dimensions: 384,
            filterFields: ["category"],
        }),

    // RAG Long-Term Semantic User Memory (across chat & voice sessions)
    userMemories: defineTable({
        userKey: v.string(),
        counsellorSlug: v.string(),
        source: v.union(v.literal("chat"), v.literal("voice")),
        summary: v.string(),
        emotion: v.optional(v.string()),
        embedding: v.array(v.float64()),
        createdAt: v.number(),
    })
        .index("by_userKey_and_createdAt", ["userKey", "createdAt"])
        .vectorIndex("by_embedding", {
            vectorField: "embedding",
            dimensions: 384,
            filterFields: ["userKey"],
        }),
});
