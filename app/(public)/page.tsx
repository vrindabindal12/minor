import Link from "next/link";
import { ArrowRight, HeartHandshake, ShieldCheck, Sparkles, Brain, Wind, Moon, BatteryCharging, Hand } from "lucide-react";
import { isAuthenticated } from "@/lib/auth-server";
import Sigil from "@/components/Sigil";
import LegalDialog from "@/components/LegalDialog";

const MENTAL_HEALTH_PILLARS = [
    { label: "Anxiety & Panic Relief", icon: Wind, desc: "Grounding techniques & calm reassurance" },
    { label: "Reflective Tarot Spreads", icon: Sparkles, desc: "Intuitive archetype cards for personal clarity" },
    { label: "Hastha Rekha Palm Reading", icon: Hand, desc: "Palm line wisdom, vitality & inner energy balance" },
    { label: "Stress & Work Burnout", icon: BatteryCharging, desc: "Restoring energy & setting healthy boundaries" },
    { label: "Relationships & Heartbreak", icon: HeartHandshake, desc: "Navigating conflict, attachment & grief" },
    { label: "Overthinking & Clarity", icon: Brain, desc: "Untangling thought spirals with CBT & mindfulness" },
];

export default async function LandingPage() {
    const authed = await isAuthenticated();
    return (
        <section className="relative flex min-h-[calc(100dvh-64px)] flex-col px-4 sm:px-8 py-8 sm:py-12">
            <div className="relative flex flex-1 flex-col items-center justify-center text-center max-w-3xl mx-auto w-full">
                <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[58%] text-[var(--saffron)] opacity-[0.10]">
                    <Sigil size={380} weight={0.6} spin />
                </div>

                <div className="relative flex flex-col items-center">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--peacock-wash)] text-[var(--peacock)] border border-[var(--peacock-soft)]/50 text-xs font-semibold uppercase tracking-wider mb-3">
                        <ShieldCheck size={14} /> Confidential & Empathetic Sanctuary
                    </span>
                    <h1
                        className="mt-2 font-display text-4xl sm:text-5xl md:text-6xl leading-[1.08] text-[var(--ink)]"
                        style={{ fontVariationSettings: '"opsz" 80, "SOFT" 30' }}
                    >
                        Speak with a<br />
                        <span className="italic text-[var(--saffron-ink)]">caring mental health therapist</span>
                    </h1>
                    <p className="mt-4 max-w-xl text-base sm:text-lg leading-relaxed text-[var(--ink-soft)]">
                        A safe, stigma-free space for anxiety, burnout, relationship struggles, or heavy days — available over confidential voice calls & instant chat.
                    </p>

                    <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                        <Link
                            href={authed ? "/dashboard" : "/sign-up"}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[var(--saffron)] px-8 py-4 text-[var(--paper)] font-semibold shadow-[0_8px_24px_-8px_rgba(94,35,8,0.55)] transition-transform active:scale-95 hover:brightness-105 text-base"
                        >
                            {authed ? "Meet Your Therapists" : "Begin Your Session"}
                            <ArrowRight size={18} strokeWidth={2.25} />
                        </Link>
                        <Link
                            href={authed ? "/dashboard" : "/sign-in"}
                            className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 rounded-full border border-[var(--card-border-strong)] bg-[var(--vellum)] text-sm font-medium text-[var(--ink-soft)] hover:bg-[var(--paper-deep)] transition-colors"
                        >
                            {authed ? "Go to Dashboard" : "Already a member? Sign in"}
                        </Link>
                    </div>
                </div>

                <div className="rule relative my-12 w-full">
                    <span className="rule-diamond" />
                </div>

                <div className="relative w-full">
                    <p className="eyebrow text-center text-[var(--ink-faint)]">How MindHaven Supports Your Wellbeing</p>
                    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 text-left">
                        {MENTAL_HEALTH_PILLARS.map(({ label, icon: Icon, desc }) => (
                            <div
                                key={label}
                                className="rounded-2xl bg-[var(--vellum)] border border-[var(--card-border)] p-4 hover:border-[var(--saffron-soft)] transition-colors shadow-sm"
                            >
                                <div className="h-8 w-8 rounded-full bg-[var(--saffron-wash)] text-[var(--saffron)] flex items-center justify-center mb-2.5">
                                    <Icon size={16} strokeWidth={2} />
                                </div>
                                <h3 className="font-display text-base font-semibold text-[var(--ink)] leading-snug">
                                    {label}
                                </h3>
                                <p className="mt-1 text-xs text-[var(--ink-faint)] leading-relaxed">
                                    {desc}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="relative mt-10 w-full rounded-2xl border border-[var(--card-border-strong)] bg-[var(--saffron-wash)]/60 px-6 py-5 text-center">
                    <p className="eyebrow text-[var(--saffron-ink)]">Safe & Non-Judgmental</p>
                    <p
                        className="mt-1 font-display text-lg sm:text-xl italic text-[var(--saffron-ink)]"
                        style={{ fontVariationSettings: '"opsz" 24' }}
                    >
                        Every practitioner is vetted for clinical empathy, ethical care, and compassionate listening.
                    </p>
                    <p className="mt-2 text-xs text-[var(--ink-faint)]">
                        Emergency Crisis? Call India National Tele-MANAS helpline at 14416 or Vandrevala Foundation at 9999 666 555.
                    </p>
                </div>
            </div>

            <div className="relative pt-8 max-w-3xl mx-auto w-full">
                <LegalDialog />
            </div>
        </section>
    );
}
