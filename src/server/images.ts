import { AppError } from "@/core/errors";

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;

export async function validateAndNormalizeJpeg(input: Buffer): Promise<{ jpeg: Buffer; thumb: Buffer }> {
  if (input.length === 0 || input.length > MAX_BYTES) {
    throw new AppError("invalid_input", "That photo is too large or empty");
  }
  const sharp = (await import("sharp")).default;
  try {
    const image = sharp(input, {
      limitInputPixels: MAX_PIXELS,
      failOn: "warning",
      autoOrient: true,
    });
    const meta = await image.metadata();
    if (!meta.width || !meta.height) {
      throw new AppError("invalid_input", "That file is not a usable photo");
    }
    const jpeg = await image
      .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
    const thumb = await sharp(jpeg).resize(400, 400, { fit: "inside" }).jpeg({ quality: 70 }).toBuffer();
    return { jpeg, thumb };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("invalid_input", "That photo could not be read. Try a JPEG.");
  }
}
