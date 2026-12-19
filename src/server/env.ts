import { z } from "zod";

const envSchema = z.object({
  APP_ENV: z.enum(["local", "test", "production"]).default("local"),
  APP_URL: z.string().url().default("http://127.0.0.1:3000"),
  ALLOWED_ORIGINS: z.string().default("http://127.0.0.1:3000,http://localhost:3000"),
  SUPABASE_URL: z.string().url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  CATALOG_ADAPTER: z.enum(["fake", "musicbrainz", "disabled"]).default("fake"),
  MUSICBRAINZ_CONTACT: z.string().optional(),
  VISION_ADAPTER: z.enum(["fake", "openai", "disabled"]).default("fake"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_VISION_MODEL: z.string().default("gpt-6.1-terra"),
  PAID_CALLS_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  VISION_DAILY_LIMIT_PER_HOUSEHOLD: z.coerce.number().int().positive().default(150),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid environment: ${missing}`);
  }
  const env = parsed.data;
  if (env.APP_ENV === "production") {
    if (env.CATALOG_ADAPTER === "musicbrainz" && !env.MUSICBRAINZ_CONTACT) {
      throw new Error("MUSICBRAINZ_CONTACT is required when the catalog adapter is musicbrainz");
    }
    if (env.VISION_ADAPTER === "openai" && env.PAID_CALLS_ENABLED && !env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is required when paid vision calls are enabled");
    }
  }
  cached = env;
  return env;
}

export function allowedOrigins(): string[] {
  return getEnv()
    .ALLOWED_ORIGINS.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
