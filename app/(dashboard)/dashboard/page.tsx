import { fetchAuthQuery } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";
import CategoryChips from "@/components/CategoryChips";
import FilterChips from "@/components/FilterChips";
import CounsellorCard from "@/components/CounsellorCard";

type SP = { category?: string; mode?: "celebrity" | "new" | "all"; q?: string };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<SP> }) {
    const sp = await searchParams;
    const counsellors = await fetchAuthQuery(api.counsellors.list, {
        category: sp.category,
        mode: sp.mode === "celebrity" || sp.mode === "new" ? sp.mode : undefined,
        q: sp.q,
    });
    return (
        <div className="w-full">
            <div className="sticky top-[61px] w-full bg-[var(--paper)]/95 backdrop-blur-md border-b border-[var(--card-border)] z-40">
                <CategoryChips />
                <FilterChips />
            </div>
            <div className="pt-4 pb-8">
                {counsellors.length === 0 ? (
                    <div className="text-center mt-12 px-8">
                        <p className="eyebrow">No matches</p>
                        <p
                            className="mt-2 font-display text-xl text-[var(--ink-soft)]"
                            style={{ fontStyle: "italic", fontVariationSettings: '"opsz" 36' }}
                        >
                            The sanctuary is quiet.
                        </p>
                        <p className="mt-1 text-sm text-[var(--ink-faint)]">
                            Try a different mental health topic or clear your filters.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="px-4 mb-3 flex items-baseline justify-between text-[var(--ink-faint)]">
                            <span className="eyebrow">Therapists & Wellbeing Guides</span>
                            <span className="font-mono text-[10px] tracking-widest nums">
                                {String(counsellors.length).padStart(2, "0")} Available
                            </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 px-3 sm:px-4">
                            {counsellors.map((c, i) => (
                                <CounsellorCard key={c._id} c={c} priority={i === 0} index={i} />
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
