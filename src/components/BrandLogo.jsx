import React, { useId } from 'react';

export default function BrandLogo({ className = 'w-7 h-7 rounded-lg', title = 'Central de Agentes' }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `brand-bg-${uid}`;
  const arcId = `brand-arc-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="58" x2="58" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e1b4b" />
          <stop offset="52%" stopColor="#6d28d9" />
          <stop offset="100%" stopColor="#0891b2" />
        </linearGradient>
        <linearGradient id={arcId} x1="12" y1="12" x2="50" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f5d0fe" />
          <stop offset="50%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#a5f3fc" />
        </linearGradient>
      </defs>

      <rect width="64" height="64" rx="15" fill={`url(#${bgId})`} />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="14"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1.5"
      />

      {/* Sinapses conectando o núcleo orquestrador aos agentes */}
      <path
        d="M32 32 L47 19 M32 32 L47 45 M32 32 L13.5 32"
        stroke="rgba(255,255,255,0.58)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Arco orbital em formato de "C" (Central / Mesa Multiagente) */}
      <path
        d="M45.5 19.5 A19 19 0 1 0 45.5 44.5"
        stroke={`url(#${arcId})`}
        strokeWidth="4.6"
        strokeLinecap="round"
      />

      {/* Nós satélites (agentes) */}
      <circle cx="47" cy="19" r="4.3" fill="#67e8f9" />
      <circle cx="47" cy="45" r="4.3" fill="#6ee7b7" />
      <circle cx="13.5" cy="32" r="4" fill="#f5d0fe" />

      {/* Núcleo central (orquestração) */}
      <circle cx="32" cy="32" r="9.2" fill="rgba(255,255,255,0.22)" />
      <circle cx="32" cy="32" r="5.6" fill="#ffffff" />
    </svg>
  );
}
