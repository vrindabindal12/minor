import { NextResponse } from "next/server";
import { fetchAuthQuery } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
        const circles = await fetchAuthQuery(api.community.getCircles, {});
        return NextResponse.json({ circles });
    } catch (error) {
        console.error("[community/circles] Error fetching circles:", error);
        return NextResponse.json(
            { error: "Failed to load support circles" },
            { status: 500 }
        );
    }
}
