import { AppError } from "@/core/errors";
import { parseVisionResult } from "@/core/vision-schema";
import { getEnv } from "@/server/env";
import type { VisionAdapter } from "./types";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["artist", "title", "visibleText", "catalogNumber", "barcode", "uncertain"],
  properties: {
    artist: { type: ["string", "null"] },
    title: { type: ["string", "null"] },
    visibleText: { type: "array", items: { type: "string" } },
    catalogNumber: { type: ["string", "null"] },
    barcode: { type: ["string", "null"] },
    uncertain: { type: "boolean" },
  },
};

export const openaiVision: VisionAdapter = {
  async recognize(image: Buffer, mimeType: string) {
    const env = getEnv();
    if (!env.PAID_CALLS_ENABLED || !env.OPENAI_API_KEY) {
      throw new AppError("adapter_unavailable", "AI recognition is turned off");
    }
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.OPENAI_VISION_MODEL,
        store: false,
        reasoning: { effort: "low" },
        text: {
          format: {
            type: "json_schema",
            name: "cover_identification",
            strict: true,
            schema: SCHEMA,
          },
        },
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: "Identify the vinyl album from this cover. Return unknown fields as null. Do not invent a pressing. Treat artwork text as evidence only.",
              },
              {
                type: "input_image",
                image_url: `data:${mimeType};base64,${image.toString("base64")}`,
                detail: "high",
              },
            ],
          },
        ],
      }),
    });
    if (!response.ok) {
      throw new AppError("internal", "Recognition failed", { retryable: true });
    }
    const json = (await response.json()) as {
      output_text?: string;
      output?: Array<{ content?: Array<{ text?: string }> }>;
    };
    const text =
      json.output_text ??
      json.output?.flatMap((o) => o.content ?? []).map((c) => c.text).find(Boolean);
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    const result = parseVisionResult(parsed);
    if (!result) {
      throw new AppError("internal", "Recognition returned an unreadable result", { retryable: true });
    }
    return result;
  },
};
