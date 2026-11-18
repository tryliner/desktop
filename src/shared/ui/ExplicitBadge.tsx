export interface ExplicitBadgeProps {
  size?: "sm" | "md";
  className?: string;
}

export function ExplicitBadge({
  size = "sm",
  className = "",
}: ExplicitBadgeProps) {
  const dim = size === "md" ? "h-[15px] w-[15px]" : "h-[13px] w-[13px]";
  const glyph = size === "md" ? 9 : 8;

  // the E is a path, not text, so font metrics can't push it off-centre
  return (
    <span
      aria-label="Explicit"
      className={`inline-flex shrink-0 ${dim} items-center justify-center rounded-[3px] bg-fill-strong text-text-secondary ${className}`}
    >
      <svg width={glyph} height={glyph} viewBox="0 0 10 10" aria-hidden>
        <path
          d="M2.2 1H7.8V2.4H3.8V4.3H7.2V5.7H3.8V7.6H7.8V9H2.2Z"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}

export default ExplicitBadge;
