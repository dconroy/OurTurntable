import { AppError } from "@/core/errors";
import { getEnv } from "@/server/env";
import { fakeVision } from "./fake";
import { openaiVision } from "./openai";
import type { VisionAdapter } from "./types";

export function getVisionAdapter(): VisionAdapter {
  const kind = getEnv().VISION_ADAPTER;
  if (kind === "fake") return fakeVision;
  if (kind === "openai") return openaiVision;
  throw new AppError("adapter_unavailable", "Cover recognition is unavailable. Enter the record by hand.");
}
