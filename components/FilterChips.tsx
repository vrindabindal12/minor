"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FILTER_MODES } from "@/lib/constants";
import { Crown, Sparkle, SlidersHorizontal } from "lucide-react";

const ICONS = { all: SlidersHorizontal, celebrity: Crown, new: Sparkle } as const;

export default function FilterChips() {
    const params = useSearchParams();
    const active = params.get("mode") ?? "all";
    return (
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 px-3 sm:px-4 pb-3">
            {FILTER_MODES.map(({ slug, label }) => {
                const isActive = active === slug;
                const next = new URLSearchParams(params.toString());
                if (slug === "all") next.delete("mode");
                else next.set("mode", slug);
                const Icon = ICONS[slug];
                return (
                    <Link
                        key={slug}
                        href={`?${next.toString()}`}
                        scroll={false}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-all text-xs font-medium cursor-pointer shadow-xs ${
                            isActive
                                ? "border-[var(--peacock)] bg-[var(--peacock-wash)] text-[var(--peacock)] font-semibold shadow-xs"
                                : "border-[var(--card-border-strong)] bg-[var(--vellum)] text-[var(--ink-soft)] hover:border-[var(--peacock-soft)] hover:bg-[var(--paper-deep)]"
                        }`}
                    >
                        <Icon size={13} strokeWidth={isActive ? 2 : 1.6} />
                        <span className="tracking-wide">{label}</span>
                    </Link>
                );
            })}
        </div>
    );
}
