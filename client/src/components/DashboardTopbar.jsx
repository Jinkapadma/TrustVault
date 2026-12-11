import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Menu,
  LogOut,
  Settings,
  Users,
  ShieldCheck,
  Search,
  X,
  Download,
} from 'lucide-react';
import usePwaInstall from '../hooks/usePwaInstall';
import PwaInstallModal from './PwaInstallModal';

function getInitials(fullName = '') {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function DashboardTopbar({
  user,
  sharedCount = 0,
  searchQuery = '',
  onSearchChange,
  onOpenMobileSidebar,
  onSelectTab,
  onLogout,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const pwa = usePwaInstall();

  const notifRef = useRef(null);
  const userMenuRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const initials = getInitials(user?.fullName);

  return (
    <header className="shrink-0 z-30 h-[72px] w-full bg-white/75 backdrop-blur-md border-b border-[#D5E2EF] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shadow-[0_2px_10px_rgba(7,31,59,0.04)]">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden p-2.5 rounded-xl text-[#071F3B] hover:bg-[#EAF2FA] cursor-pointer shrink-0"
        >
          <Menu className="w-6 h-6" />
        </button>

        {typeof onSearchChange === 'function' && (
          <div className="relative w-full max-w-md hidden sm:flex items-center">
            <Search className="w-4 h-4 text-[#52677D] absolute left-3.5 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search documents, users..."
              aria-label="Search documents or users"
              className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#F3F7FC] border border-[#D5E2EF] text-sm text-[#102A43] placeholder-[#7B8FA3] focus:outline-none focus:border-[#00B8AD] focus:bg-white transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 p-1 text-[#52677D] hover:text-[#071F3B] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        {!pwa.isInstalled && (
          <button
            type="button"
            onClick={pwa.promptInstall}
            aria-label="Install TrustVault App"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#00B8AD]/45 bg-[#E6FAF8] hover:bg-[#00B8AD] hover:text-white text-[#008C83] text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">Install App</span>
            <span className="md:hidden">App</span>
          </button>
        )}
        {/* Notifications Bell */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setUserMenuOpen(false);
            }}
            aria-label="Workspace notifications"
            className="relative p-2.5 rounded-full text-[#102A43] hover:text-[#071F3B] hover:bg-[#EAF2FA] transition-colors cursor-pointer"
          >
            <Bell className="w-5 h-5" />
            {sharedCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10.5px] font-bold flex items-center justify-center leading-none">
                {sharedCount > 9 ? '9+' : sharedCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl bg-white border border-[#D5E2EF] shadow-xl p-4 z-40">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#D5E2EF]/70">
                <span className="text-xs font-bold text-[#071F3B] uppercase tracking-wider">
                  Workspace Activity
                </span>
                <ShieldCheck className="w-4 h-4 text-[#00B8AD]" />
              </div>
              <div className="py-2.5 flex flex-col gap-2 text-sm text-[#52677D]">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onSelectTab('shared-with-me');
                  }}
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#EAF2FA] text-left text-[#102A43] cursor-pointer"
                >
                  <Users className="w-4 h-4 text-[#00B8AD] shrink-0" />
                  <span>
                    {sharedCount > 0
                      ? `${sharedCount} active document(s) shared with you.`
                      : 'No active shared documents right now.'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onSelectTab('audit-log');
                  }}
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#EAF2FA] text-left text-[#102A43] cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#071F3B] shrink-0" />
                  <span>View tamper-evident audit activity log</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div ref={userMenuRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            className="flex items-center gap-3 py-1.5 px-2.5 rounded-full hover:bg-[#EAF2FA] transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-[#071F3B] text-[#00D4C7] text-sm font-bold flex items-center justify-center shrink-0 shadow-xs">
              {initials}
            </span>
            <span className="hidden sm:inline text-[15.5px] font-semibold text-[#102A43] max-w-[180px] truncate">
              {user?.fullName}
            </span>
            <ChevronDown className="w-4 h-4 text-[#52677D] shrink-0" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-[min(15rem,calc(100vw-2rem))] rounded-2xl bg-white border border-[#D5E2EF] shadow-xl py-2 z-40">
              <div className="px-4 py-2.5 border-b border-[#D5E2EF]/70">
                <p className="text-[15px] font-bold text-[#071F3B] truncate">
                  {user?.fullName}
                </p>
                <p className="text-xs text-[#52677D] truncate">{user?.email}</p>
              </div>

              {!pwa.isInstalled && (
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    pwa.promptInstall();
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm font-medium text-[#102A43] hover:bg-[#EAF2FA] flex items-center gap-2.5 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#00B8AD]" />
                  <span>Install App</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onSelectTab('settings');
                }}
                className="w-full px-4 py-2.5 text-left text-sm font-medium text-[#102A43] hover:bg-[#EAF2FA] flex items-center gap-2.5 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#00B8AD]" />
                <span>Account Settings</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onLogout();
                }}
                className="w-full px-4 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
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
