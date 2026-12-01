import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth-server";
import { screenContent, CRISIS_HELPLINES } from "@/lib/community-utils";
import { screenContentML } from "@/lib/local-ml";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    try {
        const authed = await isAuthenticated();
        if (!authed) {
            return NextResponse.json({ error: "Authentication required." }, { status: 401 });
        }

        const body = await req.json().catch(() => ({}));
        const text = typeof body.text === "string" ? body.text.trim().slice(0, 1500) : "";
        if (!text) {
            return NextResponse.json({ error: "Text is required." }, { status: 400 });
        }

        const result = await screenContentML(text).catch(() => ({
            ...screenContent(text),
            emotion: "neutral" as const,
            engine: "fallback" as const,
        }));

        return NextResponse.json({
            ...result,
            ...(result.helplineTriggered ? { helplines: CRISIS_HELPLINES } : {}),
        });
    } catch (error) {
        console.error("[community/screen] Screening failed:", error);
        return NextResponse.json({ error: "Screening failed." }, { status: 500 });
    }
}
