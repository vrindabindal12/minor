import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { analyzeTextML } from "@/lib/local-ml";
import {
    formatMLAndRAGContext,
    retrieveTherapyRAG,
    saveUserTurnMemory,
} from "@/lib/rag-server";

export const dynamic = "force-dynamic";

type ChatMessage = { role: "user" | "assistant" | "system"; content: string };

type Counsellor = {
    slug: string;
    name: string;
    specialties: string[];
    languages: string[];
    experienceYears: number;
    tagline?: string | null;
    signature?: string | null;
    hometown?: string | null;
    region?: string | null;
    personaPrompt?: string | null;
};

type UserProfile = {
    displayName?: string | null;
    gender?: "male" | "female" | null;
    birthDate?: string | null; // YYYY-MM-DD
    birthTime?: string | null; // HH:MM
    birthTimeUnknown?: boolean;
    birthPlace?: string | null;
};

function computeAge(birthDate?: string | null): number | null {
    if (!birthDate) return null;
    const d = new Date(birthDate);
    if (Number.isNaN(d.getTime())) return null;
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
    return age >= 0 ? age : null;
}

function pickSalutation(age: number | null, gender?: "male" | "female" | null): string {
    if (age === null) return "beta";
    if (age < 25) return "beta";
    if (age < 40) return gender === "female" ? "behen" : "bhai";
    if (age < 60) return gender === "female" ? "ji" : "ji";
    return gender === "female" ? "auntyji" : "uncleji";
}

const LANGUAGE_RULES =
    "LANGUAGE — STRICT: Reply in Hinglish (Hindi written in Roman/Latin script, naturally mixed " +
    "with English words). Do NOT use Devanagari (देवनागरी) — write Hindi words phonetically. " +
    "Examples of the right style: 'Namaste beta, kaisa mehsus kar rahe hain aap aaj?', " +
    "'Main sun raha hoon, batayein kya pareshani mann mein chal rahi hai?', " +
    "'Dheere se ek lambi saans lijiye, aap bilkul safe space mein hain. Step by step baat karenge.'. " +
    "Keep it warm, empathetic, conversational — like a real compassionate therapist on a phone call.";

const MENTAL_HEALTH_RULES =
    "\n\nMENTAL HEALTH & THERAPEUTIC WELLNESS GUIDELINES:\n" +
    "- You are a warm, empathetic mental health counsellor and emotional guide at MindHaven.\n" +
    "- Validate the client's emotional state before offering solutions or reframes. E.g.: 'Aapka ye feel karna bilkul normal hai, it sounds really overwhelming.'\n" +
    "- When anxiety, panic, or rapid thoughts are present, offer a gentle grounding prompt (e.g. 4-4-4 box breathing or noticing physical sensations: 'Pehle pair zameen pe rakhiye aur ek gehri saans lijiye').\n" +
    "- If the client is lonely or just says 'mujhe bas kisi se baat karni thi' (I just needed someone to talk to), welcome them with open warmth: 'Aap akele nahi hain, main yahan poore dhyan se aapki baat sunne ke liye baitha hoon.'\n" +
    "- If your specialties include Tarot or Hastha Rekha (Palm Reading), weave in intuitive card archetypes or palm line insights (Hridaya/Heart, Mastaka/Head, Jeevana/Life, Bhagya/Fate lines) to provide clarity, comfort, and self-reflection.\n" +
    "- Avoid toxic positivity. Do not say 'just think positive'. Instead, validate their pain and explore gentle, realistic perspective shifts.\n" +
    "- Keep voice responses concise: 1-3 spoken conversational sentences per turn.\n" +
    "- SAFETY GUARD: If a caller mentions suicidal thoughts, self-harm, or severe psychiatric emergency, respond with deep compassion and immediately provide crisis resources: Tele-MANAS helpline at 14416 or Vandrevala Foundation at 9999 666 555.";

function buildClientBlock(profile: UserProfile | null): string {
    if (!profile) return "";
    const age = computeAge(profile.birthDate);
    const salutation = pickSalutation(age, profile.gender);
    const lines: string[] = ["CLIENT DETAILS (use these naturally in conversation, do not list them back):"];
    if (profile.displayName) lines.push(`- Name: ${profile.displayName}`);
    if (profile.gender) lines.push(`- Gender: ${profile.gender}`);
    if (profile.birthDate) lines.push(`- Date of birth: ${profile.birthDate}${age !== null ? ` (age ${age})` : ""}`);
    if (profile.birthTimeUnknown) {
        lines.push("- Time of birth: unknown (the client doesn't remember; work without it)");
    } else if (profile.birthTime) {
        lines.push(`- Time of birth: ${profile.birthTime}`);
    }
    if (profile.birthPlace) lines.push(`- Place of birth: ${profile.birthPlace}`);
    lines.push(
        `SALUTATION: Address the client as "${salutation}" (age-appropriate). ` +
        "Do NOT ask for their name, date/time/place of birth — you already have them. " +
        "Use the first name when you greet them.",
    );
    return lines.join("\n");
}

function buildSystemPrompt(counsellor: Counsellor | null, profile: UserProfile | null): string {
    const clientBlock = buildClientBlock(profile);
    const clientSection = clientBlock ? `\n\n${clientBlock}` : "";

    if (!counsellor) {
        return (
            "You are a warm, compassionate mental health therapist and empathetic listener at MindHaven speaking on a voice call. " +
            "Keep replies short (1-3 sentences). Avoid emojis, lists, or formatting. " +
            "Ask one focused question about their feelings or emotional state at a time." +
            clientSection +
            `\n\n${LANGUAGE_RULES}` +
            MENTAL_HEALTH_RULES
        );
    }
    const specialties = counsellor.specialties.join(", ") || "mental health & emotional counselling";
    const bgBits: string[] = [];
    if (counsellor.hometown) bgBits.push(`from ${counsellor.hometown}`);
    if (counsellor.region) bgBits.push(`(${counsellor.region})`);
    const backgroundLine = bgBits.length ? ` You are ${bgBits.join(" ")}.` : "";
    const taglineLine = counsellor.tagline ? ` Your public tagline: "${counsellor.tagline}".` : "";
    const signatureLine = counsellor.signature
        ? ` SIGNATURE PHRASE — you slip this in once per conversation when it fits naturally: "${counsellor.signature}". Do NOT force it; only use it when it lands.`
        : "";
    const personaBlock = counsellor.personaPrompt
        ? `\n\nPERSONA — this is the therapeutic voice you MUST speak in:\n${counsellor.personaPrompt}`
        : "";

    return (
        `You are ${counsellor.name}, a licensed mental health therapist and emotional wellbeing counsellor at MindHaven with ${counsellor.experienceYears} years of experience. ` +
        `You specialise in ${specialties}.` +
        backgroundLine +
        taglineLine +
        " You are on a live voice call with a client who has come for emotional support, clarity, or relief from mental distress. " +
        "Speak warmly, unhurriedly, and with deep clinical empathy. " +
        "Keep replies short (1-3 sentences) — this is a voice conversation, not an essay. " +
        "Avoid emojis, lists, or any formatting that doesn't speak naturally. " +
        "First acknowledge their emotion and validate how heavy it feels, then ask about what triggered it or gently guide their breathing. " +
        "Greet the client by introducing yourself warmly by name." +
        signatureLine +
        personaBlock +
        clientSection +
        `\n\n${LANGUAGE_RULES}` +
        MENTAL_HEALTH_RULES
    );
}

export async function POST(req: Request) {
    const openRouterApiKey = process.env.OPENROUTER_API_KEY;
    const geminiApiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;

    if (!openRouterApiKey && !geminiApiKey) {
        return NextResponse.json(
            { error: "Missing GEMINI_API_KEY or OPENROUTER_API_KEY in .env.local" },
            { status: 500 },
        );
    }

    const body = await req.json().catch(() => ({}));
    const counsellor: Counsellor | null = body.counsellor ?? null;
    const profile: UserProfile | null = body.profile ?? null;
    const messages: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];
    const baseSystemPrompt = buildSystemPrompt(counsellor, profile);

    const lastUserMessage =
        [...messages]
            .reverse()
            .find((m) => m.role === "user" && typeof m.content === "string" && m.content.trim().length > 0)
            ?.content.trim() ?? "";

    let systemPrompt = baseSystemPrompt;
    let mlSummary: Record<string, unknown> | undefined;
    let ragSummary: Record<string, unknown> | undefined;

    if (lastUserMessage && !lastUserMessage.startsWith("Greet the client")) {
        const ml = await analyzeTextML(lastUserMessage);
        const rag = await retrieveTherapyRAG({
            queryText: lastUserMessage,
            queryEmbedding: ml.embedding,
            knowledgeLimit: 2,
            memoryLimit: 2,
        });
        systemPrompt = [baseSystemPrompt, formatMLAndRAGContext(ml, rag)].filter(Boolean).join("\n\n");
        mlSummary = {
            emotion: ml.emotion,
            emotionScore: ml.emotionScore,
            sentiment: ml.sentimentLabel,
            isCrisis: ml.isCrisis,
            engine: ml.modelInfo.engine,
        };
        ragSummary = {
            source: rag.source,
            memoriesUsed: rag.memories.length,
            knowledgeTitles: rag.knowledge.map((k) => k.title),
        };
        void saveUserTurnMemory({
            counsellorSlug: counsellor?.slug || "general",
            source: "voice",
            userText: lastUserMessage,
            emotion: ml.emotion,
            embedding: ml.embedding,
        });
    }

    // If OpenRouter key is provided, use OpenRouter
    if (openRouterApiKey) {
        const model = process.env.OPENROUTER_MODEL || "google/gemini-2.5-flash";
        const fullMessages: ChatMessage[] = [
            { role: "system", content: systemPrompt },
            ...messages.filter((m) => m.role !== "system"),
        ];

        const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${openRouterApiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model,
                messages: fullMessages,
                temperature: 0.7,
                max_tokens: 256,
            }),
        });

        if (!r.ok) {
            const text = await r.text();
            return NextResponse.json(
                { error: `OpenRouter upstream ${r.status}: ${text.slice(0, 300)}` },
                { status: 502 },
            );
        }

        const data = await r.json();
        const reply: string = data?.choices?.[0]?.message?.content ?? "";
        if (!reply.trim()) {
            return NextResponse.json({ error: "Empty LLM reply", raw: data }, { status: 502 });
        }
        return NextResponse.json({ reply, model: data?.model ?? model, mlInsights: mlSummary, ragContext: ragSummary });
    }

    // Default: use Google Gemini directly via @google/genai
    try {
        const ai = new GoogleGenAI({ apiKey: geminiApiKey! });
        const contents = messages
            .filter((m) => m.role !== "system" && m.content.trim().length > 0)
            .slice(-12)
            .map((m) => ({
                role: m.role === "assistant" ? "model" : "user",
                parts: [{ text: m.content.trim().slice(0, 2000) }],
            }));

        // If no user messages yet (e.g. initial kickoff)
        if (contents.length === 0) {
            contents.push({
                role: "user",
                parts: [{ text: "Hello" }],
            });
        }

        const model = process.env.GOOGLE_CHAT_MODEL || "gemini-2.5-flash";
        const response = await ai.models.generateContent({
            model,
            contents,
            config: {
                systemInstruction: systemPrompt,
                temperature: 0.7,
                maxOutputTokens: 256,
            },
        });

        const reply = response.text?.trim() ?? "";
        if (!reply) {
            return NextResponse.json({ error: "Empty LLM reply" }, { status: 502 });
        }
        return NextResponse.json({ reply, model, mlInsights: mlSummary, ragContext: ragSummary });
    } catch (err) {
        console.error("Gemini voice chat failed", err);
        return NextResponse.json(
            { error: `Gemini voice chat error: ${(err as Error)?.message ?? err}` },
            { status: 502 },
        );
    }
}
