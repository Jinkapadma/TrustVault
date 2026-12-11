import React from 'react';
import { ShieldCheck, Users, Activity, ArrowUp } from 'lucide-react';

const ABOUT_CARDS = [
  {
    icon: ShieldCheck,
    title: 'Secure by Design',
    description:
      'Protect important documents using secure authentication and controlled access.',
  },
  {
    icon: Users,
    title: 'Permission-Based Sharing',
    description:
      'Give users controlled access to documents based on their assigned permissions.',
  },
  {
    icon: Activity,
    title: 'Transparent Activity Tracking',
    description:
      'Maintain a clear record of important document activities.',
  },
];

function AboutSecurityIllustration() {
  return (
    <div className="flex items-center justify-center w-full max-w-[270px] sm:max-w-[330px] lg:max-w-[360px] mx-auto select-none">
      <svg
        viewBox="0 0 360 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto drop-shadow-[0_14px_28px_rgba(11,34,64,0.10)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="aboutVaultCard" x1="40" y1="30" x2="320" y2="195" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0D2545" />
            <stop offset="100%" stopColor="#143A6B" />
          </linearGradient>
          <linearGradient id="aboutTealAccent" x1="140" y1="55" x2="225" y2="165" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2DD4BF" />
            <stop offset="100%" stopColor="#149184" />
          </linearGradient>
        </defs>

        {/* Soft ambient backdrop */}
        <rect x="18" y="20" width="324" height="180" rx="24" fill="#E6F1FA" />

        {/* Central Enterprise Vault Panel */}
        <rect x="42" y="36" width="276" height="148" rx="18" fill="url(#aboutVaultCard)" />

        {/* Subtle grid lines */}
        <path d="M62 72H132M62 88H116M62 104H124" stroke="#6488B4" strokeWidth="4" strokeLinecap="round" opacity="0.45" />
        <path d="M236 72H298M244 88H298M232 104H298" stroke="#6488B4" strokeWidth="4" strokeLinecap="round" opacity="0.45" />

        {/* Connection nodes */}
        <circle cx="90" cy="138" r="14" fill="#183F73" stroke="#2DD4BF" strokeWidth="2.5" />
        <circle cx="90" cy="138" r="4.5" fill="#2DD4BF" />
        <circle cx="270" cy="138" r="14" fill="#183F73" stroke="#2DD4BF" strokeWidth="2.5" />
        <circle cx="270" cy="138" r="4.5" fill="#2DD4BF" />
        <path d="M104 138H146M214 138H256" stroke="#2DD4BF" strokeWidth="2.5" strokeDasharray="5 5" strokeLinecap="round" />

        {/* Center Shield Emblem */}
        <path
          d="M180 54L142 70V101C142 127.5 158.2 150.4 180 158C201.8 150.4 218 127.5 218 101V70L180 54Z"
          fill="url(#aboutTealAccent)"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M167 107L176 116L194 97"
          stroke="#FFFFFF"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export default function AboutSection({ isVisible = true, onBackToHome }) {
  return (
    <section
      id="about-section"
      aria-label="About TrustVault"
      className="relative w-full min-h-[calc(100vh-4rem)] scroll-mt-16 bg-[#F8FAFC]/75 backdrop-blur-[1px] border-t border-slate-200/80 flex flex-col justify-center py-12 sm:py-16 px-4 sm:px-6 lg:px-10"
    >
      <div
        className={`tv-reveal ${
          isVisible ? 'is-visible' : ''
        } w-full max-w-[1180px] mx-auto flex flex-col gap-10`}
      >
        {/* Top Row: Heading, Intro, and Security Illustration */}
        <div className="flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-12">
          <div className="w-full lg:flex-1 min-w-0 flex flex-col items-start gap-4">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-[#17968B]/10 text-[#149184] border border-[#17968B]/20">
              Platform Architecture
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B2240] tracking-tight">
              About TrustVault
            </h2>
            <p className="text-[15.5px] sm:text-[16.5px] text-slate-600 leading-relaxed max-w-[580px]">
              TrustVault is an enterprise-ready secure document-sharing platform built to give individuals and teams strict control over sensitive files—combining verified identity, session security, and clear accountability from day one.
            </p>
            <div className="pt-1 w-full sm:w-auto">
              <button
                type="button"
                onClick={onBackToHome}
                className="tv-btn-hover w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B2240] hover:bg-[#13335D] text-white text-sm font-semibold shadow-sm cursor-pointer"
              >
                <ArrowUp className="w-4 h-4 shrink-0" />
                <span>Back to Home</span>
              </button>
            </div>
          </div>

          <div className="w-full lg:w-[360px] shrink-0 flex items-center justify-center">
            <AboutSecurityIllustration />
          </div>
        </div>

        {/* Bottom Row: Three Information Cards */}
        <div className="w-full flex flex-col md:flex-row items-stretch gap-5 lg:gap-6">
          {ABOUT_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <article
                key={card.title}
                className="group tv-card-hover flex-1 min-w-0 flex flex-col rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 lg:p-7 shadow-[0_8px_24px_rgba(11,34,64,0.05)]"
              >
                <div className="w-12 h-12 rounded-xl bg-[#0D2545] text-[#2DD4BF] flex items-center justify-center shrink-0 mb-5">
                  <Icon className="w-6 h-6 tv-icon-hover" />
                </div>
                <h3 className="text-lg font-bold text-[#0B2240] leading-snug">
                  {card.title}
                </h3>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                  {card.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

