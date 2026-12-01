export type KnowledgeCategory =
  | "cbt"
  | "grounding"
  | "crisis"
  | "relationship"
  | "mindfulness"
  | "tarot_palmistry";

export interface TherapyKnowledgeEntry {
  slug: string;
  category: KnowledgeCategory;
  title: string;
  content: string;
}

/**
 * Curated evidence-based therapeutic, grounding, and MindHaven-specific
 * knowledge chunks embedded and indexed in Convex for RAG retrieval.
 */
export const THERAPY_KNOWLEDGE_BASE: TherapyKnowledgeEntry[] = [
  {
    slug: "cbt-cognitive-reframing",
    category: "cbt",
    title: "CBT Cognitive Reframing for Overthinking",
    content:
      "When a client is caught in catastrophizing, all-or-nothing thinking, or 'mera kuch nahi ho sakta' spirals, validate the fear first, then gently separate facts from anxious predictions. Ask: 'Is thought ke peeche pakka saboot kya hai, aur agar aapka koi close dost yehi feel kar raha hota toh aap unhe kya kehte?'",
  },
  {
    slug: "grounding-54321",
    category: "grounding",
    title: "5-4-3-2-1 Sensory Grounding for Panic",
    content:
      "For acute panic, ghabrahat, racing heart, or feeling disconnected/dizzy ('darr lag raha hai, chakkar aa rahe hain'), guide the client back into physical reality one sense at a time: notice 5 things they can see around the room, 4 textures they can touch (chair, clothes, floor), 3 sounds they can hear, 2 scents, and 1 slow breath. Keep voice pace slow and reassuring.",
  },
  {
    slug: "grounding-box-breathing",
    category: "grounding",
    title: "4-4-4 Box Breathing & Physiological Sigh",
    content:
      "When anxiety, ghabrahat, saans lene mein dikkat, or chest ghutan feels physical, offer one guided breath cycle rather than lecturing: inhale gently for 4 seconds, hold softly for 2-4 seconds, and exhale longer for 6 seconds ('Dheere se naak se saans lijiye, aur muh se lambi saans bahar chhodiye'). Longer exhales activate the parasympathetic nervous system.",
  },
  {
    slug: "mindfulness-rain-technique",
    category: "mindfulness",
    title: "RAIN Technique for Heavy Emotions",
    content:
      "When someone feels overwhelmed by guilt, shame, or sadness without knowing why, use RAIN gently: Recognize what is present ('mann mein kya bhari lag raha hai?'), Allow it without fighting it, Investigate with curiosity where it sits in the body, and Nurture with kindness instead of self-criticism.",
  },
  {
    slug: "cbt-micro-activation",
    category: "cbt",
    title: "Behavioural Activation & Tiny Next Steps",
    content:
      "For low mood, helplessness, or paralysis where every task feels huge ('kuch karne ka mann nahi karta'), avoid toxic positivity or big to-do lists. Validate the exhaustion and co-create one tiny 2-minute step (drinking water, sitting near sunlight, stepping onto the balcony) to rebuild gentle momentum.",
  },
  {
    slug: "relationship-boundaries",
    category: "relationship",
    title: "Healthy Boundaries & Family/Partner Conflict",
    content:
      "For relationship heartbreak, partner conflict, or Indian family pressure (shaadi, career expectations, guilt-tripping), validate how exhausting it is to balance love and self-respect. Focus on what is inside their control: 'I feel' statements, temporary emotional space, and protecting energy without hostility.",
  },
  {
    slug: "cbt-career-burnout",
    category: "cbt",
    title: "Exam Pressure, Career Stress & Burnout",
    content:
      "For college exam stress, job rejections, corporate burnout, or imposter syndrome, separate the person's worth from one exam or appraisal outcome. Help them identify whether they need genuine rest vs. breaking one overwhelming deadline into a single 20-minute focus block.",
  },
  {
    slug: "mindfulness-late-night-sleep",
    category: "mindfulness",
    title: "Late-Night Overthinking & Worry Parking",
    content:
      "When a client cannot sleep at night because thoughts keep looping, normalize that tired brains amplify fear after midnight. Suggest 'worry parking': writing the top 2 worries on paper/notes for tomorrow morning so the mind knows it won't be forgotten, followed by relaxing the jaw and shoulders.",
  },
  {
    slug: "grounding-loneliness-connection",
    category: "grounding",
    title: "Loneliness & Safe Companionship",
    content:
      "When a client feels unseen, isolated, or says 'bas kisi se baat karni thi' or 'koi samajhta nahi', prioritize warm presence over advice. Reassure them: 'Aap akele nahi hain, main poore dhyan se sun raha hoon.' Invite them to share at their own pace without rushing to fix.",
  },
  {
    slug: "cbt-heartbreak-grief",
    category: "cbt",
    title: "Processing Heartbreak, Loss & Unfinished Closure",
    content:
      "During breakup pain or grief, never rush the client to 'move on' or say 'everything happens for a reason'. Honour the bond and the emptiness it leaves behind, help them ride emotional waves (urges to text/check), and anchor them in daily self-care.",
  },
  {
    slug: "tarot-reflective-archetypes",
    category: "tarot_palmistry",
    title: "Tarot Archetypes for Emotional Reflection",
    content:
      "If the counsellor specialises in Tarot, use card archetypes (such as The Star for quiet hope after a storm, The Hermit for inner wisdom, Temperance for emotional balance, Six of Swords for gentle transition) strictly as compassionate mirrors for self-reflection—never fatalistic fear.",
  },
  {
    slug: "palmistry-reflective-lines",
    category: "tarot_palmistry",
    title: "Hastha Rekha Metaphors for Agency & Resilience",
    content:
      "If the counsellor specialises in Hastha Rekha (Palmistry), frame palm lines (Hridaya/Heart line for emotional depth, Mastaka/Head line for clarity, Jeevana/Life line for vitality, Bhagya/Fate line for adaptability) as gentle metaphors for inner strength and personal agency.",
  },
  {
    slug: "crisis-safety-protocol",
    category: "crisis",
    title: "Immediate Crisis & Self-Harm Support Protocol",
    content:
      "If the user expresses suicidal ideation, self-harm intent, hopelessness about staying alive ('jeene ka mann nahi', 'marna chahta hoon', 'end it all'), respond immediately with deep care, encourage staying safe with someone trusted nearby, and share India's free 24/7 Tele-MANAS helpline (14416 or 1800 891 4416) and Vandrevala Foundation (9999 666 555).",
  },
  {
    slug: "mindfulness-anger-deescalation",
    category: "mindfulness",
    title: "Anger, Irritability & Nervous System Reset",
    content:
      "When anger or frustration is high, validate the hurt or unfairness underneath the anger first. Guide a brief pause before reacting ('ek second ruk ke dekhte hain ki is gusse ke neeche sabse zyada chot kis baat ki lagi hai') and suggest releasing physical tension in the hands and shoulders.",
  },
];
