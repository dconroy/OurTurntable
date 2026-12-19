const REDACT = /(token|password|secret|authorization|email|notes|image)/i;

export function logEvent(
  event: string,
  fields: Record<string, string | number | boolean | null | undefined> = {},
): void {
  const safe: Record<string, unknown> = { event, at: new Date().toISOString() };
  for (const [key, value] of Object.entries(fields)) {
    if (REDACT.test(key)) continue;
    safe[key] = value;
  }
  console.info(JSON.stringify(safe));
}
