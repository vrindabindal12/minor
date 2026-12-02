# MindHaven / Tara — 10-Slide Presentation & Speaker Script Guide

> **How to use this file:** This guide is arranged **strictly slide-by-slide (Slide 1 to Slide 10)** to match your 10-slide Google Slides deck. Every slide includes **What to Speak on This Slide** (in simple, natural, presentation-ready words with real-life examples) plus **Deep-Dive Explanations** (covering *why* each design choice is better, *how* WebRTC connects, *how* privacy & safety work, and *why* those specific Indian crisis helplines are used).

---

## SLIDE 1 — Introduction: *MindHaven*

**On Screen:** `01 / THE PROBLEM` (Stigma & Privacy, Language & Cultural Barriers, Disconnected Support) · `02 / OUR SOLUTION` (6 Ecosystem Cards) · `TECHNOLOGY STACK` Strip.

### What to Speak on Slide 1

> *"Good morning/afternoon everyone. Today I’m presenting **MindHaven** — A Private, Culturally Grounded Mental Health and Emotional Wellbeing Platform, powered by our AI companion **Tara**.*
>
> *Let’s start with why we built this, looking at the **three problems on the left** of the slide.*
>
> *First, **stigma and privacy**: millions of people deal with anxiety, heartbreak, academic pressure, and loneliness—often late at night when nobody is around—but they stay silent because they fear judgement or exposure. They need a space where they can open up without worrying about being identified.*
>
> *Second, **language and cultural barriers**: when someone in India is hurting, they don’t speak in stiff, textbook English. They naturally speak in **Hinglish**—mixing Hindi and English together, like 'Bahut ghabrahat ho rahi hai' or 'Dimag bilkul kaam nahi kar raha.' Generic chatbots miss the emotional weight hidden inside those everyday phrases.*
>
> *Third, **disconnected support**: right now, people have to jump between one app for AI chat, another for voice calls, another for therapy tips, and another for talking to peers. Switching between disconnected services breaks the experience.*
>
> *On the **right side**, you can see **our solution**: one connected emotional wellbeing ecosystem with six integrated experiences:*
> 1. ***AI Chat & Voice Notes** where users type or record natural Hindi/English voice notes.*
> 2. ***Live AI Voice Calls** for real-time phone-style support when typing feels hard.*
> 3. ***Anonymous Community** where users support each other safely under generated pseudonyms.*
> 4. ***Kindred Connect** for 1-on-1 anonymous peer audio and video conversations.*
> 5. ***Remedies Sanctuary** combining Daily Tarot, Hastha Rekha, and practical grounding tools.*
> 6. ***Local AI & Memory**, where local ONNX models read emotion and meaning while Vector RAG retrieves therapy guides and past user memories.*
>
> *And across the bottom is our full-stack foundation—Next.js 16, React 19, TypeScript, Convex, Better Auth, WebRTC, ONNX, Deepgram, Gemini, Cerebras, and Rumik SILK. Let’s walk through how each part works—starting with how MindHaven personalizes every counsellor on Slide 2."*

---

## SLIDE 2 — Counsellor Discovery & Personalisation: *A Personalised Counselling Experience*

**On Screen:** `01 / DISCOVER` (`dashboard/page.tsx` → `fetchAuthQuery(api.counsellors.list)`, 5 Filter Chips, URL params `category`, `mode`, `q`) · `02 / DYNAMIC PERSONA ENGINE` (Counsellor Profile + User Profile → `buildSystemPrompt()`, `computeAge()`, `pickSalutation()`) · **Age Personalisation Panel** (`<25 beta`, `25–39 bhai/behen`, `40–59 ji`, `60+ uncleji/auntyji`) · `03 / IN PRACTICE` (**Arjun's Example**).

### What to Speak on Slide 2

> *"On **Slide 2**, let’s look at how a user starts their journey.*
>
> *Instead of forcing every person to talk to one generic robot, our **Discover** section at the top pulls a curated directory of specialized counsellor personas from the Convex `counsellors` table using `fetchAuthQuery(api.counsellors.list)`. Users can filter by Mental Health Category, Languages, Experience, Featured or New guides, or search directly—and those filters stay cleanly represented in URL parameters (`category`, `mode`, and `q`).*
>
> *Now look at the **middle section — our Dynamic Persona Engine**. Two profiles come together inside `buildSystemPrompt()`:*
> - *On the left is the **Counsellor Profile**—their `specialties`, `languages`, `experienceYears`, `rating`, `waitMinutes`, `hometown`, `region`, a comforting `signature` phrase they slip in naturally once per conversation, and their `personaPrompt`.*
> - *On the right is the **User Profile**—their display name, gender, date of birth, and birth place.*
>
> *Now you might wonder: **Why do we collect the user’s date of birth?** Look at the big panel right below—we don’t ask for it for decoration. Our backend function `computeAge()` calculates the user’s age from their date of birth, and `pickSalutation()` uses that age and gender to pick a culturally natural Indian way of addressing them:*
> - *Below 25 → **'beta'***
> - *25 to 39 → **'bhai'** or **'behen'***
> - *40 to 59 → **'ji'***
> - *60 and above → **'uncleji'** or **'auntyji'***
>
> *Let’s make this concrete with **Arjun’s real-life example** at the bottom of the slide. Arjun is a 22-year-old college student stressed about campus placements. He filters for stress and anxiety counsellors who speak Hinglish and picks a mentor-like guide. Because MindHaven already knows his name and date of birth, Tara greets him naturally right away: **'Namaste Arjun beta, batayein aaj mann mein kya chal raha hai?'**—without awkwardly asking for his name or age again."*

### Deep-Dive Note: What Is a `personaPrompt`, Why Use It & Why Is It Better?
*(Use this explanation if someone asks about the `personaPrompt` field on Slide 2.)*
- **What it is:** In normal AI apps, developers write one generic prompt like *"You are a helpful assistant"*, which makes the bot sound like Wikipedia—cold, preachy, and repetitive. In MindHaven, `buildSystemPrompt()` combines **6 layers**:
  1. **Counsellor identity (`personaPrompt` + background):** E.g., counsellor *Pratyuksha Trivedi* (18 years experience, Varanasi) has a `personaPrompt` instructing the AI to speak like a Banaras-trained Tarot reader and psychologist combining CBT reframing with breath guidance, and using her signature phrase: *"Beta, cards aur mind dono ek hi baat keh rahe hain — thoda sa saans lijiye, hum milke samjhenge."*
  2. **User profile (`buildClientBlock`):** Name, gender, age-appropriate salutation (`beta`/`bhai`/`behen`/`ji`/`uncleji`/`auntyji`).
  3. **Strict Language Rules (`LANGUAGE_RULES`):** Forces **Roman-script Hinglish** (writing Hindi phonetically in English letters, never Devanagari) so both users and Text-to-Speech engines pronounce Hindi smoothly.
  4. **Clinical Rules (`MENTAL_HEALTH_RULES`):** Tells the AI to validate pain *before* offering solutions, avoid fake *"just think positive"* toxic positivity, and keep replies to **1–3 short spoken sentences** with zero emojis or bullet lists.
  5. **Live Mood + RAG Context:** Attaches the user's real-time local emotion score and retrieved therapy guides/memories.
  6. **Hardcoded `SAFETY GUARD`:** Forces immediate crisis empathy and Indian helpline numbers if self-harm is detected.
- **Why it is better:** It eliminates robotic essay responses, prevents harmful toxic positivity, and ensures a 22-year-old student and a 60-year-old elder receive culturally respectful, natural support.

---

## SLIDE 3 — AI Chat, Voice Notes & Audio Responses: *Inside Every Conversation with Tara*

**On Screen:** 6-Step Workflow (`AiChatClient.tsx` → `Deepgram nova-3` `/api/voice/transcribe` → `POST /api/ai-chat` → `analyzeTextML()` → `retrieveTherapyRAG()` → `Gemini 2.5 Flash` Temp `0.7`, Max tokens `360`) · Bottom Left (**Insight Pills**: `Mood: anxiety`, `1 memory`, `4-4-4 Box Breathing`) · Bottom Right (**TTS**: `/api/tts → Rumik SILK` `mulberry`) · `02 / REAL-LIFE EXAMPLE` (**Sneha — 1:00 AM, hostel room**).

### What to Speak on Slide 3

> *"Moving to **Slide 3**, let’s trace what happens inside every text or voice-note conversation with Tara.*
>
> *Across the top, you can follow the **6-step pipeline** from left to right:*
> - ***Step 1 — User Input:** Inside `AiChatClient.tsx`, users can either type a message OR record a voice note when they are too tired or overwhelmed to type.*
> - ***Step 2 — Voice Transcription:** If they send a voice note, `/api/voice/transcribe` sends it to **Deepgram `nova-3`**, which transcribes mixed Hindi and English speech into text and feeds it into the exact same pipeline.*
> - ***Step 3 — Chat Endpoint (`POST /api/ai-chat`):** First, it checks authentication and slices the last **12 conversation turns** (capped at 2,000 characters each) so Gemini stays focused without wasting tokens.*
> - ***Step 4 — Local Analysis (`analyzeTextML()`):** Before calling any cloud AI, our local ONNX models check the latest message for emotion, sentiment, crisis risk, and meaning.*
> - ***Step 5 — Vector RAG (`retrieveTherapyRAG()`):** Using that meaning vector, it pulls the **top 2 matching therapy guides** and up to **3 relevant past memories** belonging to that user.*
> - ***Step 6 — AI Response (`Gemini 2.5 Flash`):** With `Temperature: 0.7` and `Max output tokens: 360`, Gemini receives everything and writes a short, warm, conversational reply—usually just **1 to 2 sentences**.*
>
> *Now look at the bottom half of the slide:*
> - *On the **bottom left**, we show **Insight Pills** below the reply—like `Mood: anxiety`, `1 memory`, and `4-4-4 Box Breathing`—so the user actually understands why Tara responded that way.*
> - *On the **bottom right**, if the user wants to listen instead of read, `/api/tts` calls **Rumik SILK (`mulberry` model)** to speak the reply in a warm, reassuring Indian voice.*
>
> *In **Sneha’s real-life example** at the bottom: it’s 1:00 AM in her hostel room, and she sends a voice note saying, **'Aaj bahut akela feel ho raha hai, kisi se baat karne ka mann nahi kar raha.'** Deepgram transcribes it, local ML catches sadness, Vector RAG pulls relevant support, Gemini validates her exhaustion gently without toxic positivity, and Rumik lets her hear that comfort aloud."*

---

## SLIDE 4 — Live AI Voice Calls: *Real-Time Voice Conversations with Tara*

**On Screen:** Left Panel (`PIPELINE A / BROWSER`: `VoiceCallClient.tsx` → `/api/voice/chat` → `linear16` PCM → Deepgram `flux-general-multi` WS → Local ML + RAG → OpenRouter/Gemini → Ephemeral Rumik SILK WS + `isSpeakingRef` + greeting optimization) · Right Panel (`PIPELINE B / PYTHON SERVER`: `voice-agent/server/bot.py` → `SmallWebRTC` `/api/offer` → `Silero VAD stop_secs=0.4` → Deepgram Flux → `LocalMLRAGProcessor` → `OpenRouterCerebrasLLMService` `z-ai/glm-4.7` / Gemini 2.5 Flash → `RumikTTSService` `muga`) · Bottom Strip (`/api/voice/silk-mint` & `/api/offer`) · **Riya — 11:30 PM Example**.

### What to Speak on Slide 4

> *"On **Slide 4**, what if someone is panicking and even tapping buttons in chat feels impossible? That’s why we built **Live AI Voice Calls** using **two dedicated voice pipelines**.*
>
> *Before looking at the two panels, let’s answer a key question: **Why WebSockets / WebRTC instead of normal HTTP requests?** Normal HTTP requests work like sending letters through the post—you record a file, upload it, wait, and download a reply, creating 4–8 seconds of awkward silence. **WebRTC and streaming WebSockets** open a direct, continuous audio highway so conversation flows naturally in real time.*
>
> *On the **left panel is Pipeline A — our In-Browser Live Call (`VoiceCallClient.tsx`)**:*
> - *The browser captures the mic as `linear16` PCM audio and streams it directly over WebSocket to **Deepgram `flux-general-multi`** with Hindi and English hints.*
> - *When an utterance finishes, `/api/voice/chat` runs Local ML + Vector RAG and sends it to OpenRouter or Gemini.*
> - *Then `/api/voice/silk-mint` keeps our secret `SILK_API_KEY` safely on the server and generates a temporary one-shot WebSocket token so Rumik SILK speaks back cleanly.*
> - *Notice two smart engineering touches: **`isSpeakingRef`** mutes outgoing mic frames while Tara is talking so she never hears her own echo, and synthetic openers like `'Greet the client...'` skip unnecessary ML and memory writes.*
>
> *On the **right panel is Pipeline B — our Dedicated Python Pipecat WebRTC Server (`bot.py`)**:*
> - *First, **`SmallWebRTC`** connects the browser and Python agent via `/api/offer` (with middleware converting `requestData` to `request_data` so the counsellor payload is never dropped). As soon as the audio track is up, the bot introduces itself warmly in Roman-script Hinglish.*
> - *Second, **Silero VAD** listens with `stop_secs=0.4`—meaning it waits 0.4 seconds of silence before treating a turn as finished, so it doesn’t cut the user off mid-breath.*
> - *Third, **Deepgram Flux** transcribes live Hinglish speech.*
> - *Fourth, **`LocalMLRAGProcessor`** strips any old ML note, scores the current turn locally, and attaches fresh therapy context.*
> - *Fifth, **`OpenRouterCerebrasLLMService`** runs `z-ai/glm-4.7` (with Gemini 2.5 Flash also supported) for ultra-low-latency replies.*
> - *Sixth, **`RumikTTSService`** speaks back using the `muga` model.*
>
> *Look at **Riya’s real-life example** at the bottom: at 11:30 PM before her final exam, Riya calls and says, **'Hello, mujhe bahut ghabrahat ho rahi hai, saans lene mein dikkat ho rahi hai.'** Silero VAD waits respectfully, Deepgram transcribes, Local ML flags anxiety, RAG retrieves 5-4-3-2-1 Sensory Grounding, and Rumik calmly speaks back: **'Riya, main yahin hoon. Pehle apne dono pair zameen par rakhiye aur mere saath ek dheere lambi saans lijiye.'***"

---

## SLIDE 5 — The Core AI Engine: *The Intelligence Behind Tara*

**On Screen:** 3-Layer Diagram (Local ONNX Processing → Convex Vector Search → Enriched AI Context) · Card A (Multilingual MiniLM `paraphrase-multilingual-MiniLM-L12-v2`, 1,500 chars, 384-dim, L2-normalised) · Card B (DistilBERT `distilbert-base-uncased-finetuned-sst-2-english`, 512 chars, `POSITIVE`/`NEGATIVE`) · Node.js Strip (`@huggingface/transformers`, `onnxruntime-node`, `q8`, `Promise.all()`, `globalThis.__mindhavenML`) · Python Card (`onnxruntime` CPU, `model_quantized.onnx`, 1,000 chars, 256 tokens, mean pooling, `_BUNDLE`) · Fallback Card (`engine: fallback`) · Vector RAG Cards (`knowledgeChunks` 14 docs / 6 categories `>= 0.2`; `userMemories` 25–600 chars, `>= 0.35`, `userKey` filter) · **Kabir's Example**.

### What to Speak on Slide 5

> *"Now on **Slide 5**, let’s open the hood and look at **the intelligence behind Tara**.*
>
> *Across the top are our **three layers**: every user message first runs locally on our server CPU via **8-bit quantized ONNX models**; then that meaning vector searches **Convex Vector Search**; and finally the enriched context goes to the cloud LLM. Why run local ONNX models instead of paying a cloud API for every emotion check? Because it is **free per message**, runs in **milliseconds**, works even without a third-party sentiment API, and keeps emotion/toxicity scoring on our own server.*
>
> *Below that, you see our **two local models** working side-by-side:*
> - ***Multilingual MiniLM (`paraphrase-multilingual-MiniLM-L12-v2`):** Think of MiniLM as turning any English or Hinglish sentence (up to 1,500 characters) into a **384-number meaning fingerprint** (an L2-normalized 384-dimensional vector). Because it understands meaning across languages, 'I am panicking' and 'Bahut ghabrahat ho rahi hai' produce very similar 384 numbers!*
> - ***DistilBERT (`distilbert-base-uncased-finetuned-sst-2-english`):** Reads up to 512 characters and gives an independent `POSITIVE` or `NEGATIVE` confidence score.*
>
> *In **Node.js**, we load both models in parallel using `Promise.all()`, `q8` quantization, and cache them in `globalThis.__mindhavenML` so subsequent requests are instant. In our **Python voice server**, `onnxruntime` loads `model_quantized.onnx` on CPU (up to 1,000 chars / 256 tokens), applies attention-masked mean pooling and L2 normalization, and caches it in `_BUNDLE`. And if ONNX ever fails to load, our **Graceful Fallback (`engine: fallback`)** drops safely to regex checks and a zero vector so the app never crashes.*
>
> *At the bottom is our **Vector RAG** database layer:*
> - ***`knowledgeChunks`** stores **14 curated therapy and cultural guides** across 6 categories (`cbt`, `grounding`, `crisis`, `relationship`, `mindfulness`, `tarot_palmistry`) and pulls matches with similarity `>= 0.2`.*
> - ***`userMemories`** asynchronously saves user turns of at least **25 characters** (up to 600 chars) across both chat and voice, retrieving past memories with similarity `>= 0.35`, **strictly filtered by `userKey`** so one user’s memories can never leak to another user.*
>
> *Look at **Kabir’s real-life example** at the bottom: on Tuesday he vented in AI Chat about pressure from his manager. Three days later on Friday, he starts a voice call and just says, **'Office mein aaj phir wahi sab ho raha hai, dimag kharab ho gaya.'** Without him repeating Tuesday’s story, Vector RAG matches Tuesday’s memory and pulls CBT Cognitive Reframing—letting Tara ask: **'Kabir, manager ke pressure ki wajah se jo frustration Tuesday ko thi, kya aaj bhi wahi baat trigger kar rahi hai?'***"

---

## SLIDE 6 — Call History & Data Storage: *Every Conversation Has Context. Every Data Layer Has a Purpose.*

**On Screen:** Column 1 Application Records (`users`, `counsellors`, `chatMessages`, `calls`, `callTurns`, `community posts`, `connectRooms`) · Column 2 Semantic Memory (`knowledgeChunks`, `userMemories`, `.vectorIndex("by_embedding", ...)`) · Column 3 Media & Voice Privacy (Convex `_storage` via `generateProfileUploadUrl` + **No Raw Live Audio Retention**) · Bottom Call History (`Voice Session → calls record → callTurns records`) · **Meera's Example**.

### What to Speak on Slide 6

> *"On **Slide 6**, let’s answer a very common architecture question: **How and in what format do we store all of our data, and how do we protect voice privacy?***
>
> *Everything is organized cleanly across **three columns in Convex**:*
> 1. *In **Column 1 — Application Records**, structured app data (`users`, `counsellors`, `chatMessages`, `calls`, `callTurns`, community posts, and `connectRooms`) is stored as **typed JSON-like document tables** with timestamps and indexed lookups.*
> 2. *In **Column 2 — Semantic Memory**, `knowledgeChunks` and `userMemories` store **384-dimensional `float64` vector arrays** indexed via `.vectorIndex("by_embedding", ...)` so Tara can search by meaning in milliseconds.*
> 3. *In **Column 3 — Files & Voice Privacy**, profile photos are uploaded securely into **Convex `_storage`** via `generateProfileUploadUrl`. And here is the most important privacy promise on this slide: **No Raw Live Audio Retention**. Live call audio streams through memory for real-time speech recognition and is immediately discarded—we **never** save `.wav` or `.mp3` recordings of someone crying on disk or in the database. We only store the written text transcripts and short memory summaries.*
>
> *At the bottom, you see how **Call History** links `calls` (session duration and counsellor info) to individual `callTurns` (each spoken turn with its detected `emotion` and `emotionScore`).*
>
> *In **Meera’s real-life example**: after a late-night voice call, Meera opens Call History the next morning to re-read the exact grounding reminder that calmed her down—knowing her raw voice audio was never stored anywhere."*

---

## SLIDE 7 — Community Sanctuary & AI Moderation: *Community Sanctuary*

**On Screen:** Left Column (`01 / SHARE WITHOUT STIGMA`: 6 Circles, `1,000` char post / `500` char reply limits, `generatePseudonym` 32×32 = 1,024 combinations, server-level identity protection `getPosts`/`getPostById` checking `!post.isAnonymous`, `authorImage: null`, flagged posts hidden) · Right Column (`02 / AUTOMATED MODERATION`: `screenContentML()` → Rule-based + MiniLM + DistilBERT → `SAFE < 0.55`, `PENDING 0.55 to < 0.72`, `FLAGGED >= 0.72 or severe self-harm`) · Bottom (**Aarav's Example**).

### What to Speak on Slide 7

> *"On **Slide 7**, healing doesn’t only happen one-on-one—people also heal when they see they aren’t alone. That’s our **Community Sanctuary**.*
>
> *On the **left side**, users can join topic Circles like Anxiety, Late-Night Venting, Career Stress, Relationships, Mindfulness, and Gratitude, write posts up to 1,000 characters, and leave replies up to 500 characters.*
>
> *Notice how **privacy is enforced at the database level**, not just hidden in CSS:*
> - *Our `generatePseudonym()` helper combines 32 calm adjectives and 32 nature nouns (1,024 combinations like `QuietRiver`, `AmberLantern`, `QuietFern`, `MoonlitHarbor`).*
> - *When `getPosts` and `getPostById` fetch posts from Convex, they query the `users` table **only when `!post.isAnonymous`**. For anonymous posts, the server returns the pseudonym and sets `authorImage: null`, so the real author’s identity never even enters the browser response. And flagged posts are hidden from everyone except their author.*
>
> *On the **right side**, every single post and reply passes through **`screenContentML()`** before publication—combining rule-based checks with MiniLM toxicity similarity and DistilBERT:*
> - *Below `0.55` (with no crisis) → **`SAFE`**, published normally.*
> - *`0.55` to below `0.72` → **`PENDING`**, held for moderation review.*
> - *`0.72` or above, or severe self-harm → **`FLAGGED`**, hidden from public feeds—and if self-harm is detected, a crisis alert with one-tap `tel:` call buttons for Indian helplines immediately appears for that user.*
>
> *In **Aarav’s real-life example**: Aarav posts anonymously, **'Feeling completely burnt out and invisible at work.'** Peers can comfort him safely, while if a troll replies **'Bakwas band kar, bewakoof'**, our multilingual Hinglish toxicity screening catches it before it hurts anyone."*

---

## SLIDE 8 — Kindred Connect: *Kindred Connect*

**On Screen:** 5-Step Matchmaking Flow (`01 JOIN` `sessionStorage` `user_xxxxxxxx` → `02 ENTER QUEUE` `connectQueue` → `03 FIND A PEER` `120,000 ms` 2-min window → `04 CREATE ROOM` `connectRooms` → `05 START CONVERSATION`) · WebRTC Signalling & Media Diagram (`Browser A → Convex connectSignals → Browser B` with `SDP Offer`, `SDP Answer`, `ICE Candidates`, `Leave` + `STUN: stun.l.google.com:19302` + `Direct P2P Audio/Video`) · 3 Cards (Anonymous Identity, Live Controls, Icebreaker Prompts) · **Rohan's Example**.

### What to Speak on Slide 8

> *"On **Slide 8**, what if someone doesn’t want an AI or a public post—they just want to talk 1-on-1 with another real human who understands, without revealing who they are? That is **Kindred Connect**.*
>
> *Look at the **5 numbered matchmaking steps** across the middle:*
> 1. *When a user clicks Connect, the browser creates a temporary session identity (`user_xxxxxxxx`) stored only in `sessionStorage`.*
> 2. *They receive a random pseudonym and enter Convex **`connectQueue`**.*
> 3. *The backend looks for another waiting peer active within the last **2 minutes (`120,000 ms`)**—filtering out yourself.*
> 4. *Convex pairs both users into a private **`connectRooms`** record as `caller` and `callee`.*
> 5. *Then **WebRTC** connects their browsers directly for live video and audio!*
>
> *Why WebRTC here, and how does the call actually connect? Sending live video through a central server would add delay and hurt privacy. Instead, as shown in the **WebRTC architecture diagram**, Convex **`connectSignals`** acts only as the matchmaker—exchanging the `SDP Offer`, `SDP Answer`, `ICE Candidates` (using Google’s STUN server `stun.l.google.com:19302` to navigate Wi-Fi/NAT), and `Leave` signals. Once connected, **audio and video travel directly peer-to-peer between Browser A and Browser B**, alongside optional text messages in `connectMessages`.*
>
> *Below, users have full comfort controls: mute mic, turn camera on/off, skip to a new peer, report misconduct, and use **Icebreaker Prompts** so nobody feels awkward starting.*
>
> *In **Rohan’s real-life example**: Rohan just moved to a new city and feels lonely on Sunday night. He joins as `'SilentWillow'`, gets matched with `'AmberHorizon'`, keeps his camera off until he’s comfortable, clicks the icebreaker **'What’s one small thing that brought you comfort today?'**, and enjoys a genuine, stigma-free human conversation."*

---

## SLIDE 9 — Remedies Sanctuary: *Remedies Sanctuary*

**On Screen:** 3 Feature Cards (`01 / SELF-REFLECTION` Daily Tarot — Archetypal Guidance, Gentle Affirmation, Reflective Inquiry · `02 / CULTURAL REFLECTION` Palm Reading / Hastha Rekha — Heart, Head, `Jeevana Rekha`, `Bhagya Rekha` · `03 / PRACTICAL EXERCISES` Grounding Toolkit — 4-7-8 Nervous System Reset, 5-4-3-2-1 Sensory Grounding, Cognitive Thought Defusion, Self-Compassion Break) · Technical Strip (`/dashboard/remedies` + `knowledgeChunks` `tarot_palmistry` & `grounding`) · **Ananya's Example**.

### What to Speak on Slide 9

> *"On **Slide 9**, we have our **Remedies Sanctuary**—where cultural familiarity meets practical psychology.*
>
> *In India, many people turn to Tarot or Hastha Rekha (palm reading) when they feel anxious or uncertain about life. Rather than ignoring that, we created three thoughtful self-care tabs:*
> 1. ***Daily Tarot:** Users draw Major Arcana cards like The Star, Strength, or The Hermit—each paired with Archetypal Guidance, a Gentle Affirmation, and a Reflective Journal Inquiry. Importantly, we present Tarot clearly as a **self-reflection tool, not a scientific prediction**.*
> 2. ***Palm Reading (Hastha Rekha):** Introduces the Heart Line, Head Line, Life Line (`Jeevana Rekha`), and Fate Line (`Bhagya Rekha`) as gentle mindfulness reminders about emotional boundaries, rest, and personal agency.*
> 3. ***Grounding Toolkit:** Gives four practical, evidence-based exercises users can follow immediately—the **4-7-8 Nervous System Reset**, **5-4-3-2-1 Sensory Grounding**, **Cognitive Thought Defusion**, and **The Self-Compassion Break**.*
>
> *As shown in the technical strip, the Remedies UI runs cleanly in React client state at `/dashboard/remedies`, while related guidance lives in Convex `knowledgeChunks` under `tarot_palmistry` and `grounding` so Tara can also bring these same exercises into chat and voice conversations.*
>
> *In **Ananya’s real-life example**: at bedtime, Ananya doesn’t want a long conversation. She draws The Star card for a calming thought, opens the Grounding tab, and finishes three slow cycles of 4-7-8 breathing before going to sleep."*

---

## SLIDE 10 — Safety, Architecture & Conclusion: *Built for Context. Designed for Privacy.*

**On Screen:** Top Left (`01 / SAFETY ENGINE`: 6 states `crisis`, `anxiety`, `sadness`, `anger`, `positive`, `toxic` + thresholds `0.24`, `0.78`, `0.56`) · Top Right (Toxicity Formula `Math.max(0, Math.min(1, (toxicSim - 0.15) / 0.55), regexScore)` + `SAFE < 0.55`, `PENDING 0.55–<0.72`, `FLAGGED >= 0.72 or severe self-harm`) · Crisis Response Panel (`[CRITICAL SAFETY]`, `Tele-MANAS: 14416 / 1800 891 4416`, `Vandrevala Foundation: 9999 666 555`, `iCall: 9152987821`) · Centre (`02 / FULL-STACK ARCHITECTURE` 8 Layers + Kindred Connect side-path) · Bottom 4 Tech Cards (Frontend, Backend, AI & Voice, Payments `@dodopayments/convex` & React Email) · Final Takeaway (**"More than an LLM wrapper"**).

### What to Speak on Slide 10

> *"Finally, on **Slide 10**, let’s bring together **safety, privacy, and our complete full-stack architecture**.*
>
> *Look at the **top left — our Bilingual Safety Engine**. Using MiniLM vectors and DistilBERT, `analyzeTextML` and `screenContentML` evaluate six states (`crisis`, `anxiety`, `sadness`, `anger`, `positive`, `toxic`) with strict thresholds:*
> - *If the top emotion match is weak (below **`0.24`**), it falls back cleanly to `positive` or `neutral` using DistilBERT.*
> - *If DistilBERT sees `NEGATIVE` tone with **`0.78` (78%) or higher confidence**, `isDistress` triggers gentle therapeutic support.*
> - *And if either our keyword regex matches severe self-harm OR `crisis` similarity reaches **`0.56` or higher**, the **Crisis Override** activates immediately.*
>
> *On the **top right**, you see our **Toxicity Formula**: `Math.max(0, Math.min(1, (toxicSim - 0.15) / 0.55), regexScore)`. It combines semantic meaning similarity with rule-based checks to classify content cleanly as `SAFE` (`< 0.55`), `PENDING` (`0.55` to `< 0.72`), or `FLAGGED` (`>= 0.72` or severe self-harm).*
>
> *Now look at the **red Crisis Response Panel**—how does it connect to emergency help, and **why these exact numbers**?*
> - *When crisis is detected in AI Chat or Voice Calls, **`[CRITICAL SAFETY]`** is injected directly into the AI prompt so the counsellor immediately responds with care and shares verified helpline numbers; in Community Sanctuary, it pops up an alert with **one-tap `Call` (`tel:`) links** right on screen (without ever secretly auto-dialing behind the user’s back).*
> - *And **why these 3 Indian numbers?** **Tele-MANAS (`14416` / `1800 891 4416`)** is the official Government of India 24/7 toll-free multilingual mental health helpline with an easy 5-digit code; **Vandrevala Foundation (`9999 666 555`)** is a trusted 24/7 free NGO backup; and **iCall (`9152987821`)** is TISS’s well-known psychosocial helpline.*
> - *We also state clearly: AI support does **not** replace professional therapy or emergency services—it bridges users safely toward human help when needed.*
>
> *In the **centre**, you see all **8 architecture layers** working together—from Next.js 16 and Better Auth, through Convex storage & vector indexes, local ONNX 384-dim intelligence, `knowledgeChunks` & `userMemories` (with `userKey` isolation), Gemini 2.5 Flash & OpenRouter/Cerebras, and voice services (Deepgram, Silero VAD, SmallWebRTC, Rumik SILK)—plus our side-path for Kindred Connect P2P WebRTC and Dodo Payments (`@dodopayments/convex`) with React Email.*
>
> *To close with our **final takeaway**: **MindHaven is much more than an LLM wrapper.** It is a privacy-first, Hinglish-fluent emotional support ecosystem combining local ONNX intelligence, 384-dimensional Vector RAG memory, real-time WebRTC voice calls, culturally adaptive counsellor personas, anonymous peer support, and multi-layer safety.*
>
> *Thank you so much—I’d be happy to take your questions or show a live demo!"*

---

## Quick Judge Q&A Cheat Sheet (Keep Ready for Questions)

1. **"Why run local ONNX AI models instead of just asking Gemini to detect emotions?"**
   - *"Three reasons: **speed, cost, and privacy**. Local ONNX models run on our own CPU in milliseconds for free, keep emotion/toxicity scoring off third-party sentiment APIs, catch Hinglish crisis signals deterministically at `>= 0.56` + regex, and generate 384-dim vectors for Vector RAG without extra embedding API fees."*
2. **"Why use Vector Search instead of normal SQL / keyword search?"**
   - *"Normal keyword search fails when people mix Hindi and English. If someone types 'ghutan ho rahi hai', keyword search won't match 'Box Breathing for chest tightness'. Because both are stored as 384-dimensional meaning vectors in Convex, Vector Search connects them instantly by meaning."*
3. **"How is user privacy maintained across all these features?"**
   - *"Five concrete protections: (1) **Zero raw live audio retention**—call audio streams in memory and is discarded immediately; (2) **Strict `userKey` isolation** on `userMemories` vector searches so User A never retrieves User B's memories; (3) **Local ONNX inference** on our own server; (4) **Server-side anonymity** in Community (`authorImage: null` when anonymous) and `sessionStorage` temporary keys in Kindred Connect; and (5) **Better Auth** ownership checks on private routes and Convex `_storage`."*
4. **"How is safety maintained if a user is in severe distress?"**
   - *"Five layers: (1) Sub-millisecond regex (`SELF_HARM_REGEX`, `TOXIC_WORDS_REGEX`); (2) Multilingual MiniLM (`crisis >= 0.56`, `toxic >= 0.72`) + DistilBERT (`NEGATIVE >= 0.78`); (3) Hardcoded `SAFETY GUARD` + anti-toxic-positivity rules in `buildSystemPrompt()`; (4) Community pre-screening (`screenContentML`) + reporting + Kindred Connect skip/report; and (5) Graceful fallback (`engine: fallback`) + echo-prevention (`isSpeakingRef`)."*
5. **"Does MindHaven auto-dial emergency services?"**
   - *"No—it never silently dials a phone without consent. In Chat and Voice Calls it injects `[CRITICAL SAFETY]` so Tara immediately guides them and shares Tele-MANAS (`14416`), Vandrevala Foundation (`9999 666 555`), and iCall (`9152987821`); in Community Sanctuary it displays an alert card with one-tap `tel:` Call links."*
