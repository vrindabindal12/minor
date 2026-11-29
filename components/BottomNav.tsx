"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Users, MessageSquare, Phone, Video, Sparkles } from "lucide-react";

const TABS = [
    { href: "/dashboard", label: "Therapists", Icon: Home },
    { href: "/dashboard/community", label: "Circles", Icon: Users },
    { href: "/dashboard/chat", label: "Chat", Icon: MessageSquare },
    { href: "/dashboard/call", label: "Voice Call", Icon: Phone },
    { href: "/dashboard/connect", label: "Kindred", Icon: Video },
    { href: "/dashboard/remedies", label: "Tarot & Palm", Icon: Sparkles },
];

export default function BottomNav() {
    const pathname = usePathname();
    return (
        <nav className="fixed bottom-0 sm:bottom-4 left-1/2 -translate-x-1/2 w-full sm:w-auto sm:min-w-[520px] max-w-[620px] bg-[var(--vellum)]/95 backdrop-blur-md border border-[var(--card-border-strong)] sm:rounded-full flex justify-around px-1 sm:px-5 pt-2 pb-2.5 sm:py-2 z-50 shadow-lg">
            {TABS.map(({ href, label, Icon }) => {
                const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
                return (
                    <Link
                        key={href}
                        href={href}
                        className="relative flex flex-col items-center gap-1 px-1.5 sm:px-2.5 py-1"
                    >
                        {active && (
                            <span className="absolute -top-2 left-1/2 -translate-x-1/2 h-1 w-1 rotate-45 bg-[var(--saffron)]" />
                        )}
                        <Icon
                            size={20}
                            strokeWidth={active ? 2 : 1.5}
                            className={active ? "text-[var(--saffron)]" : "text-[var(--ink-faint)]"}
                        />
                        <span
                            className={
                                active
                                    ? "font-display text-[11px] text-[var(--ink)] tracking-wide"
                                    : "text-[10px] text-[var(--ink-faint)] tracking-wide uppercase"
                            }
                            style={active ? { fontVariationSettings: '"opsz" 14, "SOFT" 60', fontStyle: "italic" } : undefined}
                        >
                            {label}
                        </span>
                    </Link>
                );
            })}
        </nav>
    );
}
