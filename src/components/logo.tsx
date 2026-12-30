export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="7" fill="var(--color-accent)" />
      <g fill="#fff">
        <rect x="7" y="9" width="18" height="3" rx="1" />
        <rect x="7" y="14.5" width="18" height="3" rx="1" opacity=".75" />
        <rect x="7" y="20" width="11" height="3" rx="1" opacity=".5" />
      </g>
    </svg>
  );
}
