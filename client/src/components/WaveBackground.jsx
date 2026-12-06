import React from 'react';

export default function WaveBackground() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden leading-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-[110px] sm:h-[150px] md:h-[180px]"
        preserveAspectRatio="none"
      >
        <path
          d="M0 120C240 60 480 65 720 110C960 155 1200 135 1440 70V200H0V120Z"
          fill="#D4ECEE"
          fillOpacity="0.65"
        />
        <path
          d="M0 145C280 95 560 120 860 148C1100 170 1290 135 1440 100V200H0V145Z"
          fill="#BCE3E6"
          fillOpacity="0.7"
        />
        <path
          d="M0 172C360 138 720 182 1080 158C1240 147 1360 134 1440 124V200H0V172Z"
          fill="#A9DADF"
          fillOpacity="0.55"
        />
      </svg>
    </div>
  );
}

