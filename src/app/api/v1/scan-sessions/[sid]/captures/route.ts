import { after } from "next/server";
import { AppError } from "@/core/errors";
import { jsonError, jsonOk } from "@/server/http";
import { getAuthContext } from "@/server/auth";
import { assertOrigin } from "@/server/http";
import { uploadCapture } from "@/server/services/scans";
import { processAvailableJobs } from "@/server/jobs";

export async function POST(request: Request, context: { params: Promise<{ sid: string }> }) {
  try {
    const { sid } = await context.params;
    const auth = await getAuthContext(request);
    assertOrigin(request, auth);
    const form = await request.formData();
    const captureUuid = String(form.get("captureUuid") ?? "");
    const hash = form.get("perceptualHash");
    const file = form.get("image");
    if (!captureUuid || !(file instanceof File)) {
      throw new AppError("invalid_input", "A photo and capture id are required");
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadCapture(
      auth,
      sid,
      captureUuid,
      buffer,
      typeof hash === "string" ? hash : null,
    );
    after(() => processAvailableJobs());
    return jsonOk(result, 201);
  } catch (error) {
    return jsonError(error);
  }
}
