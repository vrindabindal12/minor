import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";

const url = process.env.NEXT_PUBLIC_CONVEX_URL || "http://127.0.0.1:3210";
const client = new ConvexHttpClient(url);

try {
  console.log(`Seeding rich peer discussions into Convex at ${url}...`);
  const res = await client.mutation(anyApi.community.seedCommunityData, {});
  console.log("Result:", res);
  console.log("Seeding completed successfully!");
} catch (error) {
  console.error("Error seeding discussions:", error);
  process.exit(1);
}
