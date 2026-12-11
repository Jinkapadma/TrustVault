import React from 'react';
import { Lock, Users, ShieldCheck } from 'lucide-react';
import { ShieldMark } from './TrustVaultLogo';
import VaultHeroIllustration from './VaultHeroIllustration';
import WaveBackground from './WaveBackground';
import AuthPanel from './AuthPanel';

const VALUE_PILLARS = [
  {
    icon: Lock,
    line1: 'Private',
    line2: 'by default',
  },
  {
    icon: Users,
    line1: 'Permission-',
    line2: 'based access',
  },
  {
    icon: ShieldCheck,
    line1: 'Auditable',
    line2: 'activity',
  },
];

export default function HomeSection({
  activeMode,
  loginEmailRef,
  registerNameRef,
  onSelectLogin,
  onSelectRegister,
  onCloseAuth,
  onAuthSuccess,
}) {
  const showAuthPanel = activeMode === 'login' || activeMode === 'register';

  return (
    <section
      id="home-section"
      aria-label="TrustVault Home"
      className="relative w-full min-h-[calc(100vh-4rem)] scroll-mt-16 trustvault-hero-bg overflow-hidden flex flex-col justify-center py-8 pb-20 sm:py-12 sm:pb-28"
    >
      <WaveBackground />

      <div className="relative z-10 w-full max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-10">
        <div
          className={`w-full flex ${
            showAuthPanel
              ? 'flex-col-reverse lg:flex-row lg:items-center lg:justify-between gap-8 sm:gap-10 lg:gap-12'
              : 'flex-col items-center justify-center'
          }`}
        >
          {/* TrustVault Logo & Content */}
          <div
            className={`w-full ${
              showAuthPanel ? 'lg:flex-1 min-w-0' : 'max-w-[620px]'
            } flex flex-col items-center text-center transition-all duration-300`}
          >
            <div className="relative mb-3 flex items-center justify-center tv-logo-hover">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute w-24 h-24 rounded-full bg-[#17968B]/15 blur-md tv-pulse-aura"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute w-20 h-20 rounded-full border-2 border-[#17968B]/30 tv-pulse-ring"
              />
              <ShieldMark className="relative z-10 w-14 h-14 sm:w-[70px] sm:h-[74px] shrink-0 drop-shadow-[0_6px_14px_rgba(13,37,69,0.14)]" />
            </div>

            <h1 className="text-[28px] sm:text-[38px] lg:text-[44px] font-extrabold tracking-tight text-[#0B2240] leading-[1.14]">
              Your documents.
              <br />
              Under your <span className="text-[#17968B]">control.</span>
            </h1>

            <p className="mt-3 text-[14.5px] sm:text-[16.5px] text-slate-600 max-w-[420px] leading-relaxed px-1">
              Securely share confidential files with the people you trust.
            </p>

            <VaultHeroIllustration />

            <div className="mt-2 w-full max-w-[440px] flex flex-row items-stretch justify-center divide-x divide-slate-200/90 pt-2">
              {VALUE_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.line1}
                    className="group flex-1 min-w-0 flex flex-col items-center px-1.5 sm:px-2 transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#0D2545]/6 flex items-center justify-center shrink-0 mb-1.5 group-hover:bg-[#17968B]/12 transition-colors">
                      <Icon className="w-4 h-4 text-[#0D2545] group-hover:text-[#17968B] tv-icon-hover" />
                    </div>
                    <span className="text-[11.5px] sm:text-[13px] font-semibold text-[#0B2240] leading-tight">
                      {pillar.line1}
                      <br />
                      {pillar.line2}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Half: Visible only after clicking Sign In or Sign Up in Navbar */}
          {showAuthPanel && (
            <div className="w-full lg:flex-1 min-w-0 flex flex-col items-center justify-center">
              <AuthPanel
                activeMode={activeMode}
                loginEmailRef={loginEmailRef}
                registerNameRef={registerNameRef}
                onSelectLogin={onSelectLogin}
                onSelectRegister={onSelectRegister}
                onClose={onCloseAuth}
                onAuthSuccess={onAuthSuccess}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
