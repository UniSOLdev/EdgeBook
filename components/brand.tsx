export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span
        aria-hidden
        className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-sea text-foam shadow-sm"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 16c4-8 12-8 16 0" />
          <path d="M7 16h10" />
          <circle cx="12" cy="9" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <span className="font-display text-xl font-semibold tracking-tight text-ink">EdgeBook</span>
    </div>
  );
}
