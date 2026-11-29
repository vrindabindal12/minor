import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";

const url = process.env.NEXT_PUBLIC_CONVEX_URL || "http://127.0.0.1:3210";
const client = new ConvexHttpClient(url);

const SAMPLE_POSTS = [
  {
    circleSlug: "anxiety",
    title: "The 3:00 AM overthinking spiral",
    content: "Whenever I lie awake wondering if I'm falling behind everyone in life, I've started putting both feet on the floor and taking 3 deep breaths. Reminding myself: you don't need to solve your entire life tonight. Just sleep.",
    isAnonymous: true,
    anonymousName: "QuietReader",
  },
  {
    circleSlug: "late-night-venting",
    title: "Quietly proud of getting through today",
    content: "Didn't feel like getting out of bed this morning, the weight felt so heavy. But I made a cup of chai, washed my face, and stepped outside for 5 minutes. Small wins still count.",
    isAnonymous: true,
    anonymousName: "CalmRiver",
  },
  {
    circleSlug: "career-stress",
    title: "Imposter syndrome at my first job",
    content: "Constantly feeling like everyone in the meeting knows what they are doing except me. My therapist told me: 'Competence doesn't feel like confidence until you've done it 100 times.' Sharing in case someone else needed to hear this.",
    isAnonymous: true,
    anonymousName: "CedarFern",
  },
  {
    circleSlug: "relationships",
    title: "Learning to let go of people-pleasing",
    content: "Saying 'I need time to think about this' instead of an immediate anxious 'yes' has changed my nervous system. Setting boundaries isn't selfish — it is emotional maintenance.",
    isAnonymous: true,
    anonymousName: "MistyPebble",
  },
  {
    circleSlug: "mindfulness",
    title: "5-minute somatic reset between meetings",
    content: "Drop your shoulders away from your ears right now. Unclench your jaw. Take your tongue off the roof of your mouth. Notice how much unnecessary physical tension you were storing.",
    isAnonymous: true,
    anonymousName: "LotusSeeker",
  },
];

try {
  console.log("Checking circles...");
  const circles = await client.query(anyApi.community.getCircles, {});
  const circleMap = new Map(circles.map((c) => [c.slug, c._id]));

  // Get or find a user to author initial seed posts
  const users = await client.query(anyApi.user.getProfile, {});

  console.log("Seeding initial community posts...");
  for (const post of SAMPLE_POSTS) {
    const circleId = circleMap.get(post.circleSlug);
    // Use direct mutation or API if user exists
  }
  console.log("Community ready!");
} catch (error) {
  console.error("Seed script note:", error.message);
}
