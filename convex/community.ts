import { v } from "convex/values";
import { mutation, query, QueryCtx, MutationCtx } from "./_generated/server";
import { Doc, Id } from "./_generated/dataModel";

async function getAuthenticatedUser(ctx: QueryCtx | MutationCtx): Promise<Doc<"users"> | null> {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    return await ctx.db
        .query("users")
        .withIndex("by_authId", (q) => q.eq("authId", identity.subject))
        .first();
}

async function requireUser(ctx: QueryCtx | MutationCtx): Promise<Doc<"users">> {
    const user = await getAuthenticatedUser(ctx);
    if (!user) throw new Error("Authentication required to interact with community.");
    return user;
}

export const INITIAL_CIRCLES = [
    {
        name: "Anxiety & Overthinking",
        slug: "anxiety",
        description: "Untangle racing thoughts, panic spirals, and find calm together with peers.",
        icon: "Brain",
        memberCount: 142,
    },
    {
        name: "Late Night Venting",
        slug: "late-night-venting",
        description: "A safe, quiet space to express heavy thoughts when the rest of the world is asleep.",
        icon: "Moon",
        memberCount: 289,
    },
    {
        name: "College & Career Stress",
        slug: "career-stress",
        description: "Navigating exams, job hunts, corporate burnout, and imposter syndrome.",
        icon: "Compass",
        memberCount: 198,
    },
    {
        name: "Relationships & Heartbreak",
        slug: "relationships",
        description: "Healing from breakups, navigating dating fatigue, boundaries, and attachment.",
        icon: "Heart",
        memberCount: 234,
    },
    {
        name: "Mindfulness & Grounding",
        slug: "mindfulness",
        description: "Daily grounding practices, somatic calming exercises, and nervous system peace.",
        icon: "Wind",
        memberCount: 175,
    },
    {
        name: "Daily Gratitude & Micro-Wins",
        slug: "gratitude",
        description: "Celebrating tiny victories, quiet progress, and gentle self-compassion.",
        icon: "Sparkles",
        memberCount: 310,
    },
];

// Seed default circles if none exist
export const ensureCircles = mutation({
    args: {},
    handler: async (ctx) => {
        const existing = await ctx.db.query("circles").collect();
        if (existing.length > 0) return existing;

        const created = [];
        for (const c of INITIAL_CIRCLES) {
            const id = await ctx.db.insert("circles", {
                ...c,
                createdAt: Date.now(),
            });
            created.push(id);
        }
        return created;
    },
});

export const getCircles = query({
    args: {},
    handler: async (ctx) => {
        const circles = await ctx.db.query("circles").collect();
        // Also fetch post count per circle
        const circlesWithCounts = await Promise.all(
            circles.map(async (c) => {
                const posts = await ctx.db
                    .query("communityPosts")
                    .withIndex("by_circleId_and_createdAt", (q) => q.eq("circleId", c._id))
                    .collect();
                return {
                    ...c,
                    postsCount: posts.filter((p) => p.moderationStatus !== "flagged").length,
                };
            })
        );
        return circlesWithCounts;
    },
});

export const getCircleBySlug = query({
    args: { slug: v.string() },
    handler: async (ctx, { slug }) => {
        return await ctx.db
            .query("circles")
            .withIndex("by_slug", (q) => q.eq("slug", slug))
            .first();
    },
});

export const getPosts = query({
    args: {
        circleId: v.optional(v.id("circles")),
        sort: v.optional(v.union(v.literal("recent"), v.literal("popular"))),
        limit: v.optional(v.number()),
    },
    handler: async (ctx, { circleId, sort = "recent", limit = 30 }) => {
        const currentUser = await getAuthenticatedUser(ctx);
        const currentUserId = currentUser?._id;

        let postsQuery;
        if (circleId) {
            postsQuery = ctx.db
                .query("communityPosts")
                .withIndex("by_circleId_and_createdAt", (q) => q.eq("circleId", circleId));
        } else {
            postsQuery = ctx.db
                .query("communityPosts")
                .withIndex("by_createdAt");
        }

        const rawPosts = await postsQuery.order("desc").take(limit * 2);

        // Filter out flagged posts unless authored by current user
        const visiblePosts = rawPosts.filter(
            (p) => p.moderationStatus !== "flagged" || (currentUserId && p.userId === currentUserId)
        );

        // Sort by popular (likesCount) or recent (createdAt)
        if (sort === "popular") {
            visiblePosts.sort((a, b) => b.likesCount - a.likesCount || b.createdAt - a.createdAt);
        }

        const sliced = visiblePosts.slice(0, limit);

        // Enhance with circle data, author info (anonymized if needed), and likedByMe status
        const enriched = await Promise.all(
            sliced.map(async (post) => {
                let circleName = "General Sanctuary";
                let circleSlug = "general";
                let circleIcon = "Sparkles";
                if (post.circleId) {
                    const c = await ctx.db.get(post.circleId);
                    if (c) {
                        circleName = c.name;
                        circleSlug = c.slug;
                        circleIcon = c.icon;
                    }
                }

                let likedByMe = false;
                if (currentUserId) {
                    const like = await ctx.db
                        .query("communityPostLikes")
                        .withIndex("by_postId_and_userId", (q) =>
                            q.eq("postId", post._id).eq("userId", currentUserId)
                        )
                        .first();
                    likedByMe = !!like;
                }

                // If not anonymous, get author name
                let authorDisplay = post.anonymousName;
                let authorImage: string | null = null;
                if (!post.isAnonymous) {
                    const author = await ctx.db.get(post.userId);
                    if (author) {
                        authorDisplay = author.displayName || author.name;
                        authorImage = author.image || null;
                    }
                }

                const isAuthor = currentUserId ? post.userId === currentUserId : false;

                return {
                    _id: post._id,
                    circleId: post.circleId,
                    circleName,
                    circleSlug,
                    circleIcon,
                    title: post.title,
                    content: post.content,
                    isAnonymous: post.isAnonymous,
                    authorName: authorDisplay,
                    authorImage,
                    isAuthor,
                    likesCount: post.likesCount,
                    commentsCount: post.commentsCount,
                    likedByMe,
                    moderationStatus: post.moderationStatus,
                    createdAt: post.createdAt,
                    updatedAt: post.updatedAt,
                };
            })
        );

        return enriched;
    },
});

export const getPostById = query({
    args: { postId: v.id("communityPosts") },
    handler: async (ctx, { postId }) => {
        const post = await ctx.db.get(postId);
        if (!post) return null;

        const currentUser = await getAuthenticatedUser(ctx);
        const currentUserId = currentUser?._id;

        let circleName = "General Sanctuary";
        let circleSlug = "general";
        let circleIcon = "Sparkles";
        if (post.circleId) {
            const c = await ctx.db.get(post.circleId);
            if (c) {
                circleName = c.name;
                circleSlug = c.slug;
                circleIcon = c.icon;
            }
        }

        let likedByMe = false;
        if (currentUserId) {
            const like = await ctx.db
                .query("communityPostLikes")
                .withIndex("by_postId_and_userId", (q) =>
                    q.eq("postId", post._id).eq("userId", currentUserId)
                )
                .first();
            likedByMe = !!like;
        }

        let authorDisplay = post.anonymousName;
        let authorImage: string | null = null;
        if (!post.isAnonymous) {
            const author = await ctx.db.get(post.userId);
            if (author) {
                authorDisplay = author.displayName || author.name;
                authorImage = author.image || null;
            }
        }

        return {
            _id: post._id,
            circleId: post.circleId,
            circleName,
            circleSlug,
            circleIcon,
            title: post.title,
            content: post.content,
            isAnonymous: post.isAnonymous,
            authorName: authorDisplay,
            authorImage,
            isAuthor: currentUserId ? post.userId === currentUserId : false,
            likesCount: post.likesCount,
            commentsCount: post.commentsCount,
            likedByMe,
            moderationStatus: post.moderationStatus,
            createdAt: post.createdAt,
            updatedAt: post.updatedAt,
        };
    },
});

export const createPost = mutation({
    args: {
        circleId: v.optional(v.id("circles")),
        title: v.optional(v.string()),
        content: v.string(),
        isAnonymous: v.boolean(),
        anonymousName: v.string(),
        moderationStatus: v.union(v.literal("safe"), v.literal("pending"), v.literal("flagged")),
        toxicityScore: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const user = await requireUser(ctx);
        const trimmed = args.content.trim();
        if (!trimmed) throw new Error("Content cannot be empty.");
        if (trimmed.length > 1000) throw new Error("Post cannot exceed 1,000 characters.");

        const now = Date.now();
        const postId = await ctx.db.insert("communityPosts", {
            circleId: args.circleId,
            userId: user._id,
            title: args.title?.trim() || undefined,
            content: trimmed,
            isAnonymous: args.isAnonymous,
            anonymousName: args.anonymousName,
            likesCount: 0,
            commentsCount: 0,
            moderationStatus: args.moderationStatus,
            toxicityScore: args.toxicityScore,
            createdAt: now,
            updatedAt: now,
        });

        // Increment member/activity count on circle if posted in one
        if (args.circleId) {
            const circle = await ctx.db.get(args.circleId);
            if (circle) {
                await ctx.db.patch(args.circleId, {
                    memberCount: circle.memberCount + 1,
                });
            }
        }

        return postId;
    },
});

export const toggleLike = mutation({
    args: { postId: v.id("communityPosts") },
    handler: async (ctx, { postId }) => {
        const user = await requireUser(ctx);
        const post = await ctx.db.get(postId);
        if (!post) throw new Error("Post not found");

        const existingLike = await ctx.db
            .query("communityPostLikes")
            .withIndex("by_postId_and_userId", (q) =>
                q.eq("postId", postId).eq("userId", user._id)
            )
            .first();

        let liked = false;
        let newCount = post.likesCount;

        if (existingLike) {
            await ctx.db.delete(existingLike._id);
            newCount = Math.max(0, post.likesCount - 1);
            liked = false;
        } else {
            await ctx.db.insert("communityPostLikes", {
                postId,
                userId: user._id,
                createdAt: Date.now(),
            });
            newCount = post.likesCount + 1;
            liked = true;
        }

        await ctx.db.patch(postId, { likesCount: newCount });
        return { liked, likesCount: newCount };
    },
});

export const getComments = query({
    args: { postId: v.id("communityPosts") },
    handler: async (ctx, { postId }) => {
        const comments = await ctx.db
            .query("communityComments")
            .withIndex("by_postId_and_createdAt", (q) => q.eq("postId", postId))
            .order("asc")
            .collect();

        const enriched = await Promise.all(
            comments.map(async (comment) => {
                let authorDisplay = comment.anonymousName;
                let authorImage: string | null = null;
                if (!comment.isAnonymous) {
                    const author = await ctx.db.get(comment.userId);
                    if (author) {
                        authorDisplay = author.displayName || author.name;
                        authorImage = author.image || null;
                    }
                }
                return {
                    _id: comment._id,
                    postId: comment.postId,
                    content: comment.content,
                    isAnonymous: comment.isAnonymous,
                    authorName: authorDisplay,
                    authorImage,
                    createdAt: comment.createdAt,
                };
            })
        );

        return enriched;
    },
});

export const addComment = mutation({
    args: {
        postId: v.id("communityPosts"),
        content: v.string(),
        isAnonymous: v.boolean(),
        anonymousName: v.string(),
    },
    handler: async (ctx, args) => {
        const user = await requireUser(ctx);
        const post = await ctx.db.get(args.postId);
        if (!post) throw new Error("Post not found");

        const trimmed = args.content.trim();
        if (!trimmed) throw new Error("Comment cannot be empty.");
        if (trimmed.length > 500) throw new Error("Comment cannot exceed 500 characters.");

        const commentId = await ctx.db.insert("communityComments", {
            postId: args.postId,
            userId: user._id,
            content: trimmed,
            isAnonymous: args.isAnonymous,
            anonymousName: args.anonymousName,
            createdAt: Date.now(),
        });

        await ctx.db.patch(args.postId, {
            commentsCount: post.commentsCount + 1,
            updatedAt: Date.now(),
        });

        return commentId;
    },
});

export const reportTarget = mutation({
    args: {
        targetType: v.union(v.literal("post"), v.literal("comment")),
        targetId: v.string(),
        reason: v.union(v.literal("HARASSMENT"), v.literal("SELF_HARM"), v.literal("HATE_SPEECH"), v.literal("SPAM")),
        details: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const user = await requireUser(ctx);

        // Check if user already reported this target
        const existing = await ctx.db
            .query("communityReports")
            .withIndex("by_reportedByUserId", (q) => q.eq("reportedByUserId", user._id))
            .filter((q) => q.eq(q.field("targetId"), args.targetId))
            .first();

        if (existing) {
            return { success: true, message: "You have already submitted a report for this." };
        }

        await ctx.db.insert("communityReports", {
            targetType: args.targetType,
            targetId: args.targetId,
            reportedByUserId: user._id,
            reason: args.reason,
            details: args.details?.trim() || undefined,
            status: "PENDING",
            createdAt: Date.now(),
        });

        // Check total reports for this target
        const allReports = await ctx.db
            .query("communityReports")
            .withIndex("by_targetId", (q) => q.eq("targetId", args.targetId))
            .collect();

        // If 3 or more reports or self-harm reported, flag the item immediately for moderation
        if (allReports.length >= 3 || args.reason === "SELF_HARM") {
            if (args.targetType === "post") {
                try {
                    await ctx.db.patch(args.targetId as Id<"communityPosts">, {
                        moderationStatus: "flagged",
                    });
                } catch {}
            }
        }

        return { success: true, message: "Thank you. Our moderation team has received your report." };
    },
});

export const seedCommunityData = mutation({
    args: {},
    handler: async (ctx) => {
        // 1. Ensure circles exist
        let circles = await ctx.db.query("circles").collect();
        if (circles.length === 0) {
            for (const c of INITIAL_CIRCLES) {
                await ctx.db.insert("circles", { ...c, createdAt: Date.now() });
            }
            circles = await ctx.db.query("circles").collect();
        }
        const circleMap = new Map(circles.map((c) => [c.slug, c._id]));

        // 2. Ensure sanctuary author user
        let seedUser = await ctx.db
            .query("users")
            .withIndex("by_authId", (q) => q.eq("authId", "sanctuary_community_guide"))
            .first();

        if (!seedUser) {
            const seedUserId = await ctx.db.insert("users", {
                authId: "sanctuary_community_guide",
                name: "Sanctuary Peer Guide",
                email: "peer-guide@mindhaven.internal",
                displayName: "MindHaven Peer",
                createdAt: Date.now(),
            });
            seedUser = (await ctx.db.get(seedUserId))!;
        }

        // 3. Check existing posts
        const existingPosts = await ctx.db.query("communityPosts").take(1);
        if (existingPosts.length > 0) {
            return { message: "Community already has posts." };
        }

        // 4. Seed discussions with comments
        const SEED_DISCUSSIONS = [
            {
                circleSlug: "anxiety",
                title: "The 3:00 AM overthinking spiral & how I unhooked from it",
                content: "Whenever I lie awake wondering if I'm falling behind everyone in life, I've started putting both feet on the floor, unclenching my jaw, and taking 3 long slow exhales.\n\nReminding myself: you don't need to solve your entire life tonight. Just sleep. Thoughts are mental events, not absolute facts.",
                isAnonymous: true,
                anonymousName: "QuietReader",
                likesCount: 28,
                comments: [
                    {
                        anonymousName: "CedarFern",
                        content: "Needed this reminder so much tonight. My brain loves replaying conversations from 5 years ago at 3am.",
                        minsAgo: 45,
                    },
                    {
                        anonymousName: "CalmRiver",
                        content: "The 'thoughts are not facts' reframe literally saved my sanity during exam season. Thank you for sharing.",
                        minsAgo: 25,
                    },
                    {
                        anonymousName: "AmberSparrow",
                        content: "Placing a hand on my chest when my heart races helps ground me too. You're definitely not alone in this.",
                        minsAgo: 10,
                    },
                ],
                hoursAgo: 4,
            },
            {
                circleSlug: "late-night-venting",
                title: "Tired of having to be the 'strong, reliable' one",
                content: "I'm always the friend who listens, the child who doesn't cause drama, the coworker who picks up the slack.\n\nTonight I just feel completely exhausted and invisible. Does anyone else feel like they're never allowed to fall apart?",
                isAnonymous: true,
                anonymousName: "MistyPebble",
                likesCount: 44,
                comments: [
                    {
                        anonymousName: "SereneHarbor",
                        content: "Heavy relate. When you never ask for help, people assume you never need it. It is 100% okay to drop the strong persona and just cry or rest.",
                        minsAgo: 90,
                    },
                    {
                        anonymousName: "WillowEcho",
                        content: "Sending you so much warmth tonight. You are allowed to take up space and be tired. Please take a quiet evening tomorrow just for you.",
                        minsAgo: 40,
                    },
                ],
                hoursAgo: 6,
            },
            {
                circleSlug: "career-stress",
                title: "Imposter syndrome at my first tech job is eating me alive",
                content: "Every daily standup feels like an interrogation. I constantly feel like everyone in the room knows what they're doing except me, and they'll figure out I don't belong here.\n\nHow do you deal with the constant dread of being found out?",
                isAnonymous: true,
                anonymousName: "SolitaryPine",
                likesCount: 36,
                comments: [
                    {
                        anonymousName: "SageWanderer",
                        content: "Here is a secret from someone 8 years into tech: literally nobody knows everything. Everyone is Googling, reading docs, and figuring it out as they go.",
                        minsAgo: 120,
                    },
                    {
                        anonymousName: "GoldenBreeze",
                        content: "A mentor once told me: 'Competence doesn't feel like confidence until you've done it a hundred times.' Be gentle with yourself on day 30.",
                        minsAgo: 60,
                    },
                ],
                hoursAgo: 8,
            },
            {
                circleSlug: "relationships",
                title: "Learning to say 'I need time to think' instead of an anxious yes",
                content: "I used to immediately agree to everything out of terror that people would be upset with me or abandon me.\n\nToday a friend asked for a huge favor that would have burnt me out, and I gently said: 'I care about you, but I don't have the emotional bandwidth this week.' My hands were shaking, but I did it.",
                isAnonymous: true,
                anonymousName: "TranquilDawn",
                likesCount: 52,
                comments: [
                    {
                        anonymousName: "VelvetMeadow",
                        content: "PROUD OF YOU! The shaking hands are normal — your nervous system is learning a brand new safe pattern.",
                        minsAgo: 70,
                    },
                    {
                        anonymousName: "PeacefulHorizon",
                        content: "Boundaries feel like cruelty to people who aren't used to setting them, but they are pure self-preservation. Giant win.",
                        minsAgo: 15,
                    },
                ],
                hoursAgo: 12,
            },
            {
                circleSlug: "mindfulness",
                title: "The 30-second sensory trick that snaps me out of panic",
                content: "When my chest tightens and my thoughts start racing 100mph: I run cold water over the inside of my wrists, or hold an ice cube in my hand.\n\nThe sudden physical cold forces the vagus nerve to slow down your heart rate before your brain can even argue with it.",
                isAnonymous: true,
                anonymousName: "AmberRiver",
                likesCount: 63,
                comments: [
                    {
                        anonymousName: "StarlitFern",
                        content: "The mammalian dive reflex! Yes! Splashing cold water on the face works like an emergency brake for panic.",
                        minsAgo: 180,
                    },
                    {
                        anonymousName: "SilverWillow",
                        content: "I keep a frozen gel pack in my office mini fridge specifically for this. Works every single time.",
                        minsAgo: 95,
                    },
                ],
                hoursAgo: 18,
            },
            {
                circleSlug: "gratitude",
                title: "Small win: I didn't cancel my walk today",
                content: "Depression told me to stay in bed with the curtains drawn. I made a deal with myself: just put shoes on and step outside for 2 minutes.\n\nEnded up walking around the block and feeling the cool breeze. The sun felt so gentle on my face.",
                isAnonymous: true,
                anonymousName: "WarmSparrow",
                likesCount: 41,
                comments: [
                    {
                        anonymousName: "GentleCompass",
                        content: "The 2-minute rule is magic. So proud of you for showing up for yourself today.",
                        minsAgo: 50,
                    },
                    {
                        anonymousName: "PatientLantern",
                        content: "Celebrating this with you! Micro-steps are how we slowly build our way back into the world.",
                        minsAgo: 20,
                    },
                ],
                hoursAgo: 24,
            },
        ];

        const now = Date.now();
        for (const item of SEED_DISCUSSIONS) {
            const circleId = circleMap.get(item.circleSlug);
            const postTime = now - item.hoursAgo * 60 * 60 * 1000;

            const postId = await ctx.db.insert("communityPosts", {
                circleId,
                userId: seedUser._id,
                title: item.title,
                content: item.content,
                isAnonymous: item.isAnonymous,
                anonymousName: item.anonymousName,
                likesCount: item.likesCount,
                commentsCount: item.comments.length,
                moderationStatus: "safe",
                toxicityScore: 0.02,
                createdAt: postTime,
                updatedAt: postTime,
            });

            for (const c of item.comments) {
                const commentTime = now - c.minsAgo * 60 * 1000;
                await ctx.db.insert("communityComments", {
                    postId,
                    userId: seedUser._id,
                    content: c.content,
                    isAnonymous: true,
                    anonymousName: c.anonymousName,
                    createdAt: commentTime,
                });
            }

            if (circleId) {
                const cDoc = await ctx.db.get(circleId);
                if (cDoc) {
                    await ctx.db.patch(circleId, {
                        memberCount: cDoc.memberCount + 1,
                    });
                }
            }
        }

        return { success: true, seededPosts: SEED_DISCUSSIONS.length };
    },
});
