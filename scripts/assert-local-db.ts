const url = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";

function isLocal(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  } catch {
    return false;
  }
}

if (!isLocal(url)) {
  console.error(
    `Refusing to run a destructive database command against a non-local host: ${url}`,
  );
  process.exit(1);
}
