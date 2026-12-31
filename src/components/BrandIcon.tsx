import { useId } from 'react';

interface BrandIconProps {
  size?: number;
  className?: string;
}

export function BrandIcon({ size = 44, className }: BrandIconProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `fbt-bg-${uid}`;
  const curveId = `fbt-curve-${uid}`;
  const areaId = `fbt-area-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient id={curveId} x1="12" y1="48" x2="52" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="52%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#f97316" />
        </linearGradient>
        <linearGradient id={areaId} x1="32" y1="16" x2="32" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill={`url(#${bgId})`}
        stroke="#334155"
        strokeWidth="2"
      />
      <path d="M12 48 H52 M12 36 H52" stroke="#334155" strokeWidth="1.25" strokeOpacity="0.65" />
      <line
        x1="12"
        y1="22"
        x2="52"
        y2="22"
        stroke="#94a3b8"
        strokeWidth="1.75"
        strokeDasharray="3.5 3.5"
        strokeLinecap="round"
      />
      <path d="M12 48 L22 41 L32 37 L41 25 L50 14 L50 48 Z" fill={`url(#${areaId})`} />
      <path
        d="M12 50 L24 45 L35 40 L48 31"
        stroke="#a855f7"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.7"
      />
      <path
        d="M12 48 L22 41 L32 37 L41 25 L50 14"
        stroke={`url(#${curveId})`}
        strokeWidth="3.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="41" r="2.75" fill="#3b82f6" stroke="#0f172a" strokeWidth="1.2" />
      <circle cx="32" cy="37" r="2.75" fill="#10b981" stroke="#0f172a" strokeWidth="1.2" />
      <circle cx="41" cy="25" r="3" fill="#34d399" stroke="#0f172a" strokeWidth="1.2" />
      <path
        d="M50 8.5 L51.6 12.4 L55.5 14 L51.6 15.6 L50 19.5 L48.4 15.6 L44.5 14 L48.4 12.4 Z"
        fill="#fb923c"
      />
      <circle cx="50" cy="14" r="2" fill="#fff7ed" />
    </svg>
  );
}
