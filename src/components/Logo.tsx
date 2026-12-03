/** Mark: a chip seen through an inspection viewfinder. Same geometry as public/favicon.svg. */
export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#101C2C" />
      <g fill="none" stroke="#20C997" strokeWidth="4" strokeLinecap="round">
        <path d="M10 20V10h10M44 10h10v10M54 44v10H44M20 54H10V44" />
      </g>
      <g fill="#2684B2">
        <rect x="17" y="24" width="6" height="3.5" rx="1" />
        <rect x="17" y="30.25" width="6" height="3.5" rx="1" />
        <rect x="17" y="36.5" width="6" height="3.5" rx="1" />
        <rect x="41" y="24" width="6" height="3.5" rx="1" />
        <rect x="41" y="30.25" width="6" height="3.5" rx="1" />
        <rect x="41" y="36.5" width="6" height="3.5" rx="1" />
      </g>
      <rect x="22" y="20" width="20" height="24" rx="3" fill="#E8EEF5" />
      <circle cx="32" cy="32" r="5" fill="#20C997" />
      <circle cx="26.5" cy="24.5" r="1.6" fill="#101C2C" />
      <circle cx="49" cy="49" r="3" fill="#D9E021" />
    </svg>
  );
}
