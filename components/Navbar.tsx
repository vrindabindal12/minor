import Link from "next/link";
import Image from "next/image";
import { Video } from "lucide-react";

export default function Navbar() {
    return (
        <header className="fixed top-0 left-0 right-0 w-full bg-[var(--paper)]/90 backdrop-blur-md border-b border-[var(--card-border)] z-50">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between py-3">
                <Link href="/" className="flex items-center gap-2.5 text-[var(--ink)]">
                    <Image
                        src="/logo.png"
                        alt="MindHaven"
                        width={28}
                        height={28}
                        priority
                        className="h-7 w-7 rounded-md object-contain"
                    />
                    <span
                        className="font-display text-xl tracking-tight text-[var(--ink)]"
                        style={{ fontVariationSettings: '"opsz" 36, "SOFT" 60' }}
                    >
                        mindhaven
                    </span>
                    <span className="hidden sm:inline-block text-[11px] font-medium tracking-wide text-[var(--peacock)] bg-[var(--peacock-wash)] px-2 py-0.5 rounded-full border border-[var(--peacock-soft)]/50">
                        Mental Wellbeing
                    </span>
                </Link>
                <div className="flex items-center gap-2 sm:gap-3">
                    <Link
                        href="/dashboard/connect"
                        className="text-xs font-medium px-3 py-1.5 rounded-full border border-[var(--card-border-strong)] bg-[var(--vellum)] text-[var(--ink-soft)] hover:bg-[var(--paper-deep)] transition-all flex items-center gap-1.5 shadow-xs"
                    >
                        <Video size={13} className="text-[var(--saffron)]" />
                        <span>Kindred 1:1</span>
                    </Link>
                    <Link
                        href="/dashboard"
                        className="text-xs font-semibold px-3.5 py-1.5 rounded-full bg-[var(--saffron)] text-[var(--paper)] hover:brightness-105 transition-all shadow-sm"
                    >
                        Enter Sanctuary
                    </Link>
                </div>
            </div>
        </header>
    );
}
