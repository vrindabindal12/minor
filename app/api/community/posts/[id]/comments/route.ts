import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated, fetchAuthQuery, fetchAuthMutation } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { screenContent, generatePseudonym, CRISIS_HELPLINES } from "@/lib/community-utils";
import { screenContentML } from "@/lib/local-ml";

export const dynamic = "force-dynamic";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        if (!id) {
            return NextResponse.json(
                { error: "Post ID is required." },
                { status: 400 }
            );
        }

        const comments = await fetchAuthQuery(api.community.getComments, {
            postId: id as Id<"communityPosts">,
        });

        return NextResponse.json({ comments });
    } catch (error) {
        console.error("[community/posts/[id]/comments] Error fetching comments:", error);
        return NextResponse.json(
            { error: "Failed to load replies." },
            { status: 500 }
        );
    }
}

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authed = await isAuthenticated();
        if (!authed) {
            return NextResponse.json(
                { error: "Authentication required to reply." },
                { status: 401 }
            );
        }

        const { id } = await params;
        if (!id) {
            return NextResponse.json(
                { error: "Post ID is required." },
                { status: 400 }
            );
        }

        const body = await req.json().catch(() => ({}));
        const { content, isAnonymous = true } = body;

        const trimmedContent = (content || "").trim();
        if (!trimmedContent) {
            return NextResponse.json(
                { error: "Reply cannot be empty." },
                { status: 400 }
            );
        }

        if (trimmedContent.length > 500) {
            return NextResponse.json(
                { error: "Reply cannot exceed 500 characters." },
                { status: 400 }
            );
        }

        const screenResult = await screenContentML(trimmedContent).catch(() => screenContent(trimmedContent));
        if (screenResult.isFlagged && screenResult.isSevereSelfHarm) {
            return NextResponse.json({
                error: "Your message triggered our safety filters. Please reach out to emergency helplines.",
                helplineTriggered: true,
                helplines: CRISIS_HELPLINES,
            }, { status: 400 });
        }

        const anonymousName = isAnonymous ? generatePseudonym() : "";

        const commentId = await fetchAuthMutation(api.community.addComment, {
            postId: id as Id<"communityPosts">,
            content: trimmedContent,
            isAnonymous: Boolean(isAnonymous),
            anonymousName,
        });

        return NextResponse.json({
            success: true,
            commentId,
            message: "Reply added successfully.",
        });
    } catch (error) {
        console.error("[community/posts/[id]/comments] Error adding comment:", error);
        return NextResponse.json(
            { error: "Failed to post reply." },
            { status: 500 }
        );
    }
}
