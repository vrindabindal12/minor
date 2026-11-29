import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { Id } from "./_generated/dataModel";

// 1. Join matchmaking queue or get instantly paired
export const joinQueue = mutation({
    args: {
        userKey: v.string(),
        pseudonym: v.string(),
    },
    handler: async (ctx, { userKey, pseudonym }) => {
        const now = Date.now();

        // Remove any stale waiting records for this user
        const oldEntries = await ctx.db
            .query("connectQueue")
            .withIndex("by_userKey", (q) => q.eq("userKey", userKey))
            .collect();

        for (const entry of oldEntries) {
            if (entry.status === "waiting") {
                await ctx.db.patch(entry._id, { status: "cancelled" });
            }
        }

        // Look for another waiting user (active within last 2 minutes)
        const cutoff = now - 120000;
        const waitingPeers = await ctx.db
            .query("connectQueue")
            .withIndex("by_status_and_enteredAt", (q) =>
                q.eq("status", "waiting").gte("enteredAt", cutoff)
            )
            .collect();

        // Filter out self
        const peer = waitingPeers.find((p) => p.userKey !== userKey);

        if (peer) {
            // Pair them up in a new room!
            const roomId = await ctx.db.insert("connectRooms", {
                user1Key: peer.userKey,
                user1Name: peer.pseudonym,
                user2Key: userKey,
                user2Name: pseudonym,
                status: "active",
                startedAt: now,
            });

            // Update peer's queue status
            await ctx.db.patch(peer._id, {
                status: "matched",
                matchedRoomId: roomId,
            });

            // Insert matched record for current user
            const myQueueId = await ctx.db.insert("connectQueue", {
                userKey,
                pseudonym,
                enteredAt: now,
                status: "matched",
                matchedRoomId: roomId,
            });

            return {
                status: "matched",
                roomId,
                role: "callee", // peer who was already waiting is caller
                partnerName: peer.pseudonym,
                queueId: myQueueId,
            };
        }

        // No waiting peer found, enter queue
        const queueId = await ctx.db.insert("connectQueue", {
            userKey,
            pseudonym,
            enteredAt: now,
            status: "waiting",
        });

        return {
            status: "waiting",
            queueId,
        };
    },
});

// 2. Poll/query queue status for waiting caller
export const getQueueStatus = query({
    args: { queueId: v.optional(v.id("connectQueue")) },
    handler: async (ctx, { queueId }) => {
        if (!queueId) return null;
        const entry = await ctx.db.get(queueId);
        if (!entry) return null;

        if (entry.status === "matched" && entry.matchedRoomId) {
            const room = await ctx.db.get(entry.matchedRoomId);
            if (room) {
                const isUser1 = room.user1Key === entry.userKey;
                const partnerName = isUser1 ? room.user2Name : room.user1Name;
                const role = isUser1 ? "caller" : "callee";
                return {
                    status: "matched",
                    roomId: room._id,
                    role,
                    partnerName,
                };
            }
        }

        return { status: entry.status };
    },
});

// 3. Cancel waiting in queue
export const leaveQueue = mutation({
    args: { queueId: v.optional(v.id("connectQueue")), userKey: v.string() },
    handler: async (ctx, { queueId, userKey }) => {
        if (queueId) {
            const entry = await ctx.db.get(queueId);
            if (entry && entry.status === "waiting") {
                await ctx.db.patch(queueId, { status: "cancelled" });
            }
        }
        const active = await ctx.db
            .query("connectQueue")
            .withIndex("by_userKey", (q) => q.eq("userKey", userKey))
            .collect();
        for (const e of active) {
            if (e.status === "waiting") {
                await ctx.db.patch(e._id, { status: "cancelled" });
            }
        }
        return { success: true };
    },
});

// 4. Send WebRTC signal (offer, answer, ICE candidate, or leave)
export const sendSignal = mutation({
    args: {
        roomId: v.id("connectRooms"),
        senderKey: v.string(),
        type: v.union(v.literal("offer"), v.literal("answer"), v.literal("ice-candidate"), v.literal("leave")),
        payload: v.string(),
    },
    handler: async (ctx, args) => {
        const signalId = await ctx.db.insert("connectSignals", {
            roomId: args.roomId,
            senderKey: args.senderKey,
            type: args.type,
            payload: args.payload,
            createdAt: Date.now(),
        });
        return signalId;
    },
});

// 5. Query active room status
export const getRoom = query({
    args: { roomId: v.optional(v.id("connectRooms")) },
    handler: async (ctx, { roomId }) => {
        if (!roomId) return null;
        return await ctx.db.get(roomId);
    },
});

// 6. Query WebRTC signals for this room
export const getSignals = query({
    args: {
        roomId: v.optional(v.id("connectRooms")),
        since: v.optional(v.number()),
    },
    handler: async (ctx, { roomId, since = 0 }) => {
        if (!roomId) return [];
        const signals = await ctx.db
            .query("connectSignals")
            .withIndex("by_roomId_and_createdAt", (q) =>
                q.eq("roomId", roomId).gt("createdAt", since)
            )
            .order("asc")
            .collect();
        return signals;
    },
});

// 7. Live Text Chat Messages
export const sendChatMessage = mutation({
    args: {
        roomId: v.id("connectRooms"),
        senderKey: v.string(),
        senderName: v.string(),
        text: v.string(),
    },
    handler: async (ctx, args) => {
        const trimmed = args.text.trim();
        if (!trimmed) return null;
        if (trimmed.length > 500) throw new Error("Message exceeds 500 characters");

        return await ctx.db.insert("connectMessages", {
            roomId: args.roomId,
            senderKey: args.senderKey,
            senderName: args.senderName,
            text: trimmed,
            createdAt: Date.now(),
        });
    },
});

export const getChatMessages = query({
    args: { roomId: v.optional(v.id("connectRooms")) },
    handler: async (ctx, { roomId }) => {
        if (!roomId) return [];
        return await ctx.db
            .query("connectMessages")
            .withIndex("by_roomId_and_createdAt", (q) => q.eq("roomId", roomId))
            .order("asc")
            .take(100);
    },
});

// 8. End or Skip room
export const endRoom = mutation({
    args: {
        roomId: v.id("connectRooms"),
        senderKey: v.string(),
    },
    handler: async (ctx, { roomId, senderKey }) => {
        const room = await ctx.db.get(roomId);
        if (!room) return;

        await ctx.db.patch(roomId, {
            status: "ended",
            endedAt: Date.now(),
        });

        // Notify partner that peer has disconnected
        await ctx.db.insert("connectSignals", {
            roomId,
            senderKey,
            type: "leave",
            payload: JSON.stringify({ reason: "peer_left" }),
            createdAt: Date.now(),
        });

        return { success: true };
    },
});
