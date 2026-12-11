const cards: readonly (readonly [x: number, y: number])[] = [
  [34, 36],
  [10, 117],
  [34, 198],
  [264, 36],
  [288, 117],
  [264, 198],
];

export function HomeMotif() {
  return (
    <svg viewBox="0 0 360 270" fill="none" aria-hidden="true" className="w-full max-w-sm text-muted-foreground">
      {[48, 80, 112].map((radius) => (
        <circle key={radius} cx="180" cy="135" r={radius} stroke="currentColor" strokeDasharray="3 7" opacity=".25" />
      ))}
      <path d="M65 54L180 135L295 54M65 216L180 135L295 216M42 135H318" stroke="var(--primary)" opacity=".35" />
      {cards.map(([x, y]) => (
        <g key={x + ":" + y}>
          <rect x={x} y={y} width="62" height="36" rx="8" fill="var(--background)" stroke="var(--border)" />
          <path
            d={`M${x + 10} ${y + 12}h42 M${x + 10} ${y + 22}h26`}
            stroke="currentColor"
            strokeLinecap="round"
            opacity=".5"
          />
        </g>
      ))}
      <rect x="142" y="97" width="76" height="76" rx="18" fill="var(--accent)" stroke="var(--primary)" />
      <path
        d="m160 135 13 13 28-30"
        stroke="var(--primary)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
