"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CATEGORIES, type CategorySlug } from "@/lib/constants";

export default function CategoryChips() {
    const params = useSearchParams();
    const active = (params.get("category") ?? "") as CategorySlug | "";
    return (
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 px-3 sm:px-4 pt-3 pb-2">
            {CATEGORIES.map(({ slug, label, icon: Icon }) => {
                const isActive = active === slug;
                const next = new URLSearchParams(params.toString());
                if (isActive) next.delete("category");
                else next.set("category", slug);
                return (
                    <Link
                        key={slug}
                        href={`?${next.toString()}`}
                        scroll={false}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-all text-xs font-medium cursor-pointer shadow-xs ${
                            isActive
                                ? "border-[var(--saffron)] bg-[var(--saffron-wash)] text-[var(--saffron-ink)] font-semibold shadow-xs"
                                : "border-[var(--card-border-strong)] bg-[var(--vellum)] text-[var(--ink-soft)] hover:border-[var(--saffron-soft)] hover:bg-[var(--paper-deep)]"
                        }`}
                    >
                        <Icon
                            size={13}
                            strokeWidth={isActive ? 2 : 1.6}
                            className={isActive ? "text-[var(--saffron)]" : "text-[var(--ink-faint)]"}
                        />
                        <span className="tracking-wide">{label}</span>
                    </Link>
                );
            })}
        </div>
    );
}
