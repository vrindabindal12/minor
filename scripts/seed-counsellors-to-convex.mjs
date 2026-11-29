import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { SEED_COUNSELLORS } from "../lib/constants.ts";

const url = process.env.NEXT_PUBLIC_CONVEX_URL || "http://127.0.0.1:3210";
const client = new ConvexHttpClient(url);

try {
  console.log(`Seeding counsellors to Convex at ${url}...`);
  await client.mutation(anyApi.counsellors.seed, { records: SEED_COUNSELLORS });
  console.log("Counsellors seeded successfully!");
} catch (error) {
  console.error("Error seeding counsellors:", error);
  process.exit(1);
}
