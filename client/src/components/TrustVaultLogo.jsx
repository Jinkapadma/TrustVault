import React from 'react';

export function ShieldMark({ className = 'w-9 h-9', variant = 'default' }) {
  const isLight = variant === 'light';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} tv-logo-mark`}
      aria-hidden="true"
    >
      {/* Back arc of teal orbital swoosh */}
      <path
        d="M10 34C10 24.5 19 19 32 19C45 19 54 24.5 54 34"
        stroke={isLight ? '#5EEAD4' : '#27A89E'}
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.4"
      />
      {/* Shield */}
      <path
        d="M32 6L12 14.5V30.5C12 43.8 20.5 55.2 32 59C43.5 55.2 52 43.8 52 30.5V14.5L32 6Z"
        fill={isLight ? '#153661' : '#0D2545'}
        stroke={isLight ? '#2DD4BF' : 'none'}
        strokeWidth={isLight ? '1.6' : '0'}
      />
      {/* Subtle inner shield highlight */}
      <path
        d="M32 9.5L15 16.7V30.4C15 41.9 22.1 51.8 32 55.3C41.9 51.8 49 41.9 49 30.4V16.7L32 9.5Z"
        fill={isLight ? '#1B4375' : '#112E54'}
      />
      {/* White Padlock */}
      <path
        d="M26.5 29V25.5C26.5 22.46 28.96 20 32 20C35.04 20 37.5 22.46 37.5 25.5V29"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="23.5" y="28.5" width="17" height="13.5" rx="3" fill="#FFFFFF" />
      <circle cx="32" cy="34.2" r="1.7" fill="#0D2545" />
      <rect x="31.1" y="34.8" width="1.8" height="3.6" rx="0.9" fill="#0D2545" />
      {/* Front teal orbital swoosh */}
      <path
        d="M6.5 31.5C8.5 39.5 19.5 43.2 33 41.5C46.5 39.8 56.8 33.5 57.5 25.8"
        stroke={isLight ? '#2DD4BF' : '#22A89C'}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function TrustVaultLogo({ size = 'md', variant = 'default' }) {
  const iconClass = size === 'lg' ? 'w-12 h-12 shrink-0' : 'w-9 h-9 shrink-0';
  const textClass = size === 'lg' ? 'text-2xl sm:text-[28px]' : 'text-[22px]';
  const isLight = variant === 'light';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none tv-logo-hover">
      <ShieldMark className={iconClass} variant={variant} />
      <span className={`${textClass} font-bold tracking-tight leading-none whitespace-nowrap`}>
        <span className={isLight ? 'text-white' : 'text-[#0B2240]'}>Trust</span>
        <span className={isLight ? 'text-[#2DD4BF]' : 'text-[#17968B]'}>Vault</span>
      </span>
    </div>
  );
}
