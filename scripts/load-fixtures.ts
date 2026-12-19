import { config } from "dotenv";
config({ path: ".env.local" });

const url = process.env.DATABASE_URL ?? "";
if (!url.includes("127.0.0.1") && !url.includes("localhost")) {
  console.error("Refusing to load fixtures against a non-local database");
  process.exit(1);
}

console.log("Fixtures are opt-in and fictional. Create them through the app UI:");
console.log("  Artist: The Buoys");
console.log("  Album: Night Ferry");
console.log("  Tracks: A1 Harbor Lights / B2 Foghorn");
console.log("No sample records are mixed into a real library automatically.");
