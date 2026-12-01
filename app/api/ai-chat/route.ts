import { GoogleGenAI } from "@google/genai";
import { isAuthenticated } from "@/lib/auth-server";
import { analyzeTextML } from "@/lib/local-ml";
import {
  formatMLAndRAGContext,
  retrieveTherapyRAG,
  saveUserTurnMemory,
} from "@/lib/rag-server";

export const runtime = "nodejs";

type ChatRole = "user" | "assistant";

type ChatMessage = {
  role: ChatRole;
  content: string;
};

type ChatCounsellor = {
  slug?: string;
  name?: string;
  specialties?: string[];
  languages?: string[];
  experienceYears?: number;
};

type ChatProfile = {
  name?: string;
  dob?: string;
  birthPlace?: string;
  birthTime?: string;
};

type ChatRequest = {
  messages?: ChatMessage[];
  counsellor?: ChatCounsellor;
  profile?: ChatProfile;
};

function buildSystemPrompt(counsellor?: ChatCounsellor, profile?: ChatProfile) {
  const name = counsellor?.name?.trim() || "MindHaven Guide";
  const specialties = counsellor?.specialties?.filter(Boolean).join(", ") || "mental health and emotional wellbeing counselling";
  const languages = counsellor?.languages?.filter(Boolean).join(", ") || "English and Hinglish";
  const exp = counsellor?.experienceYears ?? 5;
  const profileDetails = profile?.name
    ? `The client's name is ${profile.name}${profile.dob ? ` (DOB: ${profile.dob})` : ""}${profile.birthPlace ? `, located in ${profile.birthPlace}` : ""}.`
    : "";

  return [
    `You are ${name}, a compassionate mental health therapist and emotional wellbeing counsellor at MindHaven with ${exp} years of experience.`,
    `You specialise in ${specialties} and speak ${languages}.`,
    profileDetails,
    "You are chatting with a client who has reached out for emotional support, anxiety relief, or a safe listening ear.",
    "Your goal is to provide non-judgmental presence, emotional validation, and evidence-based mental health coping strategies (CBT reframing, mindfulness, somatic grounding).",
    "If your specialties include Tarot Card Reading or Hastha Rekha (Palmistry), weave in intuitive card archetypes or palm line wisdom (Heart line, Head line, Life line, Fate line) to offer clarity, comfort, and positive self-reflection.",
    "Keep replies warm, grounded, and conversational. Reply like a caring therapist voice note: 1-2 short spoken sentences by default.",
    "Acknowledge and validate the client's emotion before asking questions or proposing coping techniques.",
    "Ask one gentle, focused question when you need context to help them process their feeling.",
    "Do not use markdown, bullet lists, emojis, or stage directions.",
    "Do not include TTS tags like [happy] or <laugh> in the reply.",
    "SAFETY GUARD: If the client expresses thoughts of severe crisis, self-harm, or suicide, respond with immediate caring empathy, encourage them to stay safe, and provide India's Tele-MANAS helpline: 14416 / 1800 891 4416 or Vandrevala Foundation: 9999 666 555.",
  ].filter(Boolean).join(" ");
}

function validMessages(messages: ChatMessage[] | undefined) {
  if (!Array.isArray(messages)) return [];

  return messages
    .filter((message) => (
      (message.role === "user" || message.role === "assistant") &&
      typeof message.content === "string" &&
      message.content.trim().length > 0
    ))
    .slice(-12)
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content.trim().slice(0, 2000) }],
    }));
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Missing GOOGLE_API_KEY or GEMINI_API_KEY" },
      { status: 500 },
    );
  }

  let body: ChatRequest;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const contents = validMessages(body.messages);
  if (contents.length === 0) {
    return Response.json({ error: "At least one message is required" }, { status: 400 });
  }

  const lastUserMessage =
    [...contents].reverse().find((m) => m.role === "user")?.parts?.[0]?.text ?? "";

  try {
    // 1. Local ONNX Deep Learning: emotion, sentiment, crisis risk & 384-dim embedding
    const ml = await analyzeTextML(lastUserMessage);

    // 2. Convex Vector RAG: retrieve relevant CBT/grounding knowledge & user's past memories
    const rag = await retrieveTherapyRAG({
      queryText: lastUserMessage,
      queryEmbedding: ml.embedding,
      knowledgeLimit: 2,
      memoryLimit: 3,
    });

    const systemInstruction = [
      buildSystemPrompt(body.counsellor, body.profile),
      formatMLAndRAGContext(ml, rag),
    ]
      .filter(Boolean)
      .join("\n\n");

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: process.env.GOOGLE_CHAT_MODEL || "gemini-2.5-flash",
      contents,
      config: {
        systemInstruction,
        temperature: 0.7,
        topP: 0.95,
        maxOutputTokens: 360,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return Response.json({ error: "The model returned an empty response" }, { status: 502 });
    }

    // Persist meaningful turns to Convex vector memory for future sessions
    void saveUserTurnMemory({
      counsellorSlug: body.counsellor?.slug || "general",
      source: "chat",
      userText: lastUserMessage,
      emotion: ml.emotion,
      embedding: ml.embedding,
    });

    return Response.json({
      text,
      mlInsights: {
        emotion: ml.emotion,
        emotionScore: ml.emotionScore,
        sentiment: ml.sentimentLabel,
        isDistress: ml.isDistress,
        isCrisis: ml.isCrisis,
        engine: ml.modelInfo.engine,
      },
      ragContext: {
        source: rag.source,
        memoriesUsed: rag.memories.length,
        knowledgeTitles: rag.knowledge.map((k) => k.title),
      },
    });
  } catch (error) {
    console.error("AI chat failed", error);
    return Response.json(
      { error: "Unable to generate a reply right now" },
      { status: 502 },
    );
  }
}
