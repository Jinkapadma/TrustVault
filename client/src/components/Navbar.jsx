import React, { useState } from 'react';
import { LogOut, Menu, X, Loader2, Download } from 'lucide-react';
import TrustVaultLogo from './TrustVaultLogo';
import usePwaInstall from '../hooks/usePwaInstall';
import PwaInstallModal from './PwaInstallModal';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', targetId: 'home-section' },
  { id: 'about', label: 'About', targetId: 'about-section' },
  { id: 'features', label: 'Features', targetId: 'features-section' },
  { id: 'contact', label: 'Contact', targetId: 'contact-section' },
];

export default function Navbar({
  user,
  activeSection = 'home',
  activeAuthMode = 'login',
  onSelectSection,
  onSignInClick,
  onSignUpClick,
  onLogout,
  isLoggingOut = false,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pwa = usePwaInstall();

  const handleNavClick = (item) => {
    setMobileMenuOpen(false);
    if (onSelectSection) {
      onSelectSection(item.id, item.targetId);
    }
  };

  return (
    <header className="fixed top-0 inset-x-0 z-40 w-full bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-[0_1px_6px_rgba(11,34,64,0.05)]">
      <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex flex-row items-center justify-between gap-4">
        <a
          href="#home-section"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick(NAV_ITEMS[0]);
          }}
          className="inline-flex items-center shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#17968B] rounded-lg"
          aria-label="TrustVault Home"
        >
          <TrustVaultLogo size="md" />
        </a>

        {!user ? (
          <>
            <nav className="hidden md:flex flex-row items-center gap-4 lg:gap-8" aria-label="Primary navigation">
              {NAV_ITEMS.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className={`tv-nav-link inline-flex items-center py-2 text-[14.5px] lg:text-[15px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? 'is-active text-[#0B2240] font-semibold'
                        : 'text-slate-600 hover:text-[#0B2240]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="hidden md:flex items-center gap-2 lg:gap-2.5 shrink-0">
              {!pwa.isInstalled && (
                <button
                  type="button"
                  onClick={pwa.promptInstall}
                  className="tv-btn-hover inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[#0B2240] hover:bg-slate-50 hover:border-[#17968B] text-[13px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#17968B] shrink-0" />
                  <span>Install App</span>
                </button>
              )}
              <button
                type="button"
                onClick={onSignInClick}
                className={`tv-btn-hover inline-flex items-center justify-center px-3.5 lg:px-4 py-1.5 rounded-lg border text-[13.5px] lg:text-[14px] font-semibold whitespace-nowrap cursor-pointer ${
                  activeSection === 'home' && activeAuthMode === 'login'
                    ? 'border-[#17968B] bg-[#EFF9F8] text-[#149184]'
                    : 'border-[#8ACBC5] text-[#149184] hover:bg-[#EFF9F8] hover:border-[#17968B]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={onSignUpClick}
                className={`tv-btn-hover inline-flex items-center justify-center px-3.5 lg:px-4 py-1.5 rounded-lg text-[13.5px] lg:text-[14px] font-semibold whitespace-nowrap shadow-xs cursor-pointer ${
                  activeSection === 'home' && activeAuthMode === 'register'
                    ? 'bg-[#127D73] text-white ring-2 ring-[#17968B]/30'
                    : 'bg-[#17968B] hover:bg-[#127D73] text-white'
                }`}
              >
                Sign Up
              </button>
            </div>

            <div className="md:hidden flex items-center gap-2 shrink-0">
              {!pwa.isInstalled && (
                <button
                  type="button"
                  onClick={pwa.promptInstall}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#8ACBC5] bg-[#EFF9F8] text-[#149184] text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>Install</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-center shrink-0 p-2 rounded-lg text-[#0B2240] hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-row items-center gap-3 min-w-0">
            <div className="hidden sm:flex flex-col items-end leading-tight min-w-0">
              <span className="text-sm font-semibold text-[#0B2240] truncate max-w-[220px]">
                {user.fullName}
              </span>
              <span className="text-xs text-slate-500 truncate max-w-[220px]">
                {user.email}
              </span>
            </div>
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              className="tv-btn-hover inline-flex items-center justify-center gap-2 shrink-0 px-4 py-2 rounded-lg border border-[#8ACBC5] text-[#149184] hover:bg-[#EFF9F8] hover:border-[#17968B] text-sm font-semibold whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isLoggingOut ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
              ) : (
                <LogOut className="w-4 h-4 shrink-0" />
              )}
              <span>{isLoggingOut ? 'Signing out...' : 'Sign Out'}</span>
            </button>
          </div>
        )}
      </div>

      {!user && mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 py-3 flex flex-col gap-1 shadow-md">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`w-full flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EFF9F8] text-[#149184] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-[#0B2240]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSignInClick?.();
              }}
              className="tv-btn-hover w-full flex items-center justify-center py-2.5 rounded-lg border border-[#8ACBC5] text-[#149184] font-semibold text-sm hover:bg-[#EFF9F8] cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSignUpClick?.();
              }}
              className="tv-btn-hover w-full flex items-center justify-center py-2.5 rounded-lg bg-[#17968B] hover:bg-[#127D73] text-white font-semibold text-sm cursor-pointer"
            >
              Sign Up
            </button>
            {!pwa.isInstalled && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  pwa.promptInstall();
                }}
                className="tv-btn-hover w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-slate-200 text-[#0B2240] font-semibold text-sm hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#17968B] shrink-0" />
                <span>Download Mobile App</span>
              </button>
            )}
          </div>
        </div>
      )}

      <PwaInstallModal
        isOpen={pwa.installGuideOpen}
        onClose={pwa.closeInstallGuide}
        canNativePrompt={pwa.canNativePrompt}
        isIos={pwa.isIos}
        isAndroid={pwa.isAndroid}
        isSecure={pwa.isSecure}
        isInstalled={pwa.isInstalled}
        onTriggerNativeInstall={pwa.promptInstall}
      />
    </header>
  );
}
