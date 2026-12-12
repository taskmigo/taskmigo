/** Shared Taskmigo wordmark; the decorative icon is excluded from the accessible name. */
export function TaskmigoBrand() {
  return (
    <div className="relative z-10 inline-flex items-center gap-2.5 text-xl font-semibold tracking-tight">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="size-9 rounded-lg bg-primary p-1.5 text-primary-foreground"
      >
        <path d="M18 6 7 17l-5-5M22 10l-7 7-2-2" />
      </svg>
      <span>Taskmigo</span>
    </div>
  );
}
