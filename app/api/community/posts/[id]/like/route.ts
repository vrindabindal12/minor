import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated, fetchAuthMutation } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authed = await isAuthenticated();
        if (!authed) {
            return NextResponse.json(
                { error: "Authentication required to support a post." },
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

        const result = await fetchAuthMutation(api.community.toggleLike, {
            postId: id as Id<"communityPosts">,
        });

        return NextResponse.json({
            success: true,
            liked: result.liked,
            likesCount: result.likesCount,
        });
    } catch (error) {
        console.error("[community/posts/[id]/like] Error toggling like:", error);
        return NextResponse.json(
            { error: "Failed to update like status." },
            { status: 500 }
        );
    }
}
