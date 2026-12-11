import React from 'react';
import TrustVaultLogo from './TrustVaultLogo';

const FOOTER_LINKS = [
  { id: 'home', label: 'Home', targetId: 'home-section' },
  { id: 'about', label: 'About', targetId: 'about-section' },
  { id: 'features', label: 'Features', targetId: 'features-section' },
  { id: 'contact', label: 'Contact', targetId: 'contact-section' },
];

export default function Footer({ onSelectSection }) {
  return (
    <footer className="w-full bg-[#071931] text-slate-300 border-t border-white/10 py-8 px-4 sm:px-6 lg:px-10">
      <div className="w-full max-w-[1180px] mx-auto flex flex-col md:flex-row items-center justify-between gap-5 text-center md:text-left">
        <div className="flex flex-col items-center md:items-start gap-2">
          <a
            href="#home-section"
            onClick={(e) => {
              e.preventDefault();
              onSelectSection?.('home', 'home-section');
            }}
            className="inline-flex items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4BF]"
          >
            <TrustVaultLogo size="md" variant="light" />
          </a>
          <p className="text-xs text-slate-400">
            Secure document sharing · Access Control &amp; Tamper-Evident Audit
          </p>
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2" aria-label="Footer navigation">
          {FOOTER_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => onSelectSection?.(link.id, link.targetId)}
              className="text-sm text-slate-300 hover:text-[#2DD4BF] transition-colors cursor-pointer"
            >
              {link.label}
            </button>
          ))}
        </nav>

        <p className="text-xs text-slate-400">
          © {new Date().getFullYear()} TrustVault. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

