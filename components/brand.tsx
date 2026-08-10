export function BrandMark({ className = "", light = false }: { className?: string; light?: boolean }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span
        aria-hidden
        className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-b from-sea to-sea-deep text-foam shadow-[0_0_0_1px_rgba(42,157,173,0.35)]"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 16c4-8 12-8 16 0" />
          <path d="M7 16h10" />
          <circle cx="12" cy="9" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <span
        className={`font-display text-xl font-semibold tracking-tight ${
          light ? "text-foam" : "text-ink"
        }`}
      >
        EdgeBook
      </span>
    </div>
  );
}
