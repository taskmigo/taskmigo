/** Decorative abstraction of work becoming organized; not a representation of product functionality. */
export function ClarityMotif() {
  return (
    <svg viewBox="0 0 360 360" fill="none" aria-hidden="true" className="w-full max-w-sm text-muted-foreground">
      <g stroke="currentColor" strokeWidth="1" opacity=".16">
        <circle cx="180" cy="180" r="146" />
        <circle cx="180" cy="180" r="116" />
        <path d="M180 16v328M16 180h328M64 64l232 232M296 64 64 296" strokeDasharray="3 7" />
      </g>
      <g stroke="currentColor" strokeWidth="1.5" opacity=".35" strokeLinecap="round" strokeLinejoin="round">
        <path d="M75 101h42l33 79M75 180h75M75 259h42l33-79" />
        <path d="M210 180h33l28-61M243 180l28 61" />
        <circle cx="75" cy="101" r="5" />
        <circle cx="75" cy="180" r="5" />
        <circle cx="75" cy="259" r="5" />
        <circle cx="271" cy="119" r="5" />
        <circle cx="271" cy="241" r="5" />
      </g>
      <rect x="137" y="137" width="86" height="86" rx="20" className="fill-background stroke-border" />
      <rect x="150" y="150" width="60" height="60" rx="14" className="fill-primary/10" />
      <path
        d="m164 180 11 11 22-24"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-primary"
      />
      <g className="fill-background stroke-border" strokeWidth="1">
        <rect x="45" y="84" width="44" height="34" rx="8" />
        <rect x="45" y="163" width="44" height="34" rx="8" />
        <rect x="45" y="242" width="44" height="34" rx="8" />
        <rect x="262" y="102" width="54" height="34" rx="8" />
        <rect x="262" y="224" width="54" height="34" rx="8" />
      </g>
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".35">
        <path d="M56 96h22m-22 10h12M56 175h22m-22 10h12M56 254h22m-22 10h12M273 114h31m-31 10h17M273 236h31m-31 10h17" />
      </g>
    </svg>
  );
}
