import type { VisionResult } from "@/core/vision-schema";

export type VisionAdapter = {
  recognize(image: Buffer, mimeType: string): Promise<VisionResult>;
};
