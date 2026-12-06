import React, { useState } from 'react';
import {
  ShieldCheck,
  UserCheck,
  Mail,
  Calendar,
  Lock,
  LogOut,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import WaveBackground from '../components/WaveBackground';
import { logoutUser, extractErrorMessage } from '../services/api';

export default function DashboardPage({ user, onLoggedOut }) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setLogoutError('');
    setIsLoggingOut(true);

    try {
      await logoutUser();
      onLoggedOut();
    } catch (err) {
      setLogoutError(extractErrorMessage(err, 'Failed to sign out. Please try again.'));
    } finally {
      setIsLoggingOut(false);
    }
  };

  const formattedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Active';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8FC]">
      <Navbar
        user={user}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
      />

      <main className="relative flex-1 w-full flex flex-col trustvault-hero-bg overflow-hidden py-10 sm:py-14 pb-28">
        <WaveBackground />

        <div className="relative z-10 w-full max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
          {logoutError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 shadow-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span className="min-w-0 flex-1">{logoutError}</span>
            </div>
          )}

          {/* Welcome & Identity Card */}
          <section className="w-full flex flex-col bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-[0_12px_36px_rgba(11,34,64,0.08)]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-100">
              <div className="flex flex-row items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-[#0D2545] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6 text-[#3AD0C3]" />
                </div>
                <div className="min-w-0 flex flex-col">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#17968B]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Authenticated Workspace</span>
                  </div>
                  <h1 className="text-2xl sm:text-[28px] font-bold text-[#0B2240] tracking-tight truncate">
                    Welcome, {user.fullName}
                  </h1>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="tv-btn-hover w-full sm:w-auto inline-flex items-center justify-center gap-2 shrink-0 px-5 py-2.5 rounded-lg bg-[#17968B] hover:bg-[#127D73] text-white font-semibold text-sm whitespace-nowrap shadow-sm disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer"
              >
                {isLoggingOut ? (
                  <>
                    <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                    <span>Signing Out...</span>
                  </>
                ) : (
                  <>
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Log Out</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-6 flex flex-col md:flex-row items-stretch gap-4">
              <div className="flex-1 min-w-0 flex flex-col rounded-xl bg-[#F8FBFE] border border-slate-200/70 p-4">
                <div className="flex flex-row items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  <UserCheck className="w-3.5 h-3.5 shrink-0 text-[#17968B]" />
                  <span>Full Name</span>
                </div>
                <p className="mt-1.5 text-[15px] font-semibold text-[#0B2240] break-words">
                  {user.fullName}
                </p>
              </div>

              <div className="flex-1 min-w-0 flex flex-col rounded-xl bg-[#F8FBFE] border border-slate-200/70 p-4">
                <div className="flex flex-row items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-[#17968B]" />
                  <span>Email Address</span>
                </div>
                <p className="mt-1.5 text-[15px] font-semibold text-[#0B2240] break-all">
                  {user.email}
                </p>
              </div>

              <div className="flex-1 min-w-0 flex flex-col rounded-xl bg-[#F8FBFE] border border-slate-200/70 p-4">
                <div className="flex flex-row items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  <Calendar className="w-3.5 h-3.5 shrink-0 text-[#17968B]" />
                  <span>Role &amp; Joined</span>
                </div>
                <p className="mt-1.5 text-[15px] font-semibold text-[#0B2240] capitalize">
                  {user.role || 'user'} · {formattedDate}
                </p>
              </div>
            </div>
          </section>

          {/* Phase 1 Security Posture Card */}
          <section className="w-full flex flex-col md:flex-row items-stretch gap-6">
            <div className="group tv-card-hover flex-1 min-w-0 flex flex-col bg-white rounded-2xl p-6 border border-slate-200/80 shadow-[0_8px_24px_rgba(11,34,64,0.06)]">
              <div className="flex flex-row items-center gap-2.5 text-[#0B2240] font-bold text-base">
                <Lock className="w-5 h-5 shrink-0 text-[#17968B] tv-icon-hover" />
                <h2>Session Security Active</h2>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Your session is stored securely in MongoDB with HTTP-only cookie protection, CSRF token verification, and automatic session regeneration upon login.
              </p>
            </div>

            <div className="group tv-card-hover flex-1 min-w-0 flex flex-col bg-white rounded-2xl p-6 border border-slate-200/80 shadow-[0_8px_24px_rgba(11,34,64,0.06)]">
              <div className="flex flex-row items-center gap-2.5 text-[#0B2240] font-bold text-base">
                <ShieldCheck className="w-5 h-5 shrink-0 text-[#17968B] tv-icon-hover" />
                <h2>Phase 1 Foundation Complete</h2>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Authentication, session persistence, and immutable login audit logging are active. Secure document upload, sharing, viewing, and revocation will be enabled in upcoming phases.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

