export function XplLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#0F1B33" />
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="9"
        stroke="url(#xpl-ring)"
        strokeWidth="1.5"
      />
      <path
        d="M11 11L20 20M29 11L20 20M20 20L11 29M20 20L29 29"
        stroke="#CBD5E1"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="20" cy="20" r="3.4" fill="#3B82F6" />
      <circle cx="11" cy="11" r="1.9" fill="#60A5FA" />
      <circle cx="29" cy="29" r="1.9" fill="#60A5FA" />
      <defs>
        <linearGradient id="xpl-ring" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3B82F6" stopOpacity="0.8" />
          <stop offset="1" stopColor="#94A3B8" stopOpacity="0.35" />
        </linearGradient>
      </defs>
    </svg>
  );
}
