import { z } from "zod";

export const visionResultSchema = z
  .object({
    artist: z.string().nullable(),
    title: z.string().nullable(),
    visibleText: z.array(z.string()).max(40),
    catalogNumber: z.string().nullable(),
    barcode: z.string().nullable(),
    uncertain: z.boolean(),
  })
  .strict();

export type VisionResult = z.infer<typeof visionResultSchema>;

export function sanitizeVisibleText(values: string[]): string[] {
  return values
    .map((value) =>
      value
        .replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "")
        .trim()
        .slice(0, 200),
    )
    .filter(Boolean)
    .slice(0, 40);
}

export function parseVisionResult(input: unknown): VisionResult | null {
  const parsed = visionResultSchema.safeParse(input);
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    visibleText: sanitizeVisibleText(parsed.data.visibleText),
  };
}
