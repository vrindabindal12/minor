import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";

const url = process.env.NEXT_PUBLIC_CONVEX_URL || "http://127.0.0.1:3210";
const client = new ConvexHttpClient(url);

try {
  console.log(`Seeding support circles to Convex at ${url}...`);
  await client.mutation(anyApi.community.ensureCircles, {});
  console.log("Community circles seeded successfully!");
} catch (error) {
  console.error("Error seeding circles:", error);
  process.exit(1);
}
