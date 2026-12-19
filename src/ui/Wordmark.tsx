export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      <svg
        aria-hidden="true"
        width={compact ? 22 : 28}
        height={compact ? 22 : 28}
        viewBox="0 0 32 32"
      >
        <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" strokeWidth="1" />
        <circle cx="16" cy="16" r="6.2" fill="none" stroke="currentColor" strokeWidth="0.9" />
        <circle cx="16" cy="16" r="4" fill="var(--rust)" />
        <circle cx="16" cy="16" r="1" fill="var(--bg)" />
      </svg>
      <span className={`font-display tracking-tight ${compact ? "text-xl" : "text-2xl"}`}>
        Our Turntable
      </span>
    </span>
  );
}
