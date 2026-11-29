"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

export type LegalKind = "about" | "terms" | "privacy";

const TITLES: Record<LegalKind, string> = {
    about: "About MindHaven",
    terms: "Terms of Service",
    privacy: "Privacy Policy",
};

const BODIES: Record<LegalKind, { heading: string; paragraphs: string[] }[]> = {
    about: [
        {
            heading: "A sanctuary for mental health and emotional healing",
            paragraphs: [
                "MindHaven is a compassionate sanctuary of verified mental health therapists, clinical psychologists, and empathetic wellbeing guides brought together in one safe place. We provide evidence-based emotional support, cognitive grounding, and compassionate human conversation — over voice or chat, in your language, whenever you need it.",
                "Every counsellor and therapist in MindHaven is vetted for empathy, clinical credentials, and ethical practice. We create a non-judgmental space where your mental wellbeing is treated with dignity.",
            ],
        },
        {
            heading: "How it works",
            paragraphs: [
                "Select a therapist whose therapeutic approach speaks to you. Begin a live voice session or open a secure text chat. Talk freely about anxiety, burnout, heartbreak, family conflict, depression, or heavy feelings. Your conversations remain confidential and safe in your private sanctuary.",
            ],
        },
        {
            heading: "Made with care",
            paragraphs: [
                "MindHaven was created to make empathetic mental health care accessible, stigma-free, and calming. If you ever need immediate crisis assistance, please reach out to national emergency lines like Tele-MANAS (14416 in India).",
            ],
        },
    ],
    terms: [
        {
            heading: "Acceptance",
            paragraphs: [
                "By creating an account or using MindHaven you agree to these terms. If you do not agree, please do not use the service.",
            ],
        },
        {
            heading: "Nature of support & crisis policy",
            paragraphs: [
                "MindHaven offers emotional wellness counselling, cognitive reframing, and therapeutic guidance. It is not an emergency crisis response unit. If you are experiencing suicidal thoughts, self-harm impulses, or severe psychiatric emergencies, please contact emergency medical services or national helplines immediately.",
            ],
        },
        {
            heading: "Your account",
            paragraphs: [
                "You are responsible for the activity on your account and for keeping your credentials secure. You agree to use MindHaven respectfully for personal wellbeing purposes.",
            ],
        },
        {
            heading: "Payments and refunds",
            paragraphs: [
                "Therapy and counselling sessions are charged transparently as displayed. Refunds for technical connection failures are processed promptly.",
            ],
        },
        {
            heading: "Content and conduct",
            paragraphs: [
                "We uphold zero tolerance for harassment, hate speech, or abuse towards therapists and counsellors. We may suspend accounts that violate safety protocols.",
            ],
        },
        {
            heading: "Changes",
            paragraphs: [
                "We may update these terms as our services develop. Material changes will be clearly announced inside the app.",
            ],
        },
    ],
    privacy: [
        {
            heading: "What we collect",
            paragraphs: [
                "We collect your name or preferred moniker, email, age context if provided, session notes and chat/call transcripts saved for your personal reflection, and necessary security metadata.",
            ],
        },
        {
            heading: "Why we collect it",
            paragraphs: [
                "Your information helps your counsellor understand your background and maintain therapeutic continuity. Your transcripts allow you to revisit comforting takeaways and coping tools. We never sell your personal or health data.",
            ],
        },
        {
            heading: "Confidentiality & access",
            paragraphs: [
                "Your therapy sessions are strictly private between you and your practitioner. Data is encrypted in transit and at rest.",
            ],
        },
        {
            heading: "Where it lives",
            paragraphs: [
                "Data is stored on secure cloud infrastructure protected by industry-standard encryption protocols.",
            ],
        },
        {
            heading: "Your rights",
            paragraphs: [
                "You can export your transcripts or delete your account and personal history at any time from your settings.",
            ],
        },
        {
            heading: "Contact",
            paragraphs: [
                "For privacy queries or data requests, contact us at privacy@mindhaven.app.",
            ],
        },
    ],
};

export function LegalContent({ kind }: { kind: LegalKind }) {
    return (
        <article className="space-y-6 text-[var(--ink-soft)]">
            {BODIES[kind].map((section, i) => (
                <section key={i}>
                    <h3
                        className="font-display text-lg text-[var(--ink)]"
                        style={{ fontVariationSettings: '"opsz" 24, "SOFT" 30' }}
                    >
                        {section.heading}
                    </h3>
                    {section.paragraphs.map((p, j) => (
                        <p key={j} className="mt-2 text-sm leading-relaxed">
                            {p}
                        </p>
                    ))}
                </section>
            ))}
        </article>
    );
}

export default function LegalDialog() {
    const [kind, setKind] = useState<LegalKind | null>(null);

    useEffect(() => {
        if (!kind) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setKind(null);
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [kind]);

    return (
        <>
            <nav className="flex items-center justify-center gap-2 text-[11px] tracking-widest uppercase text-[var(--ink-mute)]">
                <LegalButton onClick={() => setKind("about")}>About</LegalButton>
                <span>·</span>
                <LegalButton onClick={() => setKind("terms")}>Terms</LegalButton>
                <span>·</span>
                <LegalButton onClick={() => setKind("privacy")}>Privacy</LegalButton>
            </nav>

            {kind && (
                <div
                    className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#1b1612]/55 backdrop-blur-sm"
                    onClick={() => setKind(null)}
                >
                    <div
                        className="relative w-full max-w-[480px] max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[var(--paper)] border border-[var(--card-border-strong)] shadow-[0_-12px_40px_-12px_rgba(94,35,8,0.35)] sm:shadow-[0_20px_60px_-20px_rgba(94,35,8,0.45)]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="sticky top-0 flex items-center justify-between px-5 pt-4 pb-3 bg-[var(--paper)]/95 backdrop-blur rounded-t-3xl border-b border-[var(--card-border)]">
                            <div className="flex flex-col leading-none">
                                <span className="eyebrow">Tara</span>
                                <h2
                                    className="mt-1 font-display text-xl text-[var(--ink)]"
                                    style={{ fontVariationSettings: '"opsz" 36, "SOFT" 30' }}
                                >
                                    {TITLES[kind]}
                                </h2>
                            </div>
                            <button
                                onClick={() => setKind(null)}
                                aria-label="Close"
                                className="grid h-9 w-9 place-items-center rounded-full text-[var(--ink-faint)] hover:bg-[var(--paper-deep)] transition-colors"
                            >
                                <X size={18} strokeWidth={2} />
                            </button>
                        </div>

                        <div className="overflow-y-auto px-5 py-5">
                            <LegalContent kind={kind} />
                            <p className="mt-8 text-[11px] tracking-widest uppercase text-[var(--ink-mute)] text-center">
                                Last updated · May 2026
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

function LegalButton({
    children,
    onClick,
}: {
    children: React.ReactNode;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="hover:text-[var(--ink-faint)] transition-colors"
        >
            {children}
        </button>
    );
}
