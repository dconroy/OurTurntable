import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";
import { getEnv } from "./env";

const LOCAL_ROOT = path.resolve(".data/scans");

export async function putObject(key: string, bytes: Buffer, contentType: string): Promise<void> {
  if (getEnv().STORAGE_DRIVER === "blob") {
    await put(key, bytes, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: true });
    return;
  }
  const full = path.join(LOCAL_ROOT, key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
}

export async function getObject(key: string): Promise<Buffer | null> {
  if (getEnv().STORAGE_DRIVER === "blob") {
    const result = await get(key, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const chunks: Buffer[] = [];
    for await (const chunk of result.stream as AsyncIterable<Uint8Array>) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
  try {
    return await readFile(path.join(LOCAL_ROOT, key));
  } catch {
    return null;
  }
}

export async function deleteObjects(keys: string[]): Promise<void> {
  if (!keys.length) return;
  if (getEnv().STORAGE_DRIVER === "blob") {
    await del(keys);
    return;
  }
  await Promise.all(
    keys.map(async (key) => {
      try {
        await unlink(path.join(LOCAL_ROOT, key));
      } catch {
        // Missing files are already gone.
      }
    }),
  );
}
