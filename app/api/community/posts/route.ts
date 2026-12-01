import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated, fetchAuthQuery, fetchAuthMutation } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { screenContent, generatePseudonym, CRISIS_HELPLINES } from "@/lib/community-utils";
import { screenContentML } from "@/lib/local-ml";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const circleIdParam = searchParams.get("circleId");
        const sortParam = searchParams.get("sort");
        const limitParam = searchParams.get("limit");

        const circleId = circleIdParam ? (circleIdParam as Id<"circles">) : undefined;
        const sort = sortParam === "popular" ? "popular" : "recent";
        const limit = limitParam ? Math.min(Math.max(parseInt(limitParam, 10), 1), 100) : 30;

        const posts = await fetchAuthQuery(api.community.getPosts, {
            circleId,
            sort,
            limit,
        });

        return NextResponse.json({ posts });
    } catch (error) {
        console.error("[community/posts] Error fetching posts:", error);
        return NextResponse.json(
            { error: "Failed to fetch community posts" },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        const authed = await isAuthenticated();
        if (!authed) {
            return NextResponse.json(
                { error: "Authentication required to share a reflection." },
                { status: 401 }
            );
        }

        const body = await req.json().catch(() => ({}));
        const { circleId, title, content, isAnonymous = true } = body;

        const trimmedContent = (content || "").trim();
        if (!trimmedContent) {
            return NextResponse.json(
                { error: "Post content cannot be empty." },
                { status: 400 }
            );
        }

        if (trimmedContent.length > 1000) {
            return NextResponse.json(
                { error: "Post content cannot exceed 1,000 characters." },
                { status: 400 }
            );
        }

        // Run local ONNX Deep Learning safety & toxicity screening (with regex fallback)
        const screenResult = await screenContentML(trimmedContent).catch(() => screenContent(trimmedContent));
        const anonymousName = isAnonymous ? generatePseudonym() : "";

        const postId = await fetchAuthMutation(api.community.createPost, {
            circleId: circleId ? (circleId as Id<"circles">) : undefined,
            title: title ? String(title).trim() : undefined,
            content: trimmedContent,
            isAnonymous: Boolean(isAnonymous),
            anonymousName,
            moderationStatus: screenResult.moderationStatus,
            toxicityScore: screenResult.toxicityScore,
        });

        if (screenResult.helplineTriggered) {
            return NextResponse.json({
                success: true,
                postId,
                helplineTriggered: true,
                message: screenResult.message,
                helplines: CRISIS_HELPLINES,
            });
        }

        return NextResponse.json({
            success: true,
            postId,
            moderationStatus: screenResult.moderationStatus,
            message: screenResult.isFlagged
                ? "Your reflection was submitted and is pending review by our safety team."
                : "Your reflection has been posted to the sanctuary.",
        });
    } catch (error) {
        console.error("[community/posts] Error creating post:", error);
        return NextResponse.json(
            { error: "Failed to share your reflection. Please try again." },
            { status: 500 }
        );
    }
}
