export function Logo({ className = 'h-7 w-7' }: { className?: string }) {
  // A hand cupping a coin/seed — "tulong" (help) given, then recorded.
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="Tulong">
      <rect width="32" height="32" rx="9" fill="hsl(168 64% 26%)" />
      <circle cx="16" cy="12.5" r="4.2" fill="hsl(14 72% 56%)" />
      <path
        d="M7 19.5c2.4 3.4 6 5 9 5s6.6-1.6 9-5c-1.4-.7-2.7-.4-3.9.2-1.5.8-3.2 1.3-5.1 1.3s-3.6-.5-5.1-1.3C9.7 19.1 8.4 18.8 7 19.5Z"
        fill="hsl(40 50% 96%)"
      />
    </svg>
  );
}
