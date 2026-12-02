/** Logo provisoire de l'application (deux orbites stylisées). */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8e80ff" />
          <stop offset="1" stopColor="#3dd6c6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="10" fill="url(#logo-grad)" />
      <circle cx="16" cy="16" r="4.2" fill="#fff" />
      <ellipse cx="16" cy="16" rx="10" ry="4.6" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.6" transform="rotate(-30 16 16)" />
    </svg>
  );
}
