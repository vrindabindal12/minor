"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
    Users, Heart, MessageSquare, ShieldCheck, Sparkles, Brain, Moon,
    Compass, Wind, Send, Flag, AlertCircle, X, ChevronDown, ChevronUp,
    Lock, Check, RefreshCw, PhoneCall, Filter, MessageCircleHeart
} from "lucide-react";
import Sigil from "@/components/Sigil";
import { generatePseudonym, screenContent, CRISIS_HELPLINES } from "@/lib/community-utils";

// Map circle icon names to Lucide icons
const CIRCLE_ICONS: Record<string, React.ElementType> = {
    Brain,
    Moon,
    Compass,
    Heart,
    Wind,
    Sparkles,
};

function formatRelativeTime(timestamp: number): string {
    const diff = Math.max(0, Date.now() - timestamp);
    const secs = Math.floor(diff / 1000);
    if (secs < 60) return "Just now";
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}

// Deterministic gentle pastel badge color from name
function getAvatarBadgeColor(name: string) {
    const colors = [
        "bg-[var(--saffron-wash)] text-[var(--saffron-ink)] border-[var(--saffron-soft)]",
        "bg-[var(--peacock-wash)] text-[var(--peacock)] border-[var(--peacock-soft)]",
        "bg-[#ebdcc9] text-[#4a3424] border-[#d2b89d]",
        "bg-[#e0e8df] text-[#2c4f34] border-[#b5cbb9]",
        "bg-[#e8e2f0] text-[#3f2e5b] border-[#c7bcd8]",
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    const idx = Math.abs(hash) % colors.length;
    return colors[idx];
}

export default function CommunityClient() {
    // 1. Data queries
    const circles = useQuery(api.community.getCircles) || [];
    const [selectedCircleId, setSelectedCircleId] = useState<Id<"circles"> | undefined>(undefined);
    const [sortMode, setSortMode] = useState<"recent" | "popular">("recent");

    const posts = useQuery(api.community.getPosts, {
        circleId: selectedCircleId,
        sort: sortMode,
        limit: 40,
    });

    // 2. Mutations
    const createPostMutation = useMutation(api.community.createPost);
    const toggleLikeMutation = useMutation(api.community.toggleLike);
    const addCommentMutation = useMutation(api.community.addComment);
    const reportTargetMutation = useMutation(api.community.reportTarget);
    const ensureCirclesMutation = useMutation(api.community.ensureCircles);
    const seedCommunityDataMutation = useMutation(api.community.seedCommunityData);

    // Automatically seed circles & initial peer discussions if empty
    useEffect(() => {
        if (posts !== undefined && posts.length === 0 && selectedCircleId === undefined) {
            seedCommunityDataMutation({}).catch(() => {});
        }
    }, [posts, selectedCircleId, seedCommunityDataMutation]);

    // 3. Post composer state
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [composerCircleId, setComposerCircleId] = useState<Id<"circles"> | undefined>(undefined);
    const [isAnonymous, setIsAnonymous] = useState(true);
    const [previewPseudonym, setPreviewPseudonym] = useState(() => generatePseudonym());
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [composerError, setComposerError] = useState<string | null>(null);
    const [composerSuccess, setComposerSuccess] = useState<string | null>(null);
    const [helplineAlert, setHelplineAlert] = useState<{ message: string; helplines: typeof CRISIS_HELPLINES } | null>(null);

    // 4. Expanded comments state
    const [expandedPostId, setExpandedPostId] = useState<Id<"communityPosts"> | null>(null);

    // 5. Report modal state
    const [reportModalOpen, setReportModalOpen] = useState(false);
    const [reportTarget, setReportTarget] = useState<{ type: "post" | "comment"; id: string } | null>(null);
    const [reportReason, setReportReason] = useState<"HARASSMENT" | "SELF_HARM" | "HATE_SPEECH" | "SPAM">("HARASSMENT");
    const [reportDetails, setReportDetails] = useState("");
    const [reporting, setReporting] = useState(false);
    const [reportSuccess, setReportSuccess] = useState<string | null>(null);

    // Regenerate pseudonym
    const handleRerollPseudonym = () => {
        setPreviewPseudonym(generatePseudonym());
    };

    // Submit post
    const handleSubmitPost = async (e: React.FormEvent) => {
        e.preventDefault();
        setComposerError(null);
        setComposerSuccess(null);
        setHelplineAlert(null);

        const trimmed = content.trim();
        if (!trimmed) {
            setComposerError("Please write a thought or reflection before posting.");
            return;
        }
        if (trimmed.length > 1000) {
            setComposerError("Reflections are limited to 1,000 characters.");
            return;
        }

        setIsSubmitting(true);
        try {
            // Run local ONNX Deep Learning safety & toxicity screening on the server (with regex fallback)
            let screen = screenContent(trimmed);
            try {
                const screenRes = await fetch("/api/community/screen", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ text: trimmed }),
                });
                if (screenRes.ok) {
                    screen = await screenRes.json();
                }
            } catch {
                // Keep client-side regex fallback if offline
            }

            if (screen.helplineTriggered) {
                setHelplineAlert({
                    message: screen.message || "Please take care of yourself.",
                    helplines: CRISIS_HELPLINES,
                });
            }

            await createPostMutation({
                circleId: composerCircleId || selectedCircleId,
                title: title.trim() || undefined,
                content: trimmed,
                isAnonymous,
                anonymousName: isAnonymous ? previewPseudonym : "",
                moderationStatus: screen.moderationStatus,
                toxicityScore: screen.toxicityScore,
            });

            setContent("");
            setTitle("");
            setPreviewPseudonym(generatePseudonym());
            setComposerSuccess(
                screen.isFlagged
                    ? "Your reflection was submitted and is pending review by our moderation team."
                    : "Your reflection has been gently shared with the community."
            );
            setTimeout(() => setComposerSuccess(null), 5000);
        } catch (err: any) {
            console.error("Failed to create post", err);
            setComposerError(err?.message || "Failed to post reflection. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    // Toggle like
    const handleLike = async (postId: Id<"communityPosts">) => {
        try {
            await toggleLikeMutation({ postId });
        } catch (err) {
            console.error("Like toggle failed", err);
        }
    };

    // Open report modal
    const openReport = (type: "post" | "comment", id: string) => {
        setReportTarget({ type, id });
        setReportReason("HARASSMENT");
        setReportDetails("");
        setReportSuccess(null);
        setReportModalOpen(true);
    };

    const handleSendReport = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!reportTarget) return;
        setReporting(true);
        try {
            const res = await reportTargetMutation({
                targetType: reportTarget.type,
                targetId: reportTarget.id,
                reason: reportReason,
                details: reportDetails.trim() || undefined,
            });
            setReportSuccess(res.message || "Report submitted successfully.");
            setTimeout(() => {
                setReportModalOpen(false);
                setReportTarget(null);
            }, 1800);
        } catch (err) {
            console.error("Report failed", err);
        } finally {
            setReporting(false);
        }
    };

    const selectedCircleObj = circles.find((c) => c._id === selectedCircleId);

    return (
        <div className="min-h-screen px-3 sm:px-6 pt-2 pb-32 max-w-4xl mx-auto w-full">
            {/* 1. HEADER SECTION */}
            <div className="relative text-center pt-4 pb-6 px-2">
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[var(--saffron)] opacity-[0.05]">
                    <Sigil size={320} weight={0.7} />
                </div>

                <div className="relative inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--peacock-wash)] text-[var(--peacock)] border border-[var(--peacock-soft)]/40 text-[11px] font-semibold uppercase tracking-wider mb-2.5 shadow-sm">
                    <ShieldCheck size={13} />
                    <span>100% Anonymous & Moderated Safe Space</span>
                </div>

                <h1
                    className="font-display text-3xl sm:text-4xl text-[var(--ink)] tracking-tight font-semibold"
                    style={{ fontVariationSettings: '"opsz" 48, "SOFT" 40' }}
                >
                    Peer Support & Community Circles
                </h1>

                <p className="mt-2 text-xs sm:text-sm text-[var(--ink-soft)] max-w-xl mx-auto leading-relaxed">
                    A calm, non-judgmental sanctuary to share quiet struggles, honest realizations, and gentle encouragement with peers who understand.
                </p>

                {/* Crisis Reminder Banner */}
                <div className="mt-4 max-w-lg mx-auto rounded-xl bg-[var(--vellum)] border border-[var(--card-border)] px-3 py-2 flex items-center justify-center gap-2 text-[11px] text-[var(--ink-faint)]">
                    <PhoneCall size={12} className="text-[var(--peacock)] shrink-0" />
                    <span>In immediate distress? Reach Tele-MANAS (14416) or iCall (9152987821) 24x7.</span>
                </div>
            </div>

            {/* 2. CIRCLE SELECTOR BAR */}
            <div className="mb-6">
                <div className="flex items-center justify-between px-1 mb-2">
                    <span className="eyebrow text-[var(--ink-faint)] flex items-center gap-1.5">
                        <Users size={12} className="text-[var(--saffron)]" />
                        <span>Topic Circles</span>
                    </span>
                    {circles.length === 0 && (
                        <button
                            onClick={() => ensureCirclesMutation({})}
                            className="text-[11px] text-[var(--saffron)] hover:underline flex items-center gap-1"
                        >
                            <RefreshCw size={11} /> Load default circles
                        </button>
                    )}
                </div>

                {/* Entire list of circles displayed cleanly with wrapping — no sideways scrollbar */}
                <div className="flex flex-wrap items-center gap-2 pt-1 pb-1">
                    {/* General / All circle pill */}
                    <button
                        onClick={() => setSelectedCircleId(undefined)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all shadow-xs cursor-pointer ${
                            selectedCircleId === undefined
                                ? "bg-[var(--saffron)] text-[var(--paper)] shadow-sm font-semibold"
                                : "bg-[var(--vellum)] border border-[var(--card-border)] text-[var(--ink-soft)] hover:border-[var(--saffron-soft)] hover:bg-[var(--paper-deep)]"
                        }`}
                    >
                        <Sparkles size={13} />
                        <span>All Circles</span>
                    </button>

                    {/* Topic-specific circle pills — wraps naturally into clean rows */}
                    {circles.map((circle) => {
                        const Icon = CIRCLE_ICONS[circle.icon] || Users;
                        const isSelected = selectedCircleId === circle._id;
                        return (
                            <button
                                key={circle._id}
                                onClick={() => setSelectedCircleId(circle._id)}
                                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all shadow-xs cursor-pointer ${
                                    isSelected
                                        ? "bg-[var(--saffron)] text-[var(--paper)] shadow-sm font-semibold"
                                        : "bg-[var(--vellum)] border border-[var(--card-border)] text-[var(--ink-soft)] hover:border-[var(--saffron-soft)] hover:bg-[var(--paper-deep)]"
                                }`}
                            >
                                <Icon size={13} />
                                <span>{circle.name}</span>
                                <span
                                    className={`ml-0.5 text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                                        isSelected
                                            ? "bg-[var(--paper)]/25 text-[var(--paper)] font-bold"
                                            : "bg-[var(--card-border)] text-[var(--ink-faint)]"
                                    }`}
                                >
                                    {circle.postsCount !== undefined ? circle.postsCount : circle.memberCount}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {/* Selected Circle Bio Card */}
                {selectedCircleObj && (
                    <div className="mt-3 p-3.5 rounded-2xl bg-[var(--vellum)]/80 border border-[var(--card-border)] flex items-start justify-between gap-3 animate-in fade-in duration-200">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="font-display text-sm font-semibold text-[var(--ink)]">
                                    {selectedCircleObj.name}
                                </span>
                                <span className="font-mono text-[10px] text-[var(--peacock)] bg-[var(--peacock-wash)] px-2 py-0.5 rounded-full border border-[var(--peacock-soft)]/40">
                                    {selectedCircleObj.memberCount} members
                                </span>
                            </div>
                            <p className="text-xs text-[var(--ink-faint)] mt-0.5 leading-relaxed">
                                {selectedCircleObj.description}
                            </p>
                        </div>
                    </div>
                )}
            </div>

            {/* 3. POST COMPOSER CARD */}
            <div className="relative mb-8 rounded-3xl border-2 border-[var(--card-border-strong)] bg-gradient-to-b from-[var(--paper)] to-[var(--vellum)] p-5 sm:p-6 shadow-lg">
                <form onSubmit={handleSubmitPost}>
                    <div className="flex items-center justify-between pb-3 border-b border-[var(--card-border)]">
                        <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--saffron-wash)] text-[var(--saffron)] border border-[var(--saffron-soft)] shadow-xs">
                                <MessageCircleHeart size={15} />
                            </span>
                            <span className="font-display text-base font-semibold text-[var(--ink)]">
                                Share a Reflection
                            </span>
                        </div>

                        {/* Anonymous Toggle with Pseudonym Preview */}
                        <div className="flex items-center gap-2">
                            <label className="flex items-center gap-1.5 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={isAnonymous}
                                    onChange={(e) => setIsAnonymous(e.target.checked)}
                                    className="accent-[var(--saffron)] h-3.5 w-3.5 rounded"
                                />
                                <span className="text-xs font-medium text-[var(--ink-soft)] flex items-center gap-1">
                                    <Lock size={11} className="text-[var(--peacock)]" />
                                    <span>Post Anonymously</span>
                                </span>
                            </label>
                        </div>
                    </div>

                    {/* Anonymous Pseudonym Banner */}
                    {isAnonymous && (
                        <div className="mt-3 flex items-center justify-between bg-[var(--vellum)] border border-[var(--card-border)] px-3 py-1.5 rounded-xl">
                            <div className="flex items-center gap-1.5 text-xs text-[var(--ink-soft)]">
                                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--ink-mute)]">
                                    Posting as:
                                </span>
                                <span className="font-semibold text-[var(--saffron-ink)] flex items-center gap-1">
                                    🌸 {previewPseudonym}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleRerollPseudonym}
                                className="text-[11px] text-[var(--peacock)] hover:text-[var(--saffron)] transition-colors flex items-center gap-1 cursor-pointer"
                                title="Reroll anonymous pseudonym"
                            >
                                <RefreshCw size={11} />
                                <span>Change Name</span>
                            </button>
                        </div>
                    )}

                    {/* Circle assignment selector */}
                    <div className="mt-3.5 flex items-center gap-2">
                        <span className="text-xs text-[var(--ink-faint)] whitespace-nowrap">Topic Circle:</span>
                        <select
                            value={composerCircleId || selectedCircleId || ""}
                            onChange={(e) => setComposerCircleId(e.target.value ? (e.target.value as Id<"circles">) : undefined)}
                            className="text-xs bg-[var(--vellum)] border border-[var(--card-border)] rounded-lg px-2.5 py-1 text-[var(--ink)] focus:outline-none focus:border-[var(--saffron)] font-sans"
                        >
                            <option value="">General Sanctuary</option>
                            {circles.map((c) => (
                                <option key={c._id} value={c._id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Optional Title */}
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Title or main feeling (optional)..."
                        maxLength={120}
                        className="mt-3 w-full bg-[var(--vellum)]/90 border border-[var(--card-border)] rounded-xl px-3.5 py-2 text-xs sm:text-sm text-[var(--ink)] placeholder:text-[var(--ink-mute)] focus:outline-none focus:border-[var(--saffron)] font-display"
                    />

                    {/* Reflection Content Textarea */}
                    <div className="relative mt-2.5">
                        <textarea
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder="Share an honest thought, quiet realization, or struggle... You are safe here."
                            rows={3}
                            maxLength={1000}
                            className="w-full bg-[var(--vellum)]/90 border border-[var(--card-border)] rounded-xl p-3.5 text-xs sm:text-sm text-[var(--ink)] placeholder:text-[var(--ink-mute)] focus:outline-none focus:border-[var(--saffron)] resize-none leading-relaxed font-sans"
                        />
                        <span className="absolute bottom-2.5 right-3 text-[10px] font-mono text-[var(--ink-mute)]">
                            {content.length}/1000
                        </span>
                    </div>

                    {/* Helpline Alert Triggered */}
                    {helplineAlert && (
                        <div className="mt-3 rounded-2xl bg-[var(--saffron-wash)]/90 border border-[var(--saffron-soft)] p-4 text-xs animate-in fade-in zoom-in-95 duration-200">
                            <div className="flex items-center gap-1.5 font-semibold text-[var(--saffron-ink)]">
                                <AlertCircle size={15} />
                                <span>{helplineAlert.message}</span>
                            </div>
                            <p className="mt-1 text-[var(--ink-soft)] text-[11px] leading-relaxed">
                                If you are going through intense pain, please connect with trained compassionate counselors who are ready to support you right now:
                            </p>
                            <div className="mt-2.5 space-y-1.5">
                                {helplineAlert.helplines.map((h) => (
                                    <div key={h.name} className="flex items-center justify-between bg-[var(--paper)] p-2 rounded-lg border border-[var(--card-border)]">
                                        <div>
                                            <p className="font-semibold text-[var(--ink)] text-[11px]">{h.name}</p>
                                            <p className="text-[10px] text-[var(--ink-mute)]">{h.available}</p>
                                        </div>
                                        <a
                                            href={`tel:${h.number.split(" ")[0]}`}
                                            className="px-2.5 py-1 rounded-full bg-[var(--saffron)] text-[var(--paper)] text-[10px] font-semibold"
                                        >
                                            Call {h.number}
                                        </a>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Feedback Messages */}
                    {composerError && (
                        <p className="mt-2 text-xs text-[var(--sindoor)] flex items-center gap-1 font-medium">
                            <AlertCircle size={13} /> {composerError}
                        </p>
                    )}
                    {composerSuccess && (
                        <p className="mt-2 text-xs text-[var(--peacock)] flex items-center gap-1 font-medium">
                            <Check size={13} /> {composerSuccess}
                        </p>
                    )}

                    {/* Bottom action bar */}
                    <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-[var(--card-border)]">
                        <span className="text-[11px] text-[var(--ink-mute)] flex items-center gap-1">
                            <ShieldCheck size={12} className="text-[var(--peacock)]" />
                            <span>Gentle reminder: Be kind, compassionate, and supportive.</span>
                        </span>

                        <button
                            type="submit"
                            disabled={isSubmitting || !content.trim()}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[var(--saffron)] px-5 py-2.5 text-xs font-semibold text-[var(--paper)] shadow-md transition-all active:scale-95 disabled:opacity-40 hover:brightness-105 cursor-pointer"
                        >
                            {isSubmitting ? (
                                <>
                                    <RefreshCw size={13} className="animate-spin" />
                                    <span>Sharing...</span>
                                </>
                            ) : (
                                <>
                                    <Send size={13} />
                                    <span>Post Reflection</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>

            {/* 4. FEED CONTROLS & HEADER */}
            <div className="mb-4 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                    <span className="eyebrow text-[var(--ink-faint)]">
                        {selectedCircleObj ? selectedCircleObj.name : "Community Reflections"}
                    </span>
                    <span className="font-mono text-[10px] tracking-widest text-[var(--ink-mute)] nums">
                        {posts ? `${posts.length} Posts` : "Loading..."}
                    </span>
                </div>

                {/* Sort Mode Toggle (Recent vs Popular) */}
                <div className="flex items-center p-0.5 rounded-full bg-[var(--vellum)] border border-[var(--card-border)]">
                    <button
                        onClick={() => setSortMode("recent")}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all ${
                            sortMode === "recent"
                                ? "bg-[var(--saffron)] text-[var(--paper)] shadow-xs"
                                : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                        }`}
                    >
                        Recent
                    </button>
                    <button
                        onClick={() => setSortMode("popular")}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all ${
                            sortMode === "popular"
                                ? "bg-[var(--saffron)] text-[var(--paper)] shadow-xs"
                                : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                        }`}
                    >
                        Popular
                    </button>
                </div>
            </div>

            {/* 5. POSTS FEED */}
            <div className="space-y-4">
                {posts === undefined ? (
                    // Loading skeletons
                    Array.from({ length: 3 }).map((_, i) => (
                        <div
                            key={i}
                            className="rounded-3xl border border-[var(--card-border)] bg-[var(--vellum)]/60 p-5 animate-pulse"
                        >
                            <div className="h-4 w-32 bg-[var(--paper-deep)] rounded mb-3" />
                            <div className="h-3 w-3/4 bg-[var(--paper-deep)] rounded mb-2" />
                            <div className="h-3 w-1/2 bg-[var(--paper-deep)] rounded" />
                        </div>
                    ))
                ) : posts.length === 0 ? (
                    // Empty state
                    <div className="text-center py-12 px-6 rounded-3xl border border-[var(--card-border)] bg-[var(--vellum)]/60">
                        <Sparkles size={28} className="mx-auto text-[var(--saffron)] opacity-70 mb-2" />
                        <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                            This circle is quiet.
                        </h3>
                        <p className="text-xs text-[var(--ink-soft)] mt-1 max-w-sm mx-auto">
                            Be the first to share an honest reflection or quiet thought. Your words may help someone who needs comfort today.
                        </p>
                    </div>
                ) : (
                    posts.map((post) => {
                        const isExpanded = expandedPostId === post._id;
                        const badgeColorClass = getAvatarBadgeColor(post.authorName);

                        return (
                            <article
                                key={post._id}
                                className="rounded-3xl border border-[var(--card-border-strong)] bg-gradient-to-b from-[var(--paper)] to-[var(--vellum)] p-5 sm:p-6 shadow-md transition-shadow hover:shadow-lg animate-in fade-in duration-200"
                            >
                                {/* Author and Meta row */}
                                <div className="flex items-center justify-between pb-3 border-b border-[var(--card-border)]">
                                    <div className="flex items-center gap-2.5">
                                        <div
                                            className={`h-8 w-8 rounded-full flex items-center justify-center font-display text-xs font-semibold border shadow-xs ${badgeColorClass}`}
                                        >
                                            {post.authorName.slice(0, 2).toUpperCase()}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-display text-xs sm:text-sm font-semibold text-[var(--ink)]">
                                                    {post.authorName}
                                                </span>
                                                {post.isAnonymous && (
                                                    <span className="text-[10px] text-[var(--peacock)] bg-[var(--peacock-wash)] px-1.5 py-0.2 rounded-full border border-[var(--peacock-soft)]/30">
                                                        Anonymous
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[10px] text-[var(--ink-mute)] font-mono">
                                                {formatRelativeTime(post.createdAt)}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Circle Tag */}
                                    <span className="font-mono text-[10px] tracking-wide text-[var(--saffron-ink)] bg-[var(--saffron-wash)] px-2.5 py-0.5 rounded-full border border-[var(--saffron-soft)]/50">
                                        {post.circleName}
                                    </span>
                                </div>

                                {/* Title (if present) */}
                                {post.title && (
                                    <h3
                                        className="font-display text-base sm:text-lg font-semibold text-[var(--ink)] mt-3 leading-snug"
                                        style={{ fontVariationSettings: '"opsz" 32' }}
                                    >
                                        {post.title}
                                    </h3>
                                )}

                                {/* Content */}
                                <p className="text-xs sm:text-sm text-[var(--ink-soft)] mt-2 leading-relaxed whitespace-pre-line font-sans">
                                    {post.content}
                                </p>

                                {/* Action Bar */}
                                <div className="mt-4 flex items-center justify-between pt-3 border-t border-[var(--card-border)]">
                                    <div className="flex items-center gap-2">
                                        {/* Heart / Like button */}
                                        <button
                                            onClick={() => handleLike(post._id)}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all active:scale-90 cursor-pointer ${
                                                post.likedByMe
                                                    ? "bg-[var(--saffron-wash)] text-[var(--saffron)] border border-[var(--saffron-soft)] shadow-xs"
                                                    : "bg-[var(--vellum)] text-[var(--ink-soft)] border border-[var(--card-border)] hover:border-[var(--card-border-strong)]"
                                            }`}
                                        >
                                            <Heart
                                                size={14}
                                                className={post.likedByMe ? "fill-[var(--saffron)] text-[var(--saffron)]" : "text-[var(--ink-faint)]"}
                                            />
                                            <span className="font-mono text-xs">{post.likesCount}</span>
                                        </button>

                                        {/* Comments Toggle */}
                                        <button
                                            onClick={() => setExpandedPostId(isExpanded ? null : post._id)}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all active:scale-95 cursor-pointer ${
                                                isExpanded
                                                    ? "bg-[var(--peacock-wash)] text-[var(--peacock)] border border-[var(--peacock-soft)] shadow-xs"
                                                    : "bg-[var(--vellum)] text-[var(--ink-soft)] border border-[var(--card-border)] hover:border-[var(--card-border-strong)]"
                                            }`}
                                        >
                                            <MessageSquare size={14} className={isExpanded ? "text-[var(--peacock)]" : "text-[var(--ink-faint)]"} />
                                            <span className="font-mono text-xs">{post.commentsCount}</span>
                                            {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                        </button>
                                    </div>

                                    {/* Report Button */}
                                    <button
                                        onClick={() => openReport("post", post._id)}
                                        className="text-[11px] text-[var(--ink-mute)] hover:text-[var(--sindoor)] flex items-center gap-1 transition-colors px-2 py-1 rounded cursor-pointer"
                                        title="Report inappropriate content"
                                    >
                                        <Flag size={12} />
                                        <span className="hidden sm:inline">Report</span>
                                    </button>
                                </div>

                                {/* 6. INTERACTIVE COMMENTS DRAWER */}
                                {isExpanded && (
                                    <PostCommentsSection
                                        postId={post._id}
                                        onAddComment={addCommentMutation}
                                        onOpenReport={(commentId) => openReport("comment", commentId)}
                                    />
                                )}
                            </article>
                        );
                    })
                )}
            </div>

            {/* 7. REPORT MODAL */}
            {reportModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="relative w-full max-w-md rounded-3xl border-2 border-[var(--card-border-strong)] bg-[var(--paper)] p-6 shadow-2xl animate-in zoom-in-95 duration-200">
                        <button
                            onClick={() => setReportModalOpen(false)}
                            className="absolute top-4 right-4 text-[var(--ink-mute)] hover:text-[var(--ink)] cursor-pointer"
                        >
                            <X size={18} />
                        </button>

                            <div className="flex items-center gap-2 mb-3">
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--saffron-wash)] text-[var(--saffron)]">
                                    <Flag size={16} />
                                </span>
                                <div>
                                    <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                                        Report to Moderation
                                    </h3>
                                    <p className="text-xs text-[var(--ink-faint)]">
                                        Help us keep MindHaven safe, kind, and supportive.
                                    </p>
                                </div>
                            </div>

                            {reportSuccess ? (
                                <div className="p-4 rounded-2xl bg-[var(--peacock-wash)] text-[var(--peacock)] text-xs text-center font-medium my-4">
                                    <Check size={20} className="mx-auto mb-1 text-[var(--peacock)]" />
                                    {reportSuccess}
                                </div>
                            ) : (
                                <form onSubmit={handleSendReport} className="mt-4 space-y-3">
                                    <p className="text-xs font-semibold text-[var(--ink-soft)]">
                                        Why are you reporting this?
                                    </p>

                                    {[
                                        { value: "HARASSMENT", label: "Harassment or Bullying", desc: "Attacking or belittling peers" },
                                        { value: "SELF_HARM", label: "Self-Harm or Suicide Intent", desc: "Needs immediate safety intervention" },
                                        { value: "HATE_SPEECH", label: "Hate Speech or Hostility", desc: "Discriminatory or aggressive language" },
                                        { value: "SPAM", label: "Spam or Advertising", desc: "Commercial promotion or repeated off-topic posts" },
                                    ].map((opt) => (
                                        <label
                                            key={opt.value}
                                            className={`flex items-start gap-2.5 p-3 rounded-2xl border text-xs cursor-pointer transition-all ${
                                                reportReason === opt.value
                                                    ? "bg-[var(--vellum)] border-[var(--saffron)] shadow-xs"
                                                    : "bg-[var(--vellum)]/40 border-[var(--card-border)] hover:bg-[var(--vellum)]"
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="reportReason"
                                                value={opt.value}
                                                checked={reportReason === opt.value}
                                                onChange={(e) => setReportReason(e.target.value as any)}
                                                className="mt-0.5 accent-[var(--saffron)]"
                                            />
                                            <div>
                                                <p className="font-medium text-[var(--ink)]">{opt.label}</p>
                                                <p className="text-[11px] text-[var(--ink-mute)]">{opt.desc}</p>
                                            </div>
                                        </label>
                                    ))}

                                    <textarea
                                        value={reportDetails}
                                        onChange={(e) => setReportDetails(e.target.value)}
                                        placeholder="Additional context for our safety team (optional)..."
                                        rows={2}
                                        maxLength={300}
                                        className="w-full bg-[var(--vellum)] border border-[var(--card-border)] rounded-xl p-2.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-mute)] focus:outline-none focus:border-[var(--saffron)] resize-none"
                                    />

                                    <div className="flex items-center justify-end gap-2 pt-2">
                                        <button
                                            type="button"
                                            onClick={() => setReportModalOpen(false)}
                                            className="px-4 py-2 rounded-full border border-[var(--card-border)] text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--vellum)] cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={reporting}
                                            className="px-5 py-2 rounded-full bg-[var(--saffron)] text-[var(--paper)] text-xs font-semibold shadow-md active:scale-95 disabled:opacity-40 cursor-pointer"
                                        >
                                            {reporting ? "Submitting..." : "Submit Report"}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                )}
        </div>
    );
}

// -------------------------------------------------------------
// Subcomponent: Inline Comments Drawer & Comment Composer
// -------------------------------------------------------------
function PostCommentsSection({
    postId,
    onAddComment,
    onOpenReport,
}: {
    postId: Id<"communityPosts">;
    onAddComment: any;
    onOpenReport: (commentId: string) => void;
}) {
    const comments = useQuery(api.community.getComments, { postId });
    const [replyText, setReplyText] = useState("");
    const [replyAnonymous, setReplyAnonymous] = useState(true);
    const [replyPseudonym, setReplyPseudonym] = useState(() => generatePseudonym());
    const [submittingReply, setSubmittingReply] = useState(false);
    const [replyError, setReplyError] = useState<string | null>(null);

    const handleSendComment = async (e: React.FormEvent) => {
        e.preventDefault();
        setReplyError(null);
        const trimmed = replyText.trim();
        if (!trimmed) return;

        setSubmittingReply(true);
        try {
            await onAddComment({
                postId,
                content: trimmed,
                isAnonymous: replyAnonymous,
                anonymousName: replyAnonymous ? replyPseudonym : "",
            });
            setReplyText("");
            setReplyPseudonym(generatePseudonym());
        } catch (err: any) {
            console.error("Comment submit error", err);
            setReplyError(err?.message || "Failed to post reply.");
        } finally {
            setSubmittingReply(false);
        }
    };

    return (
        <div className="mt-4 pt-4 border-t border-[var(--card-border)] animate-in fade-in duration-200">
            <h4 className="text-xs font-semibold text-[var(--ink-soft)] flex items-center gap-1.5 mb-3">
                <MessageSquare size={13} className="text-[var(--peacock)]" />
                <span>Supportive Replies ({comments?.length ?? 0})</span>
            </h4>

            {/* Comments List */}
            <div className="space-y-2.5 mb-4">
                {comments === undefined ? (
                    <p className="text-xs text-[var(--ink-mute)]">Loading replies...</p>
                ) : comments.length === 0 ? (
                    <p className="text-xs text-[var(--ink-mute)] italic bg-[var(--vellum)]/70 p-3 rounded-2xl border border-[var(--card-border)] text-center">
                        No replies yet. Leave a gentle word of comfort or solidarity.
                    </p>
                ) : (
                    comments.map((comment) => {
                        const badgeColor = getAvatarBadgeColor(comment.authorName);
                        return (
                            <div
                                key={comment._id}
                                className="rounded-2xl bg-[var(--vellum)]/90 border border-[var(--card-border)] p-3 text-xs"
                            >
                                <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-[var(--card-border)]/60">
                                    <div className="flex items-center gap-1.5">
                                        <div
                                            className={`h-5 w-5 rounded-full flex items-center justify-center text-[9px] font-bold border ${badgeColor}`}
                                        >
                                            {comment.authorName.slice(0, 1)}
                                        </div>
                                        <span className="font-semibold text-[var(--ink)]">
                                            {comment.authorName}
                                        </span>
                                        {comment.isAnonymous && (
                                            <span className="text-[9px] text-[var(--peacock)] bg-[var(--peacock-wash)] px-1 rounded">
                                                Anon
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] text-[var(--ink-mute)] font-mono">
                                            {formatRelativeTime(comment.createdAt)}
                                        </span>
                                        <button
                                            onClick={() => onOpenReport(comment._id)}
                                            className="text-[10px] text-[var(--ink-mute)] hover:text-[var(--sindoor)] cursor-pointer"
                                            title="Report reply"
                                        >
                                            <Flag size={10} />
                                        </button>
                                    </div>
                                </div>
                                <p className="text-xs text-[var(--ink-soft)] leading-relaxed whitespace-pre-line">
                                    {comment.content}
                                </p>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Reply Composer Form */}
            <form onSubmit={handleSendComment} className="mt-2">
                <div className="flex items-center justify-between text-[11px] text-[var(--ink-mute)] mb-1.5">
                    <label className="flex items-center gap-1 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={replyAnonymous}
                            onChange={(e) => setReplyAnonymous(e.target.checked)}
                            className="accent-[var(--saffron)] h-3 w-3 rounded"
                        />
                        <span>Reply anonymously as <strong className="text-[var(--saffron-ink)]">{replyPseudonym}</strong></span>
                    </label>
                </div>

                <div className="flex gap-2">
                    <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write a supportive reply..."
                        maxLength={500}
                        className="flex-1 bg-[var(--paper)] border border-[var(--card-border)] rounded-full px-4 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-mute)] focus:outline-none focus:border-[var(--saffron)] font-sans"
                    />
                    <button
                        type="submit"
                        disabled={submittingReply || !replyText.trim()}
                        className="inline-flex items-center justify-center h-8 px-4 rounded-full bg-[var(--peacock)] text-[var(--paper)] text-xs font-semibold shadow-xs transition-all active:scale-95 disabled:opacity-40 hover:brightness-105 cursor-pointer shrink-0"
                    >
                        <Send size={12} className="mr-1" />
                        <span>Reply</span>
                    </button>
                </div>
                {replyError && (
                    <p className="mt-1 text-[11px] text-[var(--sindoor)]">{replyError}</p>
                )}
            </form>
        </div>
    );
}
