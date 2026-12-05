interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = 'h-8 w-8' }: BrandLogoProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="editalRadarGrad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="55%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10" fill="url(#editalRadarGrad)" />
      <circle cx="18" cy="18" r="10.5" stroke="white" strokeOpacity="0.32" strokeWidth="1.5" />
      <circle cx="18" cy="18" r="6" stroke="white" strokeOpacity="0.65" strokeWidth="1.5" />
      <path
        d="M18 18L25.5 10.5"
        stroke="#67E8F9"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18" r="2.3" fill="white" />
      <circle cx="25.5" cy="10.5" r="2" fill="#A5F3FC" />
    </svg>
  );
}
