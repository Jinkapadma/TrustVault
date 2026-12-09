import React from 'react';
import {
  Home,
  FileText,
  Users,
  Share2,
  ShieldCheck,
  ShieldAlert,
  Settings,
  LogOut,
  Lock,
  Check,
  X,
  Loader2,
} from 'lucide-react';
import TrustVaultLogo from './TrustVaultLogo';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'my-documents', label: 'My Documents', icon: FileText },
  { id: 'shared-with-me', label: 'Shared With Me', icon: Users },
  { id: 'my-shares', label: 'My Shared Documents', icon: Share2 },
  { id: 'audit-log', label: 'Audit Log', icon: ShieldCheck },
  { id: 'security-center', label: 'Security Center', icon: ShieldAlert },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function DashboardSidebar({
  activeTab,
  onSelectTab,
  onLogout,
  isLoggingOut = false,
  mobileOpen = false,
  onCloseMobile,
}) {
  const sidebarBody = (
    <div className="h-full w-[268px] bg-gradient-to-b from-[#071F3B] via-[#0B2A4E] to-[#071F3B] text-white flex flex-col justify-between select-none border-r border-white/10">
      {/* Top Branding + Nav */}
      <div className="flex flex-col">
        <div className="h-[72px] px-5 flex items-center justify-between border-b border-white/12 bg-[#071F3B]/60">
          <TrustVaultLogo size="lg" variant="light" />
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="px-3.5 py-6 flex flex-col gap-2" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile?.();
                }}
                className={`group relative w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl text-[15.5px] transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#00B8AD] to-[#009E95] text-white font-bold shadow-[0_6px_18px_rgba(0,184,173,0.42)]'
                    : 'text-slate-200 font-medium hover:bg-[#00B8AD]/18 hover:text-[#00D4C7] hover:translate-x-1'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-1.5 rounded-r-full bg-[#00D4C7]"
                  />
                )}
                <Icon
                  className={`w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? 'text-white' : 'text-slate-300 group-hover:text-[#00D4C7]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Security Card + Logout */}
      <div className="px-4 pb-6 flex flex-col gap-4">
        <div className="rounded-2xl bg-[#10365B]/90 border border-[#00D4C7]/35 p-4 flex flex-col items-center text-center gap-3 shadow-inner">
          <div className="relative flex items-center justify-center">
            <div className="w-13 h-13 rounded-2xl bg-[#071F3B]/80 border border-[#00D4C7]/45 flex items-center justify-center">
              <Lock className="w-6 h-6 text-[#00D4C7]" />
            </div>
            <span className="absolute -bottom-1 -right-1 w-5.5 h-5.5 rounded-full bg-[#00B8AD] border-2 border-[#10365B] flex items-center justify-center">
              <Check className="w-3 h-3 text-white stroke-[3]" />
            </span>
          </div>
          <p className="text-[14.5px] font-semibold text-white leading-snug">
            Your documents
            <br />
            are always secure
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl text-[15.5px] font-semibold text-white bg-white/[0.08] border border-white/15 hover:bg-red-500/25 hover:border-red-400/60 transition-all duration-200 disabled:opacity-60 cursor-pointer"
        >
          {isLoggingOut ? (
            <Loader2 className="w-5 h-5 shrink-0 animate-spin text-[#00D4C7]" />
          ) : (
            <LogOut className="w-5 h-5 shrink-0 text-[#00D4C7]" />
          )}
          <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:flex shrink-0 sticky top-0 h-screen">
        {sidebarBody}
      </aside>

      {/* Mobile / Tablet Slide-over Sidebar */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Sidebar navigation"
        >
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#071F3B]/65 backdrop-blur-xs"
          />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
