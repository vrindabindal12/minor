# MindHaven / Tara — AI, Deep Learning & Vector RAG Architecture Report

> **Scope & Accuracy Note:** Every file path, symbol name, model ID, threshold, schema field, and environment status in this report reflects the exact code observed in `c:\Users\vrind\OneDrive\Desktop\voice agent`.

---

## 1. System Overview

MindHaven / Tara runs a **multi-model AI pipeline** combining **local Deep Learning (ONNX)**, **Vector RAG (Retrieval-Augmented Generation)**, and **cloud Speech + Generative AI** across four user surfaces:

1. **AI Chat (`tara-app/app/api/ai-chat/route.ts` + `tara-app/components/AiChatClient.tsx`)** — Analyzes every user message locally for emotion, sentiment, and crisis risk; retrieves relevant therapy guidance and past user memories from Convex Vector Search; sends the enriched context to Gemini; saves meaningful turns back to long-term vector memory; and displays insight pills (`mlInsights` & `ragContext`) in the chat UI.
2. **Browser Live Voice Calls (`tara-app/app/api/voice/chat/route.ts` + `tara-app/components/VoiceCallClient.tsx`)** — Streams user speech through Deepgram Flux, runs local ONNX emotion/crisis detection and Convex Vector RAG per utterance, generates a Hinglish therapeutic reply via OpenRouter or Gemini, speaks it back via Rumik SILK TTS, and stores voice memories in Convex.
3. **Pipecat WebRTC Voice Server (`tara-app/voice-agent/server/bot.py` + `local_ml_processor.py`)** — Runs a real-time WebRTC audio pipeline with Silero VAD, Deepgram Flux STT, a custom `LocalMLRAGProcessor` frame processor (local Python ONNX emotion + RAG), OpenRouter Cerebras LLM, and Rumik TTS.
4. **Community Sanctuary Moderation (`tara-app/app/api/community/screen/route.ts`, `posts/route.ts`, `posts/[id]/comments/route.ts`, `CommunityClient.tsx`)** — Screens anonymous/public community posts and replies using `screenContentML`, combining rule-based safety checks with local ONNX multilingual crisis/toxicity scoring and DistilBERT sentiment analysis.

---

## 2. What Each AI & ML Model Actually Does (In Simple Words)

Think of the system as a team of **7 specialized helpers**, where each model has one clear job:

1. **Multilingual MiniLM (`Xenova/paraphrase-multilingual-MiniLM-L12-v2`) — "The Meaning & Mood Reader"**
   - **Runs:** Locally on your own server CPU (via ONNX, no internet API needed).
   - **What it actually does in simple words:** It turns any sentence (English or Hinglish like *"bahut ghabrahat ho rahi hai"*) into a list of 384 numbers that represent its *meaning*. Using those numbers, the app does three things:
     - **Reads the user's emotional state** (`crisis`, `anxiety`, `sadness`, `anger`, `positive`, or `neutral`) by checking which emotion example has the closest meaning.
     - **Catches hidden self-harm or toxic posts** in the Community feed even if the user doesn't use exact English keywords.
     - **Finds matching therapy tips & old memories** (RAG) by searching for stored advice and past user messages whose meaning is closest to what the user just said.

2. **DistilBERT (`Xenova/distilbert-base-uncased-finetuned-sst-2-english`) — "The Positive/Negative Tone Checker"**
   - **Runs:** Locally on your own server CPU (via ONNX, no internet API needed).
   - **What it actually does in simple words:** It reads a short message and gives a simple **POSITIVE** or **NEGATIVE** score (how strongly positive or negative the wording sounds). If a message doesn't strongly match a specific emotion like anger or anxiety, this model helps confirm whether the user is still in general distress (for example, `NEGATIVE` with >= 78% confidence).

3. **Silero VAD (`SileroVADAnalyzer`) — "The Silence & Speech Detector"**
   - **Runs:** Inside the Python Pipecat voice server.
   - **What it actually does in simple words:** It listens to the live microphone stream and detects *when the user starts speaking* and *when they pause/finish speaking* (waiting `0.4` seconds of silence), so the voice bot knows when to start thinking and replying without cutting the user off.

4. **Deepgram Speech-to-Text (`nova-3` and `flux-general-multi`) — "The Listener"**
   - **Runs:** Deepgram Cloud API.
   - **What it actually does in simple words:** It turns spoken audio into written text:
     - **`nova-3`** transcribes recorded voice notes sent in AI Chat (`/api/voice/transcribe`).
     - **`flux-general-multi`** listens live during phone/WebRTC voice calls (`VoiceCallClient.tsx` and `bot.py`) and understands mixed Hindi + English (Hinglish) speech in real time.

5. **Google Gemini (`gemini-2.5-flash`) — "The Main Therapist Brain (Web Chat & Browser Calls)"**
   - **Runs:** Google Gemini API (`@google/genai`).
   - **What it actually does in simple words:** It writes the warm, empathetic reply in chat (and in browser voice calls when OpenRouter isn't used). Before it writes a single word, it receives:
     - The counsellor's personality & user's profile,
     - The local ML mood/crisis signal (from MiniLM + DistilBERT),
     - Relevant CBT/grounding techniques and past memories fetched from the database.

6. **OpenRouter / Cerebras (`z-ai/glm-4.7` or `google/gemini-2.5-flash`) — "The Fast Voice Brain"**
   - **Runs:** OpenRouter API (routed through Cerebras in `bot.py` for ultra-low latency).
   - **What it actually does in simple words:** Generates short, fast, conversational Hinglish replies during live voice calls so there is minimal awkward pause while talking on the phone.

7. **Rumik SILK TTS (`muga` and `mulberry`) — "The Voice"**
   - **Runs:** Rumik SILK API (`/api/tts`, `/api/voice/silk-mint`, and `RumikTTSService`).
   - **What it actually does in simple words:** Turns the therapist's written reply into natural-sounding Indian-accented speech:
     - **`mulberry`** is used for chat voice notes (guided by a text voice description like *"warm, reassuring female Indian therapist"* and emotional tone).
     - **`muga`** is used for real-time streaming phone calls (using `[tone]` tags like `[neutral]`).

---

## 3. Where Data Comes From (All Data Sources)

| Data Source | Origin / Location | Format & Contents | How It Enters the System |
| :--- | :--- | :--- | :--- |
| **User Text & Voice-Note Chat** | `tara-app/components/AiChatClient.tsx` | Typed messages or mic recordings transcribed via Deepgram `nova-3` (`/api/voice/transcribe`) | Sent as `messages[]` in `POST /api/ai-chat` and saved to Convex `chatMessages` via `api.chat.appendMessage` |
| **Live Browser Voice Call Transcripts** | `tara-app/components/VoiceCallClient.tsx` | Raw `linear16` PCM audio streamed to Deepgram Flux (`flux-general-multi`, `hi`/`en` hints) over WebSocket | Utterance transcripts sent in `POST /api/voice/chat` and saved to Convex `callTurns` via `api.calls.appendTurn` |
| **Pipecat WebRTC Voice Audio** | `tara-app/voice-agent/server/bot.py` | WebRTC audio (`SmallWebRTCTransport`) -> Silero VAD (`stop_secs=0.4`) -> `DeepgramFluxSTTService` (`flux-general-multi`) | Aggregated into `LLMContextFrame` by `LLMContextAggregatorPair` and processed by `LocalMLRAGProcessor` |
| **Community Posts & Replies** | `tara-app/components/community/CommunityClient.tsx` | Anonymous/public reflections (`<= 1000` chars) and replies (`<= 500` chars) | Screened via `POST /api/community/screen`, `POST /api/community/posts`, or `POST /api/community/posts/[id]/comments` |
| **Counsellor & User Profiles** | Convex (`users`, `counsellors`, `chatProfiles`) | Name, DOB, birth time/place, gender, counsellor specialties, languages, experience, persona prompt, signature | Passed into `POST /api/ai-chat`, `POST /api/voice/chat`, and `bot.py` (`counsellor` payload) to build the base system prompt |
| **Therapeutic Knowledge Base (Web/API)** | `tara-app/lib/therapy-knowledge.ts` (`THERAPY_KNOWLEDGE_BASE`) | **14 structured clinical & MindHaven chunks** across 6 categories (`cbt`, `grounding`, `crisis`, `relationship`, `mindfulness`, `tarot_palmistry`) | Embedded into 384-dim vectors and seeded into Convex `knowledgeChunks` (`api.rag.seedKnowledgeChunks`); also cached in memory as fallback |
| **Therapeutic Knowledge Base (Python Voice Agent)** | `tara-app/voice-agent/server/local_ml_processor.py` (`THERAPY_CHUNKS`) | **6 concise therapeutic chunks** (`CBT Cognitive Reframing`, `5-4-3-2-1 Sensory Grounding`, `4-4-6 Box Breathing`, `Loneliness & Safe Presence`, `Heartbreak & Loss`, `Crisis Support Protocol`) | Embedded on first load in Python and stored in `_LocalModelBundle.knowledge_vecs` for in-memory cosine-similarity search |
| **Long-Term Semantic User Memories** | Convex `userMemories` table (`tara-app/convex/schema.ts`) | Past user turns (`summary` up to 500–600 chars, `emotion`, `source`: `"chat" \| "voice"`, `counsellorSlug`, `embedding`: `float64[384]`) | Written asynchronously via `saveUserTurnMemory` -> `api.rag.saveMemory` whenever `userText.length >= 25`; retrieved across sessions via `api.rag.retrieveContext` |
| **Pretrained ONNX Weights** | Hugging Face Hub (cached in OS temp dir) | Quantized ONNX models + tokenizers (`mindhaven-hf-cache` for Node.js; `mindhaven-py-hf-cache` for Python) | Downloaded once on cold start and reused across requests via `globalThis.__mindhavenML` (Node) or `_BUNDLE` (Python) |

---

## 4. Technical Deep Learning & Scoring Details

### 4.1 Local ONNX Runtimes & Quantization

| Runtime | Libraries | Models | Quantization & Cache |
| :--- | :--- | :--- | :--- |
| **Next.js / Node.js** (`tara-app/lib/local-ml.ts`) | `@huggingface/transformers` + `onnxruntime-node` (listed in `serverExternalPackages` in `next.config.ts`) | `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (`feature-extraction`, `pooling: "mean"`, `normalize: true`, **384 dims**) + `Xenova/distilbert-base-uncased-finetuned-sst-2-english` (`text-classification`, max 512 chars) | `dtype: "q8"` (8-bit quantized ONNX), cached in `os.tmpdir()/mindhaven-hf-cache` |
| **Python Pipecat** (`tara-app/voice-agent/server/local_ml_processor.py`) | `onnxruntime` (`CPUExecutionProvider`) + `huggingface_hub` + `tokenizers` + `numpy` | `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (`onnx/model_quantized.onnx` + `tokenizer.json`, max 256 tokens, **384 dims**) | Quantized ONNX (`model_quantized.onnx`), cached in `tempfile.gettempdir()/mindhaven-py-hf-cache` |

#### How 384-Dimensional Embeddings Are Produced
- **Node.js (`embedText`):** Collapses extra whitespace, trims to `1500` chars, runs the `feature-extraction` pipeline with `{ pooling: "mean", normalize: true }`, and returns a unit-normalized `number[]` of length `384`.
- **Python (`_embed_sync` + `_mean_pool_and_normalize`):** Encodes up to `1000` chars (truncated to `256` tokens), feeds `input_ids`, `attention_mask` (and `token_type_ids` if required by the ONNX graph) into `ort.InferenceSession.run()`, performs attention-masked mean pooling over `last_hidden_state`, and L2-normalizes to a 384-dim `np.ndarray`.

### 4.2 Bilingual Emotion, Crisis & Toxicity Classification

Both `local-ml.ts` and `local_ml_processor.py` embed **bilingual English + Romanized Hinglish prototypes** (`EMOTION_PROTOTYPES` and `TOXIC_PROTOTYPE`) into the 384-dim vector space and score incoming text via **cosine similarity**:

- **`crisis`**: Suicide / self-harm / hopelessness expressions (*"end my life"*, *"Mujhe jeene ka mann nahi hai, marna chahta hoon, sab khatam karna hai"*).
- **`anxiety`**: Panic, racing thoughts, overthinking (*"Bahut ghabrahat ho rahi hai, bechaini hai, tension aur darr lag raha hai"*).
- **`sadness`**: Hopelessness, loneliness, heartbreak (*"Bahut dukh ho raha hai, akela mehsoos ho raha hai, rona aa raha hai"*).
- **`anger`**: Fury, irritation, frustration (*"Bahut gussa aa raha hai, chidh ho rahi hai, dimag kharab ho raha hai"*).
- **`positive`**: Calm, gratitude, relief (*"Aaj achha lag raha hai, shanti mil rahi hai, bahut behtar feel ho raha hai"*).
- **`toxic`** *(Node.js `local-ml.ts`)*: Harassment, insults (*"kill yourself, hate you, Bakwas band kar, bewakoof, ghatiya insaan"*).

#### Decision Thresholds (`analyzeTextML` in `lib/local-ml.ts`)
1. **Parallel Execution:** Computes `embedText(clean)`, DistilBERT sentiment on `clean.slice(0, 512)`, and cached `prototypeVectors` concurrently via `Promise.all(...)`, alongside `screenContent(clean)` (regex safety net in `lib/community-utils.ts`).
2. **Emotion Pick:** Picks the highest cosine similarity across `crisis`, `anxiety`, `sadness`, `anger`, `positive`.
3. **Crisis Override:** `isCrisis = regexScreen.isSevereSelfHarm || crisisSim >= 0.56`. When true, sets `emotion = "crisis"` and `emotionScore = max(bestScore, crisisSim, regexScreen.isSevereSelfHarm ? 0.95 : 0)`.
4. **Low-Confidence Neutral Fallback:** If not crisis and `bestScore < 0.24`, assigns `"positive"` if DistilBERT `sentimentLabel === "POSITIVE"`, otherwise `"neutral"`.
5. **Toxicity Score:** `Math.max(0, Math.min(1, (toxicSim - 0.15) / 0.55), regexScreen.toxicityScore ?? 0)`.
6. **Distress Flag (`isDistress`):** `true` if `isCrisis`, OR `emotion` is `"anxiety" | "sadness" | "anger"`, OR `(sentimentLabel === "NEGATIVE" && topSentiment.score >= 0.78)`.
7. **Error Resilience (`engine: "fallback"`):** If ONNX fails to load or run, `analyzeTextML` returns a 384-dim zero vector and relies on `screenContent(clean)` so chat and community screening keep working.

#### Community Safety Screening (`screenContentML` in `lib/local-ml.ts`)
- `isSevereSelfHarm = base.isSevereSelfHarm || ml.isCrisis`
- `isToxicByML = ml.toxicityScore >= 0.72`
- `moderationStatus`: `"flagged"` if `isSevereSelfHarm || isToxicByML` (or regex flagged); `"pending"` if `ml.toxicityScore >= 0.55`; `"safe"` otherwise.
- `helplineTriggered = base.helplineTriggered || isSevereSelfHarm` — returns `CRISIS_HELPLINES` (Tele-MANAS `14416 / 1800 891 4416`, Vandrevala Foundation `9999 666 555`, iCall `9152987821`).

---

## 5. How Vector RAG & Long-Term Memory Work

### 5.1 Convex Vector Schema (`tara-app/convex/schema.ts`)

1. **`knowledgeChunks` table:**
   - Fields: `slug`, `category` (`"cbt" | "grounding" | "crisis" | "relationship" | "mindfulness" | "tarot_palmistry"`), `title`, `content`, `embedding: float64[]`, `createdAt`.
   - Indexes: `.index("by_slug", ["slug"])` and `.vectorIndex("by_embedding", { vectorField: "embedding", dimensions: 384, filterFields: ["category"] })`.

2. **`userMemories` table:**
   - Fields: `userKey` (`identity.tokenIdentifier`), `counsellorSlug`, `source` (`"chat" | "voice"`), `summary`, `emotion` (optional), `embedding: float64[]`, `createdAt`.
   - Indexes: `.index("by_userKey_and_createdAt", ["userKey", "createdAt"])` and `.vectorIndex("by_embedding", { vectorField: "embedding", dimensions: 384, filterFields: ["userKey"] })`.
   - `callTurns` and `chatMessages` also define optional `emotion` and `emotionScore` fields.

### 5.2 Retrieval & Persistence Lifecycle (`convex/rag.ts` & `lib/rag-server.ts`)

1. **Lazy Knowledge Seeding (`ensureKnowledgeSeeded`):** Checks `api.rag.getKnowledgeStatus`; if fewer than `THERAPY_KNOWLEDGE_BASE.length` (14) chunks exist, embeds `${entry.title}. ${entry.content}` locally and writes them via `api.rag.seedKnowledgeChunks` (idempotent on `slug`).
2. **Vector Search (`retrieveTherapyRAG` -> `api.rag.retrieveContext`):**
   - Queries `knowledgeChunks` via `ctx.vectorSearch("knowledgeChunks", "by_embedding", ...)` (top 2 in chat & voice).
   - When authenticated, queries `userMemories` via `ctx.vectorSearch("userMemories", "by_embedding", ...)` filtered strictly to `userKey` (top 3 in chat, top 2 in voice).
   - Hydrates documents via `internalQuery` (`getKnowledgeByIds` and `getMemoriesByIds`) and sorts by descending similarity score.
3. **In-Memory Vector Fallback (`source: "local-vector-fallback"`):** If Convex vector search is unavailable (for example, schema not pushed yet), `retrieveTherapyRAG` embeds `THERAPY_KNOWLEDGE_BASE` in memory (`ragCache.localKnowledgeEmbeddingsPromise`) and ranks chunks with `cosineSimilarity`.
4. **Prompt Conditioning (`formatMLAndRAGContext`):**
   - Injects `[LOCAL ML EMOTION & SAFETY SIGNAL (...)]` with `detected_emotion`, `emotionScore`, `sentiment`, `distress`, and `crisis_risk`.
   - If `ml.isCrisis`, injects `[CRITICAL SAFETY]` with Tele-MANAS (`14416 / 1800 891 4416`) and Vandrevala (`9999 666 555`).
   - Includes `rag.memories` with `score >= 0.35` and `rag.knowledge` with `score >= 0.2`.
5. **Background Memory Save (`saveUserTurnMemory`):** Non-blocking call after reply generation that stores authenticated user messages (`>= 25` chars, non-zero embedding) in `userMemories`.

---

## 6. End-to-End Architecture & Data Flows

```mermaid
flowchart TD
    subgraph Inputs["User Input Surfaces"]
        ChatUI["AiChatClient.tsx (Text / Voice Note)"]
        VoiceUI["VoiceCallClient.tsx (Deepgram Flux WS)"]
        Pipecat["Pipecat WebRTC (bot.py + DeepgramFluxSTT)"]
        CommUI["CommunityClient.tsx (Posts & Comments)"]
    end

    subgraph LocalML["Tier 1: Local ONNX Deep Learning"]
        NodeML["lib/local-ml.ts\nMiniLM-L12-v2 (384-dim) + DistilBERT SST-2\n+ Regex Safety Net"]
        PyML["local_ml_processor.py\nMiniLM-L12-v2 (onnxruntime CPU)\n+ Cosine RAG"]
    end

    subgraph VectorDB["Convex Vector DB & Memory"]
        KC["knowledgeChunks\n(14 CBT/Grounding/Crisis Docs, 384-dim)"]
        UM["userMemories\n(Per-user Cross-Session Turns, 384-dim)"]
        PostDB["communityPosts / communityComments"]
    end

    subgraph CloudLLM["Tier 2: Cloud LLM & TTS"]
        Gemini["Gemini 2.5 Flash / OpenRouter"]
        Cerebras["OpenRouter Cerebras (GLM-4.7)"]
        Rumik["Rumik SILK TTS (muga / mulberry)"]
    end

    ChatUI -->|"POST /api/ai-chat"| NodeML
    VoiceUI -->|"POST /api/voice/chat"| NodeML
    NodeML -->|"384-dim vectorSearch"| KC
    NodeML -->|"384-dim vectorSearch (authed)"| UM
    KC -->|"Top-k Guidance"| Gemini
    UM -->|"Top-k Past Memories"| Gemini
    NodeML -->|"Emotion/Crisis Signal + RAG Prompt"| Gemini
    Gemini -->|"Reply + mlInsights + ragContext"| ChatUI
    Gemini -->|"Reply + TTS"| VoiceUI
    VoiceUI --> Rumik
    ChatUI --> Rumik
    NodeML -->|"Async saveUserTurnMemory (>=25 chars)"| UM

    Pipecat -->|"LLMContextFrame"| PyML
    PyML -->|"Enriched LLMContextFrame"| Cerebras
    Cerebras --> Rumik

    CommUI -->|"POST /api/community/screen\n/posts /comments"| NodeML
    NodeML -->|"moderationStatus + toxicityScore"| PostDB
    NodeML -->|"If crisis: helplines"| CommUI
```

### Flow Highlights
- **AI Chat (`AiChatClient.tsx` -> `/api/ai-chat`):** Renders `insightLabel` pills below assistant text replies (e.g., `Mood: anxiety · 1 memory · 4-4-4 Box Breathing & Physiological Sigh`) using `mlInsights` and `ragContext`.
- **Browser Voice Call (`VoiceCallClient.tsx` -> `/api/voice/chat`):** Skips ML/RAG/memory persistence on synthetic `"Greet the client..."` kickoff prompts, and mutes microphone frames (`isSpeakingRef`) during bot playback to prevent echo loops.
- **Pipecat Pipeline (`bot.py`):** Runs `transport.input() -> stt -> user_aggregator -> ml_rag_processor -> llm -> tts -> transport.output() -> assistant_aggregator`. `LocalMLRAGProcessor` strips any prior `[LOCAL ML & RAG CONTEXT]` system message before appending the current turn's note.

---

## 7. File Architecture Inventory

### Core ML, Knowledge & RAG Modules
- `tara-app/lib/therapy-knowledge.ts` — Defines `THERAPY_KNOWLEDGE_BASE` (14 curated CBT, grounding, crisis, relationship, mindfulness, and Tarot/Palmistry entries).
- `tara-app/lib/local-ml.ts` — Local ONNX Deep Learning engine (`embedText`, `cosineSimilarity`, `analyzeTextML`, `screenContentML`, `EMBEDDING_DIMS = 384`).
- `tara-app/lib/rag-server.ts` — Server-side RAG orchestration (`ensureKnowledgeSeeded`, `retrieveTherapyRAG`, `saveUserTurnMemory`, `formatMLAndRAGContext`).
- `tara-app/convex/schema.ts` — Defines `knowledgeChunks` and `userMemories` tables with 384-dim `vectorIndex("by_embedding", ...)`.
- `tara-app/convex/rag.ts` — Convex queries, mutations, internal queries, and vector search action (`getKnowledgeStatus`, `seedKnowledgeChunks`, `saveMemory`, `listRecentMemories`, `getKnowledgeByIds`, `getMemoriesByIds`, `retrieveContext`).
- `tara-app/next.config.ts` — Configures `serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node"]`.

### API Routes & UI Integrations
- `tara-app/app/api/ai-chat/route.ts` — Runs `analyzeTextML`, `retrieveTherapyRAG`, `formatMLAndRAGContext`, `saveUserTurnMemory`, Gemini generation, and returns `mlInsights` + `ragContext`.
- `tara-app/app/api/voice/chat/route.ts` — Runs `analyzeTextML`, `retrieveTherapyRAG`, `formatMLAndRAGContext`, `saveUserTurnMemory`, OpenRouter/Gemini generation, and returns `mlInsights` + `ragContext`.
- `tara-app/app/api/community/screen/route.ts` — Authenticated endpoint exposing `screenContentML` + `CRISIS_HELPLINES`.
- `tara-app/app/api/community/posts/route.ts` — Screens new community posts with `screenContentML` (with `screenContent` fallback).
- `tara-app/app/api/community/posts/[id]/comments/route.ts` — Screens new community replies with `screenContentML` (with `screenContent` fallback).
- `tara-app/components/community/CommunityClient.tsx` — Calls `POST /api/community/screen` before `createPostMutation` (with client-side `screenContent` fallback).
- `tara-app/components/AiChatClient.tsx` — Displays `insightLabel` badges built from `mlInsights` and `ragContext`.

### Python Pipecat Voice Server
- `tara-app/voice-agent/server/local_ml_processor.py` — `LocalMLRAGProcessor(FrameProcessor)` and `analyze_and_retrieve_sync` using `onnxruntime`, `huggingface_hub`, `tokenizers`, and `numpy`.
- `tara-app/voice-agent/server/bot.py` — Places `LocalMLRAGProcessor()` in the Pipecat `Pipeline` between `user_aggregator` and `llm`.

---

## 8. Current Environment & Verification Status

Observed directly in the workspace:

| Component | Current Status | Details & Next Action Required |
| :--- | :--- | :--- |
| **Python Voice Agent Venv** (`tara-app/voice-agent/server/.venv`) | **Packages Installed** | `onnxruntime` (1.24.4), `huggingface_hub` (1.16.1), `tokenizers` (0.22.2), `numpy` (2.4.6), and `pipecat_ai` (1.2.1) are present in `.venv/Lib/site-packages`. |
| **Node.js ML Package** (`@huggingface/transformers`) | **Not Yet Installed** | `tara-app/package.json` and `tara-app/node_modules/@huggingface/transformers` do not contain `@huggingface/transformers` yet. Until installed, `local-ml.ts` runs in `engine: "fallback"` mode (regex + zero embeddings). |
| **Convex Schema & Codegen** (`convex/_generated/api.d.ts`) | **Pending Codegen / Push** | `convex/_generated/api.d.ts` does not yet include `api.rag`. Until `convex dev` / `convex codegen` runs, TypeScript checks referencing `api.rag.*` will fail and `rag-server.ts` uses `local-vector-fallback`. |
| **Build & Live Tests** | **Pending** | Once `@huggingface/transformers` is installed and Convex codegen/push completes, run `npx tsc --noEmit`, `npm run build`, and live tests across `/api/ai-chat`, `/api/voice/chat`, `/api/community/screen`, and `bot.py`. |

### Commands to Complete Setup & Verify
Run inside `tara-app/`:
1. Install Node.js ONNX Transformers: `pnpm add @huggingface/transformers` (or `npm install @huggingface/transformers`)
2. Push schema & regenerate Convex types: `npx convex dev --once` (or `npx convex codegen`)
3. Verify TypeScript & Next.js build: `npx tsc --noEmit` and `npm run build`
