// Gentle, soothing pseudonyms for anonymous reflections in MindHaven Community
const ADJECTIVES = [
    "Quiet", "Calm", "Cedar", "Gentle", "Misty", "Amber", "Serene", "Willow",
    "Silent", "Peaceful", "Golden", "Tranquil", "Lotus", "Sage", "Solitary", "Velvet",
    "Morning", "Silver", "Breeze", "Wandering", "Warm", "Patient", "Starlit", "Echoing",
    "River", "Moonlit", "Meadow", "Dusk", "Forest", "Ocean", "Harbor", "Dewdrop"
];

const NOUNS = [
    "Reader", "Fern", "River", "Sparrow", "Pebble", "Seeker", "Wanderer", "Harbor",
    "Breeze", "Meadow", "Cloud", "Lantern", "Echo", "Compass", "Pine", "Blossom",
    "Horizon", "Canyon", "Valley", "Dawn", "Willow", "Oak", "Wave", "Glow",
    "Petal", "Stream", "Cedar", "Pathfinder", "Songbird", "Haven", "Watcher", "Keeper"
];

export function generatePseudonym(): string {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    return `${adj}${noun}`;
}

export type SafetyScreenResult = {
    isSevereSelfHarm: boolean;
    isFlagged: boolean;
    moderationStatus: "safe" | "pending" | "flagged";
    toxicityScore?: number;
    helplineTriggered?: boolean;
    message?: string;
};

// Immediate crisis / severe self-harm markers
const SELF_HARM_REGEX = /\b(suicide|kill myself|want to die|end my life|end it all|cut myself|hang myself|take my own life|commit suicide|self harm)\b/i;

// Toxic / harassment markers
const TOXIC_WORDS_REGEX = /\b(kill yourself|kys|go die|hate you all|slur|f\*\*\* you|idiot|bitch|bastard)\b/i;

export function screenContent(text: string): SafetyScreenResult {
    const trimmed = text.toLowerCase().trim();

    if (SELF_HARM_REGEX.test(trimmed)) {
        return {
            isSevereSelfHarm: true,
            isFlagged: true,
            moderationStatus: "flagged",
            toxicityScore: 0.95,
            helplineTriggered: true,
            message: "Our safety filters noticed you may be in distress. You are not alone, and help is available 24/7.",
        };
    }

    if (TOXIC_WORDS_REGEX.test(trimmed)) {
        return {
            isSevereSelfHarm: false,
            isFlagged: true,
            moderationStatus: "flagged",
            toxicityScore: 0.85,
            helplineTriggered: false,
            message: "This post contains harmful or aggressive language and has been queued for moderation.",
        };
    }

    return {
        isSevereSelfHarm: false,
        isFlagged: false,
        moderationStatus: "safe",
        toxicityScore: 0.05,
        helplineTriggered: false,
    };
}

export const CRISIS_HELPLINES = [
    { name: "Tele-MANAS (Govt of India)", number: "14416 / 1800 891 4416", available: "24x7, Toll-Free" },
    { name: "Vandrevala Foundation", number: "9999 666 555", available: "24x7, Free & Confidential" },
    { name: "iCall Psychosocial Helpline", number: "9152987821", available: "Mon-Sat, 10 AM - 8 PM" },
];
