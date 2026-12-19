/** Decorative two-colour print for public pages; never presented as album art. */
export function RecordPrint() {
  return (
    <svg
      viewBox="0 0 400 400"
      aria-hidden="true"
      className="w-full rounded-sm shadow-xl"
    >
      <rect width="400" height="400" fill="var(--rust)" />
      <g transform="translate(228 236) rotate(-25)">
        <circle r="198" fill="var(--vinyl)" />
        {Array.from({ length: 32 }, (_, i) => (
          <circle
            key={i}
            r={74 + i * 3.75}
            stroke="var(--paper)"
            strokeOpacity={i % 8 ? 0.13 : 0.35}
            fill="none"
          />
        ))}
        <circle r="66" fill="var(--paper)" />
        <path d="M-66 0a66 66 0 0 1 132 0Z" fill="var(--rust)" />
        <circle r="7" fill="var(--vinyl)" />
        <path d="M-28 28h56m-44 6h32" stroke="var(--vinyl)" strokeWidth="2" />
      </g>
      <path d="M24 26h112M24 34h82M24 42h54" stroke="var(--on-rust)" strokeWidth="3" />
    </svg>
  );
}
