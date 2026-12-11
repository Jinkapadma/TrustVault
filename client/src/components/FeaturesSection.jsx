import React from 'react';
import { ShieldCheck, FolderLock, KeyRound, Activity } from 'lucide-react';

const FEATURE_CARDS = [
  {
    icon: ShieldCheck,
    title: 'Secure Authentication',
    description:
      'Protect user accounts through secure login and session management.',
    status: 'Active in Phase 1',
    isLive: true,
  },
  {
    icon: FolderLock,
    title: 'Document Management',
    description:
      'Organize and manage important documents securely.',
    status: 'Planned (Phase 2)',
    isLive: false,
  },
  {
    icon: KeyRound,
    title: 'Access Control',
    description:
      'Control who can view or access shared documents.',
    status: 'Planned (Phase 2)',
    isLive: false,
  },
  {
    icon: Activity,
    title: 'Audit Tracking',
    description:
      'Track important activities to improve transparency.',
    status: 'Auth Logs Active · Docs Planned',
    isLive: true,
  },
];

export default function FeaturesSection({ isVisible = true }) {
  return (
    <section
      id="features-section"
      aria-label="TrustVault Features"
      className="relative w-full min-h-[calc(100vh-4rem)] scroll-mt-16 bg-white/70 backdrop-blur-[1px] border-t border-slate-200/80 flex flex-col justify-center py-14 sm:py-16 px-4 sm:px-6 lg:px-10 overflow-hidden"
    >
      <div
        className={`tv-reveal ${
          isVisible ? 'is-visible' : ''
        } w-full max-w-[1180px] mx-auto flex flex-col gap-10`}
      >
        {/* Header */}
        <div className="flex flex-col items-center text-center max-w-[660px] mx-auto gap-3">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-[#0B2240]/5 text-[#0B2240] border border-[#0B2240]/10">
            Security Capabilities
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B2240] tracking-tight">
            Built for Complete Document Control
          </h2>
          <p className="text-[15.5px] text-slate-600 leading-relaxed">
            Phase 1 delivers hardened authentication, session persistence, and login audit records. Document upload, sharing, and permission revocation roll out in Phase 2.
          </p>
        </div>

        {/* Four Feature Cards in Responsive Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {FEATURE_CARDS.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="group tv-card-hover relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-[#FAFBFD] to-[#F1F7FC] p-5 sm:p-7 shadow-[0_8px_24px_rgba(11,34,64,0.05)]"
              >
                <div className="flex flex-col gap-4">
                  <div className="flex flex-row flex-wrap items-center justify-between gap-2.5">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                        feature.isLive
                          ? 'bg-[#17968B]/12 text-[#149184] border border-[#17968B]/25'
                          : 'bg-[#0B2240]/8 text-[#0B2240] border border-[#0B2240]/15'
                      }`}
                    >
                      <Icon className="w-6 h-6 tv-icon-hover" />
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-semibold whitespace-nowrap ${
                        feature.isLive
                          ? 'bg-[#EFF9F8] text-[#149184] border border-[#8ACBC5]/70'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {feature.isLive && (
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full bg-[#17968B] tv-status-pulse"
                        />
                      )}
                      {feature.status}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-xl font-bold text-[#0B2240] leading-snug">
                      {feature.title}
                    </h3>
                    <p className="text-[14.5px] text-slate-600 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

