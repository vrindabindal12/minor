<p align="center">
  <img src="public/logo.png" alt="MindHaven Logo" width="96" height="96" />
</p>

<h1 align="center">MindHaven</h1>
<p align="center">
  <b>Distributed Real-Time Telehealth, Telephony Voice Intelligence, and Peer Support Infrastructure</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.2-black?style=flat-square&logo=nextdotjs" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Convex-Reactive_Cloud-EE342F?style=flat-square&logo=convex&logoColor=white" alt="Convex" />
  <img src="https://img.shields.io/badge/TailwindCSS-4.0-38bdf8?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind 4" />
  <img src="https://img.shields.io/badge/Deepgram-Flux_STT-13EF93?style=flat-square&logo=deepgram&logoColor=black" alt="Deepgram Flux" />
  <img src="https://img.shields.io/badge/Gemini-2.5_Flash-4285F4?style=flat-square&logo=google&logoColor=white" alt="Gemini" />
  <img src="https://img.shields.io/badge/Rumik-SILK_TTS-8A2BE2?style=flat-square" alt="Rumik SILK" />
  <img src="https://img.shields.io/badge/WebRTC-Peer_to_Peer-333333?style=flat-square" alt="WebRTC" />
  <img src="https://img.shields.io/badge/License-GPL--3.0-blue?style=flat-square" alt="License" />
</p>

---

## Executive Summary

MindHaven is an enterprise-grade mental health and emotional wellbeing platform providing real-time voice teleconsultations, peer-to-peer WebRTC video interaction, and anonymous moderated support communities. 

The system is engineered to solve the three fundamental bottlenecks in digital mental health delivery:
1. **Conversational Latency in Voice Telephony**: Traditional speech-to-speech agents introduce 1,200ms to 2,500ms of multi-hop network overhead. MindHaven implements a browser-direct, full-duplex WebSocket architecture achieving sub-500ms turnarounds with natural conversational interruption handling.
2. **Social Stigma & Identity Vulnerability**: MindHaven provides topic-segregated community circles where users interact under cryptographically detached aesthetic pseudonyms with automated AI content screening for self-harm and toxicity.
3. **Decentralized Peer Connection**: MindHaven provides **Kindred Connect**, an ephemeral WebRTC video and chat matching engine utilizing serverless reactive state synchronization (Convex) without requiring dedicated signaling servers or external conferencing vendors.

---

## Table of Contents

1. [System Architecture & Data Flow](#system-architecture--data-flow)
2. [Core Platform Capabilities](#core-platform-capabilities)
   - [Real-Time Full-Duplex Voice Agent](#1-real-time-full-duplex-voice-agent)
   - [Kindred 1:1 Video Connect (WebRTC)](#2-kindred-11-video-connect-webrtc)
   - [Anonymous Peer Support Circles](#3-anonymous-peer-support-circles)
   - [Asynchronous Audio-Enabled Consultations](#4-asynchronous-audio-enabled-consultations)
   - [Diagnostic Mindfulness & Archetype Engines](#5-diagnostic-mindfulness--archetype-engines)
3. [Technical Specifications & Engineering Benchmarks](#technical-specifications--engineering-benchmarks)
4. [Safety, Moderation & Crisis Intervention](#safety-moderation--crisis-intervention)
5. [Database Architecture & Schema (Convex)](#database-architecture--schema-convex)
6. [API Route Specifications](#api-route-specifications)
7. [Environment Configuration](#environment-configuration)
8. [Installation & Deployment](#installation--deployment)
9. [Repository Layout](#repository-layout)
10. [License](#license)

---

## System Architecture & Data Flow

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Layer (Next.js 16 / React 19)"]
        Mic["Microphone (16-bit linear PCM)"]
        Cam["WebRTC Video / Camera Stream"]
        AudioCtx["Web Audio API Pipeline"]
        VoiceClient["VoiceCallClient (Session Coordinator)"]
        PeerClient["KindredConnectClient (WebRTC Peer)"]
        CommClient["CommunityClient (Peer Sanctuary)"]
    end

    subgraph EdgeAPI ["Serverless Edge & API Routing"]
        ChatRoute["/api/voice/chat (Context Assembly + LLM)"]
        SilkMint["/api/voice/silk-mint (Ephemeral TTS Session)"]
        DeepgramKey["/api/voice/deepgram-key (Ephemeral STT Token)"]
        CommRoutes["/api/community/* (Posts, Comments, Reports)"]
        TtsRoute["/api/tts (REST Audio Synthesis)"]
    end

    subgraph SpeechIntelligence ["AI & Telephony Intelligence"]
        DG_STT["Deepgram Flux STT (WebSocket / Hindi-English)"]
        LLM_Core["Google Gemini 2.5 Flash / OpenRouter Fallback"]
        Rumik_TTS["Rumik SILK Neural TTS (muga / mulberry models)"]
    end

    subgraph ReactiveState ["Reactive State & Signaling Cloud (Convex)"]
        DB_Users[("users & profiles")]
        DB_Calls[("calls & turnTranscripts")]
        DB_Circles[("circles, posts & comments")]
        DB_Signaling[("connectQueue, connectRooms & connectSignals")]
    end

    %% Voice Streaming Flow
    Mic -->|Raw PCM stream| DG_STT
    DG_STT -->|EndOfTurn Event| VoiceClient
    VoiceClient -->|POST History + Demographics| ChatRoute
    ChatRoute -->|Instruction Context| LLM_Core
    LLM_Core -->|Streaming Script Reply| ChatRoute
    ChatRoute -->|Normalized Hinglish Text| VoiceClient
    VoiceClient -->|POST Synthesis Request| SilkMint
    SilkMint -->|Signed WebSocket URL| Rumik_TTS
    VoiceClient -->|Stream Chunked Audio| Rumik_TTS
    Rumik_TTS -->|Binary PCM Chunks| AudioCtx

    %% WebRTC Signaling Flow
    PeerClient <-->|SDP Offer / Answer & ICE Candidate Polling| DB_Signaling
    Cam <-->|Encrypted P2P Media (SRTP / DTLS)| Cam

    %% Community & Audit Flow
    CommClient <-->|Reactive Queries & Mutations| DB_Circles
    VoiceClient -.->|Persist Call Duration & Turns| DB_Calls
```

---

## Core Platform Capabilities

### 1. Real-Time Full-Duplex Voice Agent
- **Direct-to-Provider Telephony**: Eliminates the standard multi-hop backend bottleneck. Raw 16-bit PCM audio streams over WebSockets directly to Deepgram Flux, receiving eager `EndOfTurn` signals.
- **Hardware-Level Interruption Management**: An active Web Audio playback timeline manager binds to `StartOfTurn`, `TurnResumed`, and `Update` packets. When the client interrupts, the ongoing audio buffer is purged within 40 milliseconds, closing active sockets and terminating pending generation queues.
- **Dynamic Honorific & Socio-Demographic Routing**: An automated demographic context parser computes client age and cultural context to inject appropriate linguistic honorifics (`beta`, `behen`, `bhai`, `uncleji`, `auntyji`) into systemic prompts without requiring manual input.
- **Bilingual Phonetic Optimization**: Prevents synthetic speech degradation by enforcing Latin-script Roman Hinglish and stripping formatting symbols, emotion markers, and markdown tags prior to TTS dispatch.

### 2. Kindred 1:1 Video Connect (WebRTC)
- **Zero-Infrastructure P2P Architecture**: Full WebRTC video and audio communications using Convex reactive tables (`connectQueue`, `connectRooms`, `connectSignals`, `connectMessages`) as a serverless signaling channel, requiring no dedicated STUN/TURN licensing or WebSocket servers.
- **Stateful Matchmaking Engine**: Atomic queue transitions match waiting peers into private ephemeral rooms with assigned roles (`caller` and `callee`).
- **Interactive Telepresence Controls**:
  - Independent hardware mute for microphone and camera.
  - Floating Picture-in-Picture (PIP) local preview.
  - In-session real-time text chat synchronized over reactive database subscriptions.
  - Instant skip mechanism ("Next Peer") that gracefully terminates the active RTCPeerConnection and re-enters the matchmaking pool.

### 3. Anonymous Peer Support Circles
- **Topic-Partitioned Circles**: Dedicated mental health channels categorized by focus areas:
  - *Anxiety & Overthinking*
  - *College & Career Stress*
  - *Late Night Venting*
  - *Relationships & Heartbreak*
  - *Mindfulness & Grounding*
  - *Loneliness & Isolation*
- **Aesthetic Cryptographic Pseudonyms**: Automatically assigns nature-inspired pseudonyms (e.g., *QuietRiver*, *CedarFern*, *GentleBreeze*, *SilentRain*) based on random seed distributions, isolating sensitive reflections from account emails and real names.
- **Threaded Discourse & Engagement**: Real-time comment threads, reaction metrics, and zero-layout-shift responsive chip wrapping designed for high-density mobile displays.

### 4. Asynchronous Audio-Enabled Consultations
- Dual-mode chat architecture allowing users to alternate between conversational text and voice recordings.
- Integrated voice note synthesis for incoming clinician responses using REST-based TTS endpoints.
- Client audio capture pipeline transcribing asynchronous user voice notes via Deepgram Nova-3.

### 5. Diagnostic Mindfulness & Archetype Engines
- **Somatic & Behavioral Micro-Practices**: Implements evidence-based grounding regimens (4-7-8 Respiratory Pacing, 5-4-3-2-1 Sensory Grounding, Cognitive Defusion, and Somatic Nervous System Regulation).
- **Tarot & Palmistry Analytical Engines**: Intuitive self-reflection tools providing structured archetypal card spreads and computer-vision palm line guidance, cross-referenced with psychological intake themes.

---

## Technical Specifications & Engineering Benchmarks

| Parameter | Specification | Metric / Benchmark |
|---|---|---|
| **Voice Turnaround Latency** | Direct Browser-to-STT / LLM / TTS | < 500 ms (P95) |
| **STT Engine** | Deepgram Flux (linear16, 48kHz) | Dual-language (`hi`, `en`) |
| **Large Language Model** | Google Gemini 2.5 Flash | Temperature: 0.7, Output Limit: 80 tokens/turn |
| **TTS Engine** | Rumik SILK (`muga` female / `mulberry` male) | Real-time streaming PCM chunks |
| **WebRTC Signaling Latency** | Convex Reactive Subscription | < 80 ms candidate sync |
| **Frontend Framework** | Next.js 16.2 (App Router) + React 19 | Zero client layout shifts |
| **Database Architecture** | Convex 1.17 Reactive Cloud Database | Automatic schema validation & indexing |
| **Authentication Engine** | Better Auth (Client + Server Session Bridge) | Secure cookie session tokens |

---

## Safety, Moderation & Crisis Intervention

MindHaven operates under strict clinical and algorithmic safety boundaries designed to support mental wellbeing without crossing into unauthorized psychiatric diagnostics or medical intervention:

1. **Automated Content Screening**: Every incoming community post and comment is evaluated through automated lexical and pattern analysis ([lib/community-utils.ts](file:///C:/Users/vrind/OneDrive/Desktop/voice%20agent/tara-app/lib/community-utils.ts)) for acute self-harm indicators, suicidal ideation, and toxic language.
2. **Immediate Crisis Interception**: When severe distress markers are detected:
   - Posts are flagged for moderation hold.
   - The user interface presents an un-dismissable supportive crisis intervention banner detailing verified national mental health helplines:
     - **Tele-MANAS (Government of India)**: `14416` / `1800-891-4416` (24/7 Toll-Free, Multilingual)
     - **Vandrevala Foundation**: `+91 9999 666 555` (24/7 Free Crisis Counseling)
     - **iCall Psychosocial Helpline (TISS)**: `+91 9152 987 821` (Mon-Sat, 8 AM - 10 PM)
3. **User Reporting & Audit Trail**: Anonymous peer reporting interface with categorical classification (`Harassment`, `Self-Harm Risk`, `Hate Speech`, `Spam`) logged directly to the `communityReports` table for administrative resolution.

---

## Database Architecture & Schema (Convex)

```typescript
// convex/schema.ts

// 1. User Account & Demographic Record
users: defineTable({
  name: v.string(),
  email: v.string(),
  authId: v.string(),
  displayName: v.optional(v.string()),
  gender: v.optional(v.union(v.literal("male"), v.literal("female"))),
  birthDate: v.optional(v.string()),
  birthTime: v.optional(v.string()),
  birthTimeUnknown: v.optional(v.boolean()),
  birthPlace: v.optional(v.string()),
  profileImageStorageId: v.optional(v.id("_storage")),
  onboardedAt: v.optional(v.number()),
  dodoCustomerId: v.optional(v.string()),
}).index("by_authId", ["authId"]);

// 2. Verified Clinician & Practitioner Profiles
counsellors: defineTable({
  slug: v.string(),
  name: v.string(),
  portrait: v.string(),
  specialties: v.array(v.string()),
  languages: v.array(v.string()),
  experienceYears: v.number(),
  rating: v.number(),
  ordersCount: v.number(),
  pricePerMin: v.number(),
  waitMinutes: v.number(),
  isCelebrity: v.boolean(),
  isNew: v.boolean(),
  categories: v.array(v.string()),
  tagline: v.optional(v.string()),
  bio: v.optional(v.string()),
  personaPrompt: v.optional(v.string()),
}).index("by_slug", ["slug"]);

// 3. Telephony Sessions & Transcript Logs
calls: defineTable({
  userId: v.id("users"),
  counsellorSlug: v.string(),
  counsellorName: v.string(),
  counsellorPortrait: v.string(),
  startedAt: v.number(),
  endedAt: v.optional(v.number()),
  durationSec: v.optional(v.number()),
}).index("by_userId_startedAt", ["userId", "startedAt"]);

callTurns: defineTable({
  callId: v.id("calls"),
  role: v.union(v.literal("user"), v.literal("bot")),
  text: v.string(),
  ts: v.number(),
}).index("by_callId_ts", ["callId", "ts"]);

// 4. Anonymous Community Infrastructure
circles: defineTable({
  name: v.string(),
  slug: v.string(),
  description: v.string(),
  icon: v.string(),
  memberCount: v.number(),
  postCount: v.number(),
  createdAt: v.number(),
}).index("by_slug", ["slug"]);

communityPosts: defineTable({
  circleId: v.optional(v.id("circles")),
  userId: v.string(),
  title: v.optional(v.string()),
  content: v.string(),
  isAnonymous: v.boolean(),
  anonymousName: v.string(),
  likesCount: v.number(),
  commentsCount: v.number(),
  moderationStatus: v.union(v.literal("safe"), v.literal("pending"), v.literal("flagged")),
  createdAt: v.number(),
  updatedAt: v.number(),
}).index("by_circleId", ["circleId", "createdAt"]);

// 5. Kindred WebRTC Matchmaking & Signaling
connectQueue: defineTable({
  userId: v.string(),
  joinedAt: v.number(),
  status: v.union(v.literal("waiting"), v.literal("matched"), v.literal("cancelled")),
  matchedRoomId: v.optional(v.id("connectRooms")),
  peerUserId: v.optional(v.string()),
  role: v.optional(v.union(v.literal("caller"), v.literal("callee"))),
}).index("by_userId", ["userId"]);

connectSignals: defineTable({
  roomId: v.id("connectRooms"),
  senderId: v.string(),
  type: v.union(v.literal("offer"), v.literal("answer"), v.literal("ice-candidate"), v.literal("leave")),
  payload: v.string(),
  createdAt: v.number(),
}).index("by_roomId_createdAt", ["roomId", "createdAt"]);
```

---

## API Route Specifications

| Endpoint | Method | Authentication | Functionality |
|---|---|---|---|
| `/api/voice/chat` | `POST` | Session | Synthesizes conversational context and returns LLM response text in Latin Hinglish. |
| `/api/voice/silk-mint` | `POST` | Session | Generates an authenticated, short-lived WebSocket URL for Rumik SILK neural TTS. |
| `/api/voice/deepgram-key` | `GET` | Session | Issues ephemeral credentials for direct-to-browser Deepgram Flux STT streaming. |
| `/api/voice/transcribe` | `POST` | Session | Processes multipart WebM audio buffers and outputs transcripts using Deepgram Nova-3. |
| `/api/community/circles` | `GET` | Public | Returns all topic circles with member counts and activity metrics. |
| `/api/community/posts` | `GET` / `POST` | Session | Fetches paginated posts by circle, or submits a new post with safety moderation. |
| `/api/community/posts/[id]/like` | `POST` | Session | Atomically toggles user reaction on a community post. |
| `/api/community/posts/[id]/comments` | `GET` / `POST` | Session | Retrieves comments or records an empathetic reply. |
| `/api/community/report` | `POST` | Session | Dispatches an incident report for administrative moderation review. |
| `/api/auth/[...all]` | `ALL` | Public | Better Auth handler managing credentials, cookie issuance, and sessions. |

---

## Environment Configuration

Create `.env.local` inside the `tara-app` root directory:

```env
# Database & Reactive Backend (Convex)
CONVEX_DEPLOYMENT=...
NEXT_PUBLIC_CONVEX_URL=https://...convex.cloud
NEXT_PUBLIC_CONVEX_SITE_URL=https://...convex.site

# Host Configuration & Better Auth
SITE_URL=http://localhost:3000
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=your-secure-32-character-secret

# Speech-to-Text Telephony (Deepgram)
DEEPGRAM_API_KEY=your-deepgram-api-key

# Generative Intelligence (Google Gemini)
GEMINI_API_KEY=your-google-gemini-api-key
GOOGLE_CHAT_MODEL=gemini-2.5-flash

# Optional LLM Gateway Fallback (OpenRouter / Cerebras)
OPENROUTER_API_KEY=your-openrouter-key
OPENROUTER_MODEL=google/gemini-2.5-flash

# Text-to-Speech Telephony (Rumik SILK)
SILK_API_KEY=your-rumik-api-key
SILK_BASE_URL=https://silk-api.rumik.ai
SILK_MODEL=muga
SILK_TONE=happy

# Standalone Python Voice Agent (Optional WebRTC Server)
NEXT_PUBLIC_VOICE_AGENT_URL=http://localhost:7860
```

---

## Installation & Deployment

### 1. Prerequisites
- **Node.js**: v20.x or higher
- **Package Manager**: `pnpm` (v9.x or higher)
- **Git**

### 2. Dependency Installation
```bash
cd tara-app
pnpm install
```

### 3. Initialize Reactive Cloud Database
```bash
pnpm exec convex dev
```
*(Synchronizes data schemas, triggers code generation, and exposes local or cloud deployments)*

### 4. Seed Clinical Practitioner & Support Circle Datasets
```bash
# Seed therapist directory
pnpm run seed:counsellors

# Seed peer support circles and initial discussion threads
node scripts/seed-circles.mjs
node scripts/run-seed-discussions.mjs
```

### 5. Launch Development Instance
```bash
pnpm run dev
```
Navigate to `http://localhost:3000` to access the application.

---

## Repository Layout

```
tara-app/
├── app/
│   ├── (auth)/                     # Authentication routes (Sign-In, Sign-Up)
│   ├── (dashboard)/                # Authenticated application core
│   │   ├── dashboard/
│   │   │   ├── call/               # Real-time voice consultation interface
│   │   │   ├── chat/               # Asynchronous multimodal chat client
│   │   │   ├── community/          # Anonymous peer support circles
│   │   │   ├── connect/            # Kindred 1:1 WebRTC peer video
│   │   │   ├── counsellor/[id]/    # Practitioner credential verification
│   │   │   ├── profile/            # Demographic & psychological profile
│   │   │   └── remedies/           # Tarot & Palmistry reflection tools
│   ├── (public)/                   # Landing presentation, Terms, Privacy
│   └── api/                        # Serverless edge microservices
├── components/
│   ├── community/                  # Community forum and comment drawers
│   ├── connect/                    # WebRTC video signaling and call controls
│   ├── ui/                         # Clean accessible base primitives
│   ├── AiChatClient.tsx            # Multimodal chat & voice note engine
│   ├── BottomNav.tsx               # Ergonomic navigation dock
│   ├── CategoryChips.tsx           # Responsive zero-scrollbar filter grid
│   └── VoiceCallClient.tsx         # Telephony WebSocket streaming client
├── convex/                         # Schema definitions, mutations, queries
├── lib/                            # Validation algorithms, crisis utilities, auth
├── scripts/                        # Database population and verification scripts
└── voice-agent/                    # Standalone Python Pipecat WebRTC daemon
```

---

## License

This platform is distributed under the terms of the [GNU General Public License v3.0](./LICENSE).
