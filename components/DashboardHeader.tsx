import Link from "next/link";
import { Video } from "lucide-react";
import { fetchAuthQuery } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";
import UserMenu from "./UserMenu";
import HeaderSearch from "./HeaderSearch";
import Sigil from "./Sigil";

export default async function DashboardHeader() {
    // Prefer the profile's displayName (user-editable) over the auth user's
    // name (set once at signup, never changes).
    const [profile, authUser] = await Promise.all([
        fetchAuthQuery(api.user.getProfile, {}),
        fetchAuthQuery(api.auth.getCurrentUser),
    ]);
    const name = profile?.displayName ?? authUser?.name ?? "friend";
    const firstName = name.split(" ")[0] || "friend";
    const initial = (firstName[0] ?? "U").toUpperCase();
    return (
        <header className="fixed top-0 left-0 right-0 w-full bg-[var(--paper)]/90 backdrop-blur-md border-b border-[var(--card-border)] z-50">
            <div className="max-w-4xl lg:max-w-5xl mx-auto px-4 sm:px-6 flex items-center gap-3 py-3">
                <UserMenu initial={initial} />
                <div className="flex flex-col leading-none min-w-0">
                    <span className="eyebrow text-[var(--ink-faint)]">Welcome to MindHaven</span>
                    <span
                        className="font-display text-xl text-[var(--ink)] truncate"
                        style={{ fontVariationSettings: '"opsz" 36, "SOFT" 60' }}
                    >
                        {firstName}
                    </span>
                </div>
                <div className="ml-auto flex items-center gap-2.5">
                    <Link
                        href="/dashboard/connect"
                        className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--card-border-strong)] bg-[var(--vellum)] text-xs font-medium text-[var(--ink-soft)] hover:border-[var(--saffron-soft)] hover:bg-[var(--paper-deep)] transition-all shadow-xs"
                    >
                        <Video size={13} className="text-[var(--saffron)]" />
                        <span>Kindred 1:1 Video</span>
                    </Link>
                    <HeaderSearch />
                    <Sigil
                        size={28}
                        accent="var(--saffron)"
                        className="text-[var(--saffron)] opacity-70 shrink-0"
                        spin
                    />
                </div>
            </div>
        </header>
    );
}
