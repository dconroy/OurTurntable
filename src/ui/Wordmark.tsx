export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      <svg
        aria-hidden="true"
        width={compact ? 22 : 28}
        height={compact ? 22 : 28}
        viewBox="0 0 32 32"
      >
        <circle cx="16" cy="16" r="15" fill="var(--vinyl)" stroke="currentColor" />
        <path d="M4 16a12 12 0 0 1 12-12M28 16a12 12 0 0 1-12 12M7 16a9 9 0 0 1 9-9" fill="none" stroke="var(--paper)" />
        <circle cx="16" cy="16" r="6" fill="var(--signal)" />
        <circle cx="16" cy="16" r="1.5" fill="var(--vinyl)" />
      </svg>
      <span className={`font-display font-black tracking-[-0.055em] ${compact ? "text-xl" : "text-2xl"}`}>
        Our Turntable
      </span>
    </span>
  );
}
