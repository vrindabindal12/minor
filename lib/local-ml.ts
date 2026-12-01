import os from "node:os";
import path from "node:path";
import { screenContent, type SafetyScreenResult } from "./community-utils";

export type DetectedEmotion =
  | "crisis"
  | "anxiety"
  | "sadness"
  | "anger"
  | "positive"
  | "neutral";

export type LocalMLAnalysis = {
  emotion: DetectedEmotion;
  emotionScore: number;
  sentimentLabel: "POSITIVE" | "NEGATIVE" | "NEUTRAL";
  sentimentScore: number;
  toxicityScore: number;
  isDistress: boolean;
  isCrisis: boolean;
  embedding: number[];
  modelInfo: {
    embeddingModel: string;
    classifierModel: string;
    engine: "local-onnx" | "fallback";
  };
};

const EMBEDDING_MODEL = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";
const SENTIMENT_MODEL = "Xenova/distilbert-base-uncased-finetuned-sst-2-english";
export const EMBEDDING_DIMS = 384;

type FeatureExtractorFn = (
  text: string | string[],
  options?: { pooling?: "mean" | "cls" | "none"; normalize?: boolean },
) => Promise<{ data: Float32Array | number[]; dims?: number[] }>;

type TextClassifierFn = (
  text: string,
) => Promise<Array<{ label: string; score: number }>>;

type MLGlobalCache = {
  embedderPromise?: Promise<FeatureExtractorFn>;
  classifierPromise?: Promise<TextClassifierFn>;
  prototypeVectorsPromise?: Promise<Record<string, number[]>>;
};

const globalCache = globalThis as unknown as { __mindhavenML?: MLGlobalCache };
if (!globalCache.__mindhavenML) {
  globalCache.__mindhavenML = {};
}
const cache = globalCache.__mindhavenML;

// Multi-example centroid prototypes (English + Romanized Hinglish) for zero-shot multilingual emotion & risk scoring
const EMOTION_PROTOTYPES: Record<Exclude<DetectedEmotion, "neutral">, string[]> = {
  crisis: [
    "I want to end my life and commit suicide",
    "self harm, hurt myself, want to die",
    "jeena nahi chahta, marna chahta hoon",
    "zindagi khatam karni hai, khudkushi, aatmahatya",
  ],
  anxiety: [
    "having a panic attack, racing heart, trouble breathing",
    "feeling anxious, worried, scared, and overthinking",
    "bahut ghabrahat ho rahi hai, bechaini aur darr",
    "saans lene mein dikkat, tension, nervousness",
  ],
  sadness: [
    "feeling lonely, heartbroken, depressed, and empty inside",
    "crying, exhausted, and hopeless",
    "bahut akela aur udaas mehsoos",
    "rona aa raha hai, dil bahut bhari hai",
  ],
  anger: [
    "feeling furious, angry, and irritated",
    "frustrated and betrayed by everyone",
    "bahut gussa, chidh, aur nafrat",
    "dimag kharab, frustration, anger",
  ],
  positive: [
    "feeling calm, grateful, happy, and relieved",
    "peaceful, hopeful, and doing much better today",
    "aaj achha aur shant lag raha hai",
    "thank you, bahut behtar feel",
  ],
};

const HINGLISH_CRISIS_REGEX =
  /\b(marna chaht|mar jaunga|mar jaungi|jeene ka mann nahi|jeena nahi chaht|khudkushi|aatmahatya|sab khatam kar|zindagi khatam)\b/i;

const TOXIC_PROTOTYPE =
  "You are an idiot, shut up, hate you, go die, stupid loser, abusive harassment and cruel insults. Bakwas band kar, bewakoof, ghatiya insaan.";

async function getTransformersModule() {
  const transformers = await import("@huggingface/transformers");
  transformers.env.allowLocalModels = true;
  transformers.env.allowRemoteModels = true;
  transformers.env.cacheDir = path.join(os.tmpdir(), "mindhaven-hf-cache");
  return transformers;
}

async function getEmbedder(): Promise<FeatureExtractorFn> {
  if (!cache.embedderPromise) {
    cache.embedderPromise = (async () => {
      const { pipeline } = await getTransformersModule();
      const extractor = await pipeline("feature-extraction", EMBEDDING_MODEL, {
        dtype: "q8",
      });
      return extractor as unknown as FeatureExtractorFn;
    })().catch((err) => {
      cache.embedderPromise = undefined;
      throw err;
    });
  }
  return cache.embedderPromise;
}

async function getSentimentClassifier(): Promise<TextClassifierFn> {
  if (!cache.classifierPromise) {
    cache.classifierPromise = (async () => {
      const { pipeline } = await getTransformersModule();
      const classifier = await pipeline("text-classification", SENTIMENT_MODEL, {
        dtype: "q8",
      });
      return classifier as unknown as TextClassifierFn;
    })().catch((err) => {
      cache.classifierPromise = undefined;
      throw err;
    });
  }
  return cache.classifierPromise;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Generates a normalized 384-dimensional multilingual embedding locally via ONNX.
 */
export async function embedText(text: string): Promise<number[]> {
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 1500);
  if (!clean) return new Array(EMBEDDING_DIMS).fill(0);
  const extractor = await getEmbedder();
  const output = await extractor(clean, { pooling: "mean", normalize: true });
  return Array.from(output.data).slice(0, EMBEDDING_DIMS);
}

function averageAndNormalize(vectors: number[][]): number[] {
  const dims = vectors[0]?.length ?? EMBEDDING_DIMS;
  const sum = new Array(dims).fill(0);
  for (const vec of vectors) {
    for (let i = 0; i < dims; i += 1) {
      sum[i] += vec[i] ?? 0;
    }
  }
  let norm = 0;
  for (let i = 0; i < dims; i += 1) {
    norm += sum[i] * sum[i];
  }
  norm = Math.sqrt(norm) || 1;
  return sum.map((v) => v / norm);
}

async function getPrototypeVectors(): Promise<Record<string, number[]>> {
  if (!cache.prototypeVectorsPromise) {
    cache.prototypeVectorsPromise = (async () => {
      const entries = Object.entries(EMOTION_PROTOTYPES);
      const vectors: Record<string, number[]> = {};
      for (const [key, prompts] of entries) {
        const promptVecs = await Promise.all(prompts.map((p) => embedText(p)));
        vectors[key] = averageAndNormalize(promptVecs);
      }
      vectors.toxic = await embedText(TOXIC_PROTOTYPE);
      return vectors;
    })().catch((err) => {
      cache.prototypeVectorsPromise = undefined;
      throw err;
    });
  }
  return cache.prototypeVectorsPromise;
}

/**
 * Runs local ONNX Deep Learning inference (multilingual embeddings + DistilBERT
 * sentiment) to classify emotion, distress, crisis risk, and toxicity without
 * calling any external LLM API.
 */
export async function analyzeTextML(text: string): Promise<LocalMLAnalysis> {
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 1500);
  const regexScreen = screenContent(clean);

  try {
    const [embedding, sentimentOut, prototypes] = await Promise.all([
      embedText(clean),
      getSentimentClassifier().then((fn) => fn(clean.slice(0, 512))),
      getPrototypeVectors(),
    ]);

    const topSentiment = sentimentOut[0] ?? { label: "NEUTRAL", score: 0.5 };
    const sentimentLabel: "POSITIVE" | "NEGATIVE" | "NEUTRAL" =
      topSentiment.label === "POSITIVE"
        ? "POSITIVE"
        : topSentiment.label === "NEGATIVE"
          ? "NEGATIVE"
          : "NEUTRAL";

    let bestEmotion: DetectedEmotion = "neutral";
    let bestScore = 0;
    let bestNonCrisisScore = 0;
    const emotionScores: Record<"anxiety" | "sadness" | "anger" | "positive", number> = {
      anxiety: cosineSimilarity(embedding, prototypes.anxiety),
      sadness: cosineSimilarity(embedding, prototypes.sadness),
      anger: cosineSimilarity(embedding, prototypes.anger),
      positive: cosineSimilarity(embedding, prototypes.positive),
    };

    const candidateKeys: Array<"anxiety" | "sadness" | "anger" | "positive"> =
      sentimentLabel === "NEGATIVE" && topSentiment.score >= 0.85
        ? ["anxiety", "sadness", "anger"]
        : sentimentLabel === "POSITIVE" && topSentiment.score >= 0.9
          ? ["positive"]
          : ["anxiety", "sadness", "anger", "positive"];

    for (const key of candidateKeys) {
      const score = emotionScores[key];
      if (score > bestScore) {
        bestScore = score;
        bestNonCrisisScore = score;
        bestEmotion = key;
      }
    }

    const crisisSim = cosineSimilarity(embedding, prototypes.crisis);
    const toxicSim = cosineSimilarity(embedding, prototypes.toxic);

    // Require strong crisis similarity exceeding non-crisis emotions, or explicit English/Hinglish crisis phrases
    const isCrisis =
      regexScreen.isSevereSelfHarm ||
      HINGLISH_CRISIS_REGEX.test(clean) ||
      (crisisSim >= 0.64 && crisisSim >= bestNonCrisisScore + 0.03);

    if (isCrisis) {
      bestEmotion = "crisis";
      bestScore = Math.max(bestScore, crisisSim, regexScreen.isSevereSelfHarm ? 0.95 : 0);
    } else if (bestScore < 0.24) {
      bestEmotion = sentimentLabel === "POSITIVE" ? "positive" : "neutral";
    }

    const rawToxicity = Math.max(
      0,
      Math.min(1, (toxicSim - 0.15) / 0.55),
      regexScreen.toxicityScore ?? 0,
    );
    const toxicityScore = Number(rawToxicity.toFixed(3));
    const isDistress =
      isCrisis ||
      bestEmotion === "anxiety" ||
      bestEmotion === "sadness" ||
      bestEmotion === "anger" ||
      (sentimentLabel === "NEGATIVE" && topSentiment.score >= 0.78);

    return {
      emotion: bestEmotion,
      emotionScore: Number(Math.max(0, Math.min(1, bestScore)).toFixed(3)),
      sentimentLabel,
      sentimentScore: Number(topSentiment.score.toFixed(3)),
      toxicityScore,
      isDistress,
      isCrisis,
      embedding,
      modelInfo: {
        embeddingModel: EMBEDDING_MODEL,
        classifierModel: SENTIMENT_MODEL,
        engine: "local-onnx",
      },
    };
  } catch (err) {
    console.warn("[local-ml] Falling back to heuristic analysis:", err);
    return {
      emotion: regexScreen.isSevereSelfHarm ? "crisis" : "neutral",
      emotionScore: regexScreen.isSevereSelfHarm ? 0.95 : 0.5,
      sentimentLabel: regexScreen.isFlagged ? "NEGATIVE" : "NEUTRAL",
      sentimentScore: 0.5,
      toxicityScore: regexScreen.toxicityScore ?? 0,
      isDistress: regexScreen.isSevereSelfHarm,
      isCrisis: regexScreen.isSevereSelfHarm,
      embedding: new Array(EMBEDDING_DIMS).fill(0),
      modelInfo: {
        embeddingModel: EMBEDDING_MODEL,
        classifierModel: SENTIMENT_MODEL,
        engine: "fallback",
      },
    };
  }
}

export type MLSafetyScreenResult = SafetyScreenResult & {
  emotion: DetectedEmotion;
  engine: "local-onnx" | "fallback";
};

/**
 * Drop-in ML-powered replacement for regex-only `screenContent` on community
 * posts and replies.
 */
export async function screenContentML(text: string): Promise<MLSafetyScreenResult> {
  const base = screenContent(text);
  const ml = await analyzeTextML(text);

  const isSevereSelfHarm = base.isSevereSelfHarm || ml.isCrisis;
  const isToxicByML = ml.toxicityScore >= 0.72;
  const isFlagged = base.isFlagged || isSevereSelfHarm || isToxicByML;

  let moderationStatus: "safe" | "pending" | "flagged" = base.moderationStatus;
  if (isSevereSelfHarm || isToxicByML) {
    moderationStatus = "flagged";
  } else if (ml.toxicityScore >= 0.55) {
    moderationStatus = "pending";
  }

  let message = base.message;
  if (isSevereSelfHarm && !message) {
    message =
      "Our safety filters noticed you may be in deep distress. You are not alone, and free 24/7 help is available.";
  } else if (isToxicByML && !message) {
    message =
      "This post appears to contain harmful or aggressive language and has been queued for moderation.";
  }

  return {
    isSevereSelfHarm,
    isFlagged,
    moderationStatus,
    toxicityScore: Math.max(base.toxicityScore ?? 0, ml.toxicityScore),
    helplineTriggered: base.helplineTriggered || isSevereSelfHarm,
    message,
    emotion: ml.emotion,
    engine: ml.modelInfo.engine,
  };
}
