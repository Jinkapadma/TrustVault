import React from 'react';

export default function VaultHeroIllustration() {
  return (
    <div className="relative flex items-center justify-center w-full max-w-[240px] sm:max-w-[290px] lg:max-w-[300px] mx-auto my-2 select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full bg-radial from-[#17968B]/18 via-[#A9DADF]/20 to-transparent blur-xl tv-pulse-aura"
      />
      <svg
        viewBox="0 0 320 210"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-full h-auto drop-shadow-[0_12px_24px_rgba(24,91,181,0.12)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="haloGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#CFE5F8" stopOpacity="0.8" />
            <stop offset="70%" stopColor="#DCECFB" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#EAF3FA" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="folderBackGrad" x1="80" y1="45" x2="215" y2="170" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E62BD" />
            <stop offset="100%" stopColor="#144994" />
          </linearGradient>
          <linearGradient id="folderFrontGrad" x1="85" y1="80" x2="225" y2="175" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B8CEE" />
            <stop offset="100%" stopColor="#1966C4" />
          </linearGradient>
          <linearGradient id="shieldBadgeGrad" x1="186" y1="104" x2="246" y2="184" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#26B3A6" />
            <stop offset="100%" stopColor="#117E74" />
          </linearGradient>
        </defs>

        {/* Soft ambient halo */}
        <ellipse cx="160" cy="115" rx="142" ry="78" fill="url(#haloGrad)" />

        {/* Back orbital ring */}
        <path
          d="M52 126C48 90 100 66 168 68C236 70 278 96 270 128"
          stroke="#7DC7CF"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.4"
        />

        {/* Folder back body + tab */}
        <path
          d="M84 56C84 49.37 89.37 44 96 44H132C136.5 44 140.6 46.5 142.8 50.4L146.5 57H216C222.63 57 228 62.37 228 69V148C228 154.63 222.63 160 216 160H96C89.37 160 84 154.63 84 148V56Z"
          fill="url(#folderBackGrad)"
        />

        {/* Peeking Document 2 (back sheet) */}
        <rect x="112" y="34" width="96" height="82" rx="6" fill="#E9F2FC" />
        {/* Peeking Document 1 (front sheet) */}
        <rect x="102" y="42" width="104" height="86" rx="6" fill="#FFFFFF" />
        {/* Document lines */}
        <rect x="116" y="54" width="44" height="4.5" rx="2.25" fill="#CBDDF2" />
        <rect x="116" y="64" width="74" height="4" rx="2" fill="#DCE8F6" />
        <rect x="116" y="73" width="64" height="4" rx="2" fill="#DCE8F6" />

        {/* Folder front flap */}
        <path
          d="M78 86C78 79.92 82.92 75 89 75H221C227.08 75 232 79.92 232 86V149C232 155.63 226.63 161 220 161H90C83.37 161 78 155.63 78 149V86Z"
          fill="url(#folderFrontGrad)"
        />
        {/* Subtle top edge highlight on folder flap */}
        <path
          d="M89 76.5H221"
          stroke="#7AB8FF"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* Front orbital swoosh */}
        <path
          d="M44 114C46 146 105 162 174 148C236 135 276 112 272 86"
          stroke="#49B9C2"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.8"
        />

        {/* Verified Teal Shield Badge */}
        <path
          d="M216 104L185 116.5V139C185 158.8 198.2 175.8 216 181.5C233.8 175.8 247 158.8 247 139V116.5L216 104Z"
          fill="url(#shieldBadgeGrad)"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M204.5 141.5L212.5 149.5L228.5 132.5"
          stroke="#FFFFFF"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

