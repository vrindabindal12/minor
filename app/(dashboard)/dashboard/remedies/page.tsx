"use client";

import { useState } from "react";
import { Sparkles, RefreshCw, Hand, Wind, ShieldCheck, Heart, Compass, Eye, Moon, Sun } from "lucide-react";
import Sigil from "@/components/Sigil";

type TabMode = "tarot" | "palm" | "grounding";

type TarotCard = {
    number: string;
    name: string;
    archetype: string;
    theme: string;
    reflection: string;
    affirmation: string;
    journalPrompt: string;
};

const TAROT_CARDS: TarotCard[] = [
    {
        number: "XVII",
        name: "The Star",
        archetype: "Hope & Emotional Renewal",
        theme: "Healing After the Storm",
        reflection: "The Star arrives when the tempest has settled. It reminds you that stress and exhaustion cannot extinguish your inner light. You are in a quiet phase of emotional restoration.",
        affirmation: "I have faith in my quiet healing. Even when the night feels heavy, my guiding light remains.",
        journalPrompt: "What is one small, gentle hope you can hold on to for yourself today?",
    },
    {
        number: "XIX",
        name: "The Sun",
        archetype: "Vitality, Joy & Clarity",
        theme: "Unapologetic Wholeness",
        reflection: "The Sun illuminates what is genuine and alive within you. It invites you to release guilt, step out of anxiety's shadow, and welcome warmth into your daily moments.",
        affirmation: "I welcome peace, vitality, and joy into my life without needing to apologize for feeling well.",
        journalPrompt: "What brought a momentary spark of genuine warmth or comfort to you recently?",
    },
    {
        number: "VIII",
        name: "Strength",
        archetype: "Gentle Courage & Compassion",
        theme: "Patience Over Force",
        reflection: "True strength is never about forcing yourself to 'be tough' or silencing your pain. It is about stroking the anxious lion inside you with tender, unconditional patience.",
        affirmation: "My strength is gentle. I don't have to conquer everything today — being kind to myself is enough.",
        journalPrompt: "Where in your life can you replace harsh self-criticism with soft compassion?",
    },
    {
        number: "III",
        name: "The Empress",
        archetype: "Nourishment & Abundance",
        theme: "Rest, Senses & Self-Care",
        reflection: "The Empress invites you to tend to your senses: soft blankets, nourishing meals, slow breaths, and unconditional rest. You do not need to produce work to deserve peace.",
        affirmation: "I deserve rest, beauty, and gentleness simply because I exist.",
        journalPrompt: "How can you nurture your body and mind before sleep tonight?",
    },
    {
        number: "IX",
        name: "The Hermit",
        archetype: "Inner Wisdom & Soul Reflection",
        theme: "Sacred Solitude",
        reflection: "Stepping back from social noise and external expectations is not loneliness; it is sacred retreat. In unhurried silence, you reconnect with your deepest truths.",
        affirmation: "In the quiet stillness of my own company, I find the clarity I have been searching for outside.",
        journalPrompt: "What is one truth that becomes clear when you quiet other people's opinions?",
    },
    {
        number: "X",
        name: "Wheel of Fortune",
        archetype: "Cycles & Emotional Resilience",
        theme: "Seasonal Shifts",
        reflection: "Life moves in seasons. Low energy and difficult days are not permanent punishments — they are the turning wheel making space for your next renewal.",
        affirmation: "This phase is seasonal. I breathe through life's turns with trust in my quiet resilience.",
        journalPrompt: "What difficult phase did you survive in the past that proved your inner endurance?",
    },
    {
        number: "II",
        name: "The High Priestess",
        archetype: "Intuition & Still Waters",
        theme: "Trusting Your Inner Knowing",
        reflection: "Beyond anxious overthinking lies your quiet, intuitive knowing. Stop interrogating your mind with 'what-ifs' and listen to the soft whisper in your heart.",
        affirmation: "My intuition knows the way forward, even when my anxious mind is second-guessing.",
        journalPrompt: "What is your deep gut instinct telling you about the situation on your mind?",
    },
    {
        number: "XIV",
        name: "Temperance",
        archetype: "Balance & Harmonious Flow",
        theme: "Moderation & Emotional Pacing",
        reflection: "Temperance blends opposite energies into calm equilibrium. It reminds you to stop oscillating between extremes of overworking and burnout crash.",
        affirmation: "I cultivate balance in my energy. I do not have to live at the extremes.",
        journalPrompt: "Where have you been over-extending yourself? How can you pull your energy back?",
    },
];

type PalmLine = {
    sanskrit: string;
    english: string;
    zone: string;
    guidance: string;
    readingTypes: { style: string; meaning: string }[];
    selfCheck: string;
};

const PALM_LINES: PalmLine[] = [
    {
        sanskrit: "Hridaya Rekha",
        english: "Heart Line — Emotional Capacity & Attachment",
        zone: "Runs horizontally across the upper palm below your fingers.",
        guidance: "Reflects how you express affection, handle heartbreak, and balance empathy with healthy boundaries.",
        readingTypes: [
            {
                style: "Deep & Gently Curved toward Index Finger",
                meaning: "Warm, highly empathetic, and naturally loving. You feel deeply for others; be mindful not to absorb emotions that aren't yours.",
            },
            {
                style: "Straight across toward Middle Finger",
                meaning: "Pragmatic, reserved with emotional vulnerability, and deeply loyal. You express love through actions rather than words.",
            },
        ],
        selfCheck: "Look at your dominant hand's top line. Notice whether it curves upward or stays straight. Are you giving yourself the same kindness you extend to others?",
    },
    {
        sanskrit: "Mastaka Rekha",
        english: "Head Line — Mental Focus & Overthinking",
        zone: "Runs through the middle of the palm, between heart line and life line.",
        guidance: "Reflects thought processing, concentration, imaginative depth, and how you cope when anxious thoughts spiral.",
        readingTypes: [
            {
                style: "Long & Sloping toward the lower palm (Moon Mount)",
                meaning: "Highly imaginative, intuitive, creative, but prone to nighttime overthinking and hypothetical anxiety spirals.",
            },
            {
                style: "Straight & Horizontal across the palm",
                meaning: "Logical, structured thinker. Excels at breaking big problems into actionable steps. Needs to avoid cognitive rigidity.",
            },
        ],
        selfCheck: "Follow your middle palm line. If it slopes downward, your mind naturally constructs vivid scenarios — anchor in real physical sensations when worries strike.",
    },
    {
        sanskrit: "Jeevana Rekha",
        english: "Life Line — Vitality, Energy & Nervous System",
        zone: "Curves around the base of your thumb (Mount of Venus).",
        guidance: "Does NOT dictate how long you live, but reveals your natural vitality, recovery capacity, and physical nervous system endurance.",
        readingTypes: [
            {
                style: "Wide, Generous Arc into the palm",
                meaning: "High enthusiasm, resilient energy, and strong bounce-back capacity. Thrives on purposeful movement and active social connection.",
            },
            {
                style: "Close Arc hugging the thumb closely",
                meaning: "More sensitive nervous system. Easily overwhelmed by loud environments or non-stop work. Requires dedicated quiet downtime to recharge.",
            },
        ],
        selfCheck: "Notice how wide your life line sweeps around your thumb. Honor your body's genuine battery level rather than pushing through burnout.",
    },
    {
        sanskrit: "Bhagya Rekha",
        english: "Fate / Saturn Line — Career Trajectory & Purpose",
        zone: "Runs vertically up the palm from the wrist toward the middle finger.",
        guidance: "Reflects your sense of purpose, feeling of life direction, and relationship with responsibility and life transitions.",
        readingTypes: [
            {
                style: "Deep & Continuous Line",
                meaning: "Strong clarity of purpose, disciplined focus, and consistent personal drive throughout your journey.",
            },
            {
                style: "Faint, Broken or Shifting Line",
                meaning: "A natural season of exploration, reinvention, or transition. Changing paths is not failure — it is alignment with who you are becoming.",
            },
        ],
        selfCheck: "If your fate line is faint or broken, remember: palm lines adapt and shift over years as you make conscious choices. You hold the pen.",
    },
];

type WellbeingPractice = {
    name: string;
    category: string;
    theme: string;
    exercise: string;
    affirmation: string;
    journalPrompt: string;
};

const PRACTICES: WellbeingPractice[] = [
    {
        name: "4-7-8 Nervous System Reset",
        category: "BREATH & ANXIETY",
        theme: "Parasympathetic Calming",
        exercise: "Inhale quietly through your nose for 4 counts. Gently hold your breath for 7 counts. Exhale completely through your mouth with a soft whoosh for 8 counts. Repeat this cycle 3 times.",
        affirmation: "My breath is an anchor. With each slow exhale, my body releases what it does not need.",
        journalPrompt: "Where in your body are you holding tension right now (jaw, shoulders, stomach)? What happens when you soften that area?",
    },
    {
        name: "5-4-3-2-1 Sensory Grounding",
        category: "OVERTHINKING & PANIC",
        theme: "Present Moment Awareness",
        exercise: "Look around you right now: Notice 5 things you can see, 4 things you can physically touch, 3 sounds you can hear, 2 scents you can notice, and 1 positive thing about yourself.",
        affirmation: "I gently pull my attention back from future worries into the safety of this present room.",
        journalPrompt: "What is one comforting physical sensation you can feel right now (feet on floor, warmth of clothes)?",
    },
    {
        name: "Cognitive Thought Defusion",
        category: "CBT TOOLKIT",
        theme: "Unhooking from Spirals",
        exercise: "Take the worry that is loudest in your head and reframe it: instead of 'Everything will go wrong', mentally say 'I am noticing the thought that everything will go wrong'. Thoughts are mental events, not absolute facts.",
        affirmation: "Thoughts are just clouds passing through my sky. I do not have to believe every anxious story my mind invents.",
        journalPrompt: "Is this thought 100% true right now, or is it anxiety trying to protect me from the unknown?",
    },
    {
        name: "The Self-Compassion Break",
        category: "EMOTIONAL HEALING",
        theme: "Gentleness Over Self-Criticism",
        exercise: "Place one hand over your heart or wrap your arms around yourself. Acknowledge: 'This is a moment of suffering or stress. Struggling is part of being human. May I be kind to myself in this moment.'",
        affirmation: "I do not need to earn rest or kindness. I treat myself with the same gentle warmth I would give a dear friend.",
        journalPrompt: "What would the most loving, compassionate person in the world tell you about your current situation?",
    },
];

export default function RemediesTarotPalmPage() {
    const [activeTab, setActiveTab] = useState<TabMode>("tarot");
    const [tarotIndex, setTarotIndex] = useState(0);
    const [palmIndex, setPalmIndex] = useState(0);
    const [practiceIndex, setPracticeIndex] = useState(0);
    const [animating, setAnimating] = useState(false);

    const tarotCard = TAROT_CARDS[tarotIndex];
    const palmLine = PALM_LINES[palmIndex];
    const practice = PRACTICES[practiceIndex];

    const drawNextTarot = () => {
        if (animating) return;
        setAnimating(true);
        setTimeout(() => {
            setTarotIndex((prev) => (prev + 1) % TAROT_CARDS.length);
            setAnimating(false);
        }, 250);
    };

    const drawNextGrounding = () => {
        if (animating) return;
        setAnimating(true);
        setTimeout(() => {
            setPracticeIndex((prev) => (prev + 1) % PRACTICES.length);
            setAnimating(false);
        }, 250);
    };

    return (
        <div className="min-h-screen px-4 pt-4 pb-28 max-w-2xl mx-auto w-full">
            {/* Header */}
            <div className="text-center pt-2 pb-5">
                <p className="eyebrow text-[var(--peacock)] flex items-center justify-center gap-1.5">
                    <Sparkles size={14} className="text-[var(--saffron)]" />
                    <span>MindHaven Sanctuary</span>
                </p>
                <h1
                    className="font-display text-2xl sm:text-3xl text-[var(--ink)] mt-1"
                    style={{ fontVariationSettings: '"opsz" 48, "SOFT" 40' }}
                >
                    Tarot, Palmistry & Grounding
                </h1>
                <p className="text-xs sm:text-sm text-[var(--ink-soft)] mt-1.5 max-w-lg mx-auto leading-relaxed">
                    Archetype card wisdom, Hastha Rekha palm reflection, and evidence-based mental wellbeing exercises.
                </p>

                {/* Tab selector */}
                <div className="mt-5 flex items-center justify-center gap-1 sm:gap-2 p-1 rounded-full bg-[var(--vellum)] border border-[var(--card-border-strong)] max-w-md mx-auto shadow-sm">
                    <button
                        onClick={() => setActiveTab("tarot")}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs sm:text-sm font-medium transition-all ${activeTab === "tarot"
                            ? "bg-[var(--saffron)] text-[var(--paper)] shadow"
                            : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                            }`}
                    >
                        <Sparkles size={14} />
                        <span>Daily Tarot</span>
                    </button>
                    <button
                        onClick={() => setActiveTab("palm")}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs sm:text-sm font-medium transition-all ${activeTab === "palm"
                            ? "bg-[var(--saffron)] text-[var(--paper)] shadow"
                            : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                            }`}
                    >
                        <Hand size={14} />
                        <span>Palm Reading</span>
                    </button>
                    <button
                        onClick={() => setActiveTab("grounding")}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs sm:text-sm font-medium transition-all ${activeTab === "grounding"
                            ? "bg-[var(--saffron)] text-[var(--paper)] shadow"
                            : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                            }`}
                    >
                        <Wind size={14} />
                        <span>Grounding</span>
                    </button>
                </div>
            </div>

            {/* TAB 1: DAILY TAROT CARD */}
            {activeTab === "tarot" && (
                <div
                    className={`relative rounded-3xl border-2 border-[var(--card-border-strong)] bg-gradient-to-b from-[var(--paper)] to-[var(--vellum)] p-5 sm:p-7 shadow-xl transition-all duration-300 ${animating ? "scale-95 opacity-50" : "scale-100 opacity-100"
                        }`}
                >
                    {/* Background Sigil */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[var(--saffron)] opacity-[0.06]">
                        <Sigil size={280} weight={0.8} />
                    </div>

                    <div className="relative flex items-center justify-between border-b border-[var(--card-border)] pb-3">
                        <span className="font-mono text-xs tracking-widest text-[var(--saffron-ink)] font-bold">
                            MAJOR ARCANA {tarotCard.number}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--saffron-wash)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--saffron)] border border-[var(--saffron-soft)]">
                            <Sparkles size={11} />
                            {tarotCard.theme}
                        </span>
                    </div>

                    <div className="relative text-center my-6">
                        <div className="mx-auto my-2 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--saffron-wash)] border-2 border-[var(--card-border-strong)] text-[var(--saffron)] shadow-md">
                            <Sun size={30} strokeWidth={1.8} />
                        </div>
                        <h2
                            className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink)] mt-2"
                            style={{ fontVariationSettings: '"opsz" 48' }}
                        >
                            {tarotCard.name}
                        </h2>
                        <p className="text-xs uppercase tracking-wider font-mono text-[var(--ink-mute)] mt-1">
                            {tarotCard.archetype}
                        </p>
                    </div>

                    {/* Reflection */}
                    <div className="relative rounded-2xl bg-[var(--vellum)]/90 border border-[var(--card-border)] p-4 my-3.5 shadow-sm">
                        <p className="text-xs font-semibold text-[var(--ink)] mb-1 flex items-center gap-1.5">
                            <Eye size={13} className="text-[var(--saffron)]" />
                            <span>Archetypal Guidance</span>
                        </p>
                        <p className="text-[13px] sm:text-sm leading-relaxed text-[var(--ink-soft)] font-sans">
                            {tarotCard.reflection}
                        </p>
                    </div>

                    {/* Affirmation */}
                    <div className="relative rounded-2xl bg-[var(--saffron-wash)]/70 border border-[var(--saffron-soft)]/60 p-4 my-3.5">
                        <p className="eyebrow text-[var(--saffron-ink)] text-[10px]">Gentle Affirmation</p>
                        <p className="text-xs sm:text-sm font-medium text-[var(--ink)] mt-1 italic font-display">
                            &ldquo;{tarotCard.affirmation}&rdquo;
                        </p>
                    </div>

                    {/* Journal Prompt */}
                    <div className="relative rounded-2xl bg-[var(--paper)] border border-[var(--card-border)] p-4 mt-3.5 shadow-sm">
                        <p className="text-[10px] uppercase font-mono tracking-wider text-[var(--ink-mute)]">
                            Reflective Inquiry
                        </p>
                        <p className="text-xs sm:text-sm text-[var(--ink-soft)] mt-1 leading-relaxed">
                            {tarotCard.journalPrompt}
                        </p>
                    </div>

                    {/* Action button */}
                    <button
                        onClick={drawNextTarot}
                        disabled={animating}
                        className="mt-6 w-full flex items-center justify-center gap-2 rounded-full bg-[var(--saffron)] text-[var(--paper)] py-3 text-xs sm:text-sm font-semibold shadow-md active:scale-95 transition-transform hover:brightness-105 cursor-pointer"
                    >
                        <RefreshCw size={14} className={animating ? "animate-spin" : ""} />
                        <span>Draw Another Tarot Card</span>
                    </button>
                </div>
            )}

            {/* TAB 2: PALM READING & HASTHA REKHA */}
            {activeTab === "palm" && (
                <div className="space-y-4">
                    {/* Selector of lines */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {PALM_LINES.map((line, idx) => (
                            <button
                                key={line.sanskrit}
                                onClick={() => setPalmIndex(idx)}
                                className={`p-2.5 rounded-xl border text-left transition-all ${palmIndex === idx
                                    ? "bg-[var(--vellum)] border-[var(--saffron)] shadow-sm"
                                    : "bg-[var(--paper)] border-[var(--card-border)] hover:border-[var(--card-border-strong)]"
                                    }`}
                            >
                                <p className="text-[10px] uppercase font-mono text-[var(--saffron)] font-semibold">
                                    {line.sanskrit}
                                </p>
                                <p className="text-xs font-semibold text-[var(--ink)] truncate mt-0.5">
                                    {line.english.split("—")[0].trim()}
                                </p>
                            </button>
                        ))}
                    </div>

                    {/* Line details card */}
                    <div className="relative rounded-3xl border-2 border-[var(--card-border-strong)] bg-gradient-to-b from-[var(--paper)] to-[var(--vellum)] p-5 sm:p-7 shadow-xl">
                        <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
                            <div>
                                <span className="font-mono text-xs tracking-widest text-[var(--saffron-ink)] font-bold">
                                    HASTHA REKHA
                                </span>
                                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink)] mt-0.5">
                                    {palmLine.sanskrit}
                                </h2>
                            </div>
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--peacock-wash)] text-[var(--peacock)] border border-[var(--peacock-soft)]">
                                <Hand size={24} />
                            </span>
                        </div>

                        <p className="text-xs sm:text-sm font-medium text-[var(--peacock)] mt-3">
                            {palmLine.english}
                        </p>

                        <p className="text-xs text-[var(--ink-mute)] font-mono mt-1 bg-[var(--vellum)] p-2.5 rounded-xl border border-[var(--card-border)]">
                            📍 {palmLine.zone}
                        </p>

                        <div className="mt-4 space-y-3">
                            <p className="text-xs sm:text-sm text-[var(--ink)] leading-relaxed">
                                {palmLine.guidance}
                            </p>

                            <div className="space-y-2 mt-3">
                                {palmLine.readingTypes.map((type, tIdx) => (
                                    <div
                                        key={tIdx}
                                        className="rounded-2xl bg-[var(--paper)] border border-[var(--card-border)] p-3.5 shadow-sm"
                                    >
                                        <p className="text-xs font-semibold text-[var(--saffron-ink)]">
                                            {type.style}
                                        </p>
                                        <p className="text-[12px] sm:text-xs text-[var(--ink-soft)] mt-1 leading-relaxed">
                                            {type.meaning}
                                        </p>
                                    </div>
                                ))}
                            </div>

                            {/* Self check prompt */}
                            <div className="rounded-2xl bg-[var(--peacock-wash)]/70 border border-[var(--peacock-soft)]/50 p-4 mt-4">
                                <p className="text-[10px] font-mono uppercase tracking-wider text-[var(--peacock)] font-bold">
                                    Mindful Palm Inspection
                                </p>
                                <p className="text-xs sm:text-sm text-[var(--ink)] mt-1 leading-relaxed">
                                    {palmLine.selfCheck}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: MINDFUL GROUNDING */}
            {activeTab === "grounding" && (
                <div
                    className={`relative rounded-3xl border-2 border-[var(--card-border-strong)] bg-gradient-to-b from-[var(--paper)] to-[var(--vellum)] p-5 sm:p-7 shadow-xl transition-all duration-300 ${animating ? "scale-95 opacity-50" : "scale-100 opacity-100"
                        }`}
                >
                    <div className="relative flex items-center justify-between border-b border-[var(--card-border)] pb-3">
                        <span className="font-mono text-xs tracking-widest text-[var(--ink-mute)]">
                            {practice.category}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--peacock-wash)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--peacock)] border border-[var(--peacock-soft)]/40">
                            <Wind size={11} />
                            {practice.theme}
                        </span>
                    </div>

                    <div className="relative text-center my-6">
                        <div className="mx-auto my-2 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--saffron-wash)] border border-[var(--card-border-strong)] text-[var(--saffron)] shadow-sm">
                            <Wind size={26} strokeWidth={1.8} />
                        </div>
                        <h2
                            className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink)] mt-2"
                            style={{ fontVariationSettings: '"opsz" 48' }}
                        >
                            {practice.name}
                        </h2>
                    </div>

                    <div className="relative rounded-2xl bg-[var(--vellum)]/90 border border-[var(--card-border)] p-4 my-3.5 shadow-sm">
                        <p className="text-xs font-semibold text-[var(--ink)] mb-1.5 flex items-center gap-1.5">
                            <Wind size={13} className="text-[var(--saffron)]" />
                            <span>Micro-Practice</span>
                        </p>
                        <p className="text-[13px] sm:text-sm leading-relaxed text-[var(--ink-soft)] font-sans">
                            {practice.exercise}
                        </p>
                    </div>

                    <div className="relative rounded-2xl bg-[var(--saffron-wash)]/70 border border-[var(--saffron-soft)]/60 p-4 my-3.5">
                        <p className="eyebrow text-[var(--saffron-ink)] text-[10px]">Gentle Reframing</p>
                        <p className="text-xs sm:text-sm font-medium text-[var(--ink)] mt-1 italic font-display">
                            &ldquo;{practice.affirmation}&rdquo;
                        </p>
                    </div>

                    <div className="relative rounded-2xl bg-[var(--paper)] border border-[var(--card-border)] p-4 mt-3.5 shadow-sm">
                        <p className="text-[10px] uppercase font-mono tracking-wider text-[var(--ink-mute)]">
                            Self-Compassion Inquiry
                        </p>
                        <p className="text-xs sm:text-sm text-[var(--ink-soft)] mt-1 leading-relaxed">
                            {practice.journalPrompt}
                        </p>
                    </div>

                    <button
                        onClick={drawNextGrounding}
                        disabled={animating}
                        className="mt-6 w-full flex items-center justify-center gap-2 rounded-full bg-[var(--saffron)] text-[var(--paper)] py-3 text-xs sm:text-sm font-semibold shadow-md active:scale-95 transition-transform hover:brightness-105 cursor-pointer"
                    >
                        <RefreshCw size={14} className={animating ? "animate-spin" : ""} />
                        <span>Try Another Grounding Exercise</span>
                    </button>
                </div>
            )}

            {/* Sanctuary Assurance Footer */}
            <div className="mt-8 rounded-2xl border border-[var(--card-border)] bg-[var(--vellum)]/60 p-4 text-center">
                <p className="text-xs text-[var(--ink-mute)] flex items-center justify-center gap-1.5">
                    <ShieldCheck size={14} className="text-[var(--peacock)]" />
                    <span>MindHaven · Holistic Emotional Sanctuary</span>
                </p>
                <p className="text-[11px] text-[var(--ink-faint)] mt-1">
                    Confidential & supportive. In acute crisis? Reach Tele-MANAS (14416) or Vandrevala (9999 666 555) 24x7.
                </p>
            </div>
        </div>
    );
}
