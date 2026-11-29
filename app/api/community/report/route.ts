import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated, fetchAuthMutation } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";

export const dynamic = "force-dynamic";

const VALID_REASONS = new Set(["HARASSMENT", "SELF_HARM", "HATE_SPEECH", "SPAM"]);

export async function POST(req: NextRequest) {
    try {
        const authed = await isAuthenticated();
        if (!authed) {
            return NextResponse.json(
                { error: "Authentication required to submit a report." },
                { status: 401 }
            );
        }

        const body = await req.json().catch(() => ({}));
        const { targetType, targetId, reason, details } = body;

        if (!targetId || (targetType !== "post" && targetType !== "comment")) {
            return NextResponse.json(
                { error: "Invalid target for report." },
                { status: 400 }
            );
        }

        if (!reason || !VALID_REASONS.has(reason)) {
            return NextResponse.json(
                { error: "Please select a valid report reason: HARASSMENT, SELF_HARM, HATE_SPEECH, or SPAM." },
                { status: 400 }
            );
        }

        const result = await fetchAuthMutation(api.community.reportTarget, {
            targetType,
            targetId,
            reason,
            details: details ? String(details).trim() : undefined,
        });

        return NextResponse.json({
            success: true,
            message: result.message,
        });
    } catch (error) {
        console.error("[community/report] Error submitting report:", error);
        return NextResponse.json(
            { error: "Failed to submit moderation report." },
            { status: 500 }
        );
    }
}
