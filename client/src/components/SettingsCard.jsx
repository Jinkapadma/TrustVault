import React from 'react';
import {
  UserCheck,
  Mail,
  Calendar,
  ShieldCheck,
  Lock,
  HardDrive,
  Cloud,
  CheckCircle2,
  Smartphone,
  Download,
} from 'lucide-react';
import usePwaInstall from '../hooks/usePwaInstall';
import PwaInstallModal from './PwaInstallModal';

export default function SettingsCard({ user, storageInfo }) {
  const formattedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Not available';

  const hasStorageInfo = Boolean(storageInfo);
  const isGridFsStorage = storageInfo?.provider === 'gridfs';
  const isCloudStorage = Boolean(storageInfo?.isCloud || isGridFsStorage);
  const pwa = usePwaInstall();

  return (
    <div className="w-full flex flex-col gap-7">
      {/* Account Profile Card */}
      <section
        aria-label="Account Profile"
        className="tv-card-hover w-full bg-white/72 backdrop-blur-sm rounded-2xl p-6 sm:p-8 border border-[#D5E2EF] shadow-[0_10px_30px_rgba(7,31,59,0.06)]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-[#D5E2EF]">
          <div className="flex flex-col gap-1">
            <h2 className="text-[22px] sm:text-[24px] font-bold text-[#071F3B]">
              Account Profile
            </h2>
            <p className="text-[15px] text-[#52677D]">
              Verified identity stored in MongoDB Atlas
            </p>
          </div>

          <span className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-bold bg-[#E6FAF8] text-[#008C83] border border-[#00B8AD]/35">
            <CheckCircle2 className="w-4 h-4 text-[#00B8AD]" />
            <span>Authenticated Account</span>
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="group flex flex-col gap-2.5 rounded-2xl bg-gradient-to-br from-[#F4F9FE] to-[#EAF2FA] border border-[#D5E2EF] p-5 sm:p-6 transition-all duration-200 hover:border-[#00B8AD]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#071F3B] text-[#00D4C7] flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5 tv-icon-hover" />
              </div>
              <span className="text-xs font-bold text-[#52677D] uppercase tracking-wider">
                Full Name
              </span>
            </div>
            <p className="text-[17px] sm:text-[18px] font-bold text-[#102A43] break-words">
              {user?.fullName}
            </p>
          </div>

          <div className="group flex flex-col gap-2.5 rounded-2xl bg-gradient-to-br from-[#F4F9FE] to-[#EAF2FA] border border-[#D5E2EF] p-5 sm:p-6 transition-all duration-200 hover:border-[#00B8AD]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#00B8AD] text-white flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5 tv-icon-hover" />
              </div>
              <span className="text-xs font-bold text-[#52677D] uppercase tracking-wider">
                Email Address
              </span>
            </div>
            <p className="text-[17px] sm:text-[18px] font-bold text-[#102A43] break-all">
              {user?.email}
            </p>
          </div>

          <div className="group flex flex-col gap-2.5 rounded-2xl bg-gradient-to-br from-[#F4F9FE] to-[#EAF2FA] border border-[#D5E2EF] p-5 sm:p-6 transition-all duration-200 hover:border-[#00B8AD]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#10365B] text-[#00D4C7] flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5 tv-icon-hover" />
              </div>
              <span className="text-xs font-bold text-[#52677D] uppercase tracking-wider">
                Role &amp; Joined
              </span>
            </div>
            <p className="text-[17px] sm:text-[18px] font-bold text-[#102A43] capitalize">
              {user?.role || 'user'} · {formattedDate}
            </p>
          </div>
        </div>
      </section>

      {/* Session & Storage Cards Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Session & CSRF Protection */}
        <div className="group tv-card-hover bg-white/72 backdrop-blur-sm rounded-2xl p-6 sm:p-8 border border-[#D5E2EF] shadow-[0_10px_28px_rgba(7,31,59,0.06)] flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <div className="w-13 h-13 rounded-2xl bg-[#00B8AD]/15 border border-[#00B8AD]/35 text-[#008C83] flex items-center justify-center shrink-0">
                <Lock className="w-6 h-6 tv-icon-hover" />
              </div>
              <div className="flex flex-col">
                <h3 className="text-[20px] sm:text-[21px] font-bold text-[#071F3B]">
                  Session &amp; CSRF Protection
                </h3>
                <span className="text-xs font-semibold text-[#008C83] uppercase tracking-wider">
                  Active Security Enforcement
                </span>
              </div>
            </div>

            <p className="text-[15.5px] sm:text-[16px] text-[#52677D] leading-relaxed">
              Your session is stored securely in MongoDB with <strong className="text-[#102A43]">HTTP-only cookies</strong>, automatic <strong className="text-[#102A43]">session regeneration</strong> on login, and strict <strong className="text-[#102A43]">CSRF token verification</strong> on every mutation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <span className="px-3 py-1.5 rounded-lg bg-[#EAF2FA] border border-[#D5E2EF] text-xs font-bold text-[#071F3B]">
              HttpOnly Cookie
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-[#EAF2FA] border border-[#D5E2EF] text-xs font-bold text-[#071F3B]">
              Session Regeneration
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-[#E6FAF8] border border-[#00B8AD]/40 text-xs font-bold text-[#008C83]">
              CSRF Protected
            </span>
          </div>
        </div>

        {/* Private Document Storage */}
        <div className="group tv-card-hover bg-white/72 backdrop-blur-sm rounded-2xl p-6 sm:p-8 border border-[#D5E2EF] shadow-[0_10px_28px_rgba(7,31,59,0.06)] flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-4">
                <div className="w-13 h-13 rounded-2xl bg-[#071F3B] text-[#00D4C7] flex items-center justify-center shrink-0">
                  {isCloudStorage ? (
                    <Cloud className="w-6 h-6 tv-icon-hover" />
                  ) : (
                    <HardDrive className="w-6 h-6 tv-icon-hover" />
                  )}
                </div>
                <div className="flex flex-col">
                  <h3 className="text-[20px] sm:text-[21px] font-bold text-[#071F3B]">
                    Private Document Storage
                  </h3>
                  <span className="text-xs font-semibold text-[#52677D] uppercase tracking-wider">
                    Storage Adapter Status
                  </span>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shrink-0 ${
                  isCloudStorage
                    ? 'bg-[#E6FAF8] text-[#008C83] border border-[#00B8AD]/40'
                    : 'bg-[#EAF2FA] text-[#071F3B] border border-[#D5E2EF]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isCloudStorage ? 'bg-[#00B8AD]' : 'bg-[#10365B]'
                  }`}
                />
                <span>
                  {!hasStorageInfo
                    ? 'Unable to retrieve data'
                    : isGridFsStorage
                    ? 'MongoDB GridFS Active'
                    : isCloudStorage
                    ? 'Cloudflare R2 Active'
                    : 'Local Private (Dev)'}
                </span>
              </span>
            </div>

            <p className="text-[15.5px] sm:text-[16px] text-[#52677D] leading-relaxed">
              {!hasStorageInfo
                ? 'Storage adapter status is currently unavailable. Refresh documents to retrieve verified configuration details.'
                : isGridFsStorage
                ? 'Documents are stored permanently and privately inside MongoDB Atlas GridFS using random object keys, SHA-256 checksums, and authenticated backend streaming until deleted by the owner.'
                : isCloudStorage
                ? 'Documents are stored privately in Cloudflare R2 using unpredictable random keys and streamed only through authenticated backend endpoints.'
                : 'Local development mode is active using the private local storage adapter (outside the frontend directory).'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <span className="px-3 py-1.5 rounded-lg bg-[#EAF2FA] border border-[#D5E2EF] text-xs font-bold text-[#071F3B]">
              Signature Validated
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-[#EAF2FA] border border-[#D5E2EF] text-xs font-bold text-[#071F3B]">
              SHA-256 Checksum
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-[#EAF2FA] border border-[#D5E2EF] text-xs font-bold text-[#071F3B]">
              No Public URLs
            </span>
          </div>
        </div>
      </section>

      {/* Prominent Audit Information Section */}
      <section
        aria-label="Audit Information"
        className="group tv-card-hover bg-gradient-to-r from-[#071F3B] via-[#0B2A4E] to-[#10365B] text-white rounded-2xl p-6 sm:p-8 border border-[#10365B] shadow-[0_12px_32px_rgba(7,31,59,0.16)] flex flex-col md:flex-row md:items-center md:justify-between gap-5"
      >
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-13 h-13 rounded-2xl bg-[#00B8AD]/20 border border-[#00D4C7]/45 text-[#00D4C7] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-7 h-7 tv-icon-hover" />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-[19px] sm:text-[21px] font-bold text-white">
                Tamper-Evident Security Auditing
              </h3>
              <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-[#00B8AD] text-white">
                HMAC-SHA256 Chained
              </span>
            </div>
            <p className="text-[15px] sm:text-[16px] text-slate-200 leading-relaxed">
              Every login, upload, preview, download, share, permission change, and revocation is recorded in a hash-chained audit log that detects unauthorized modifications.
            </p>
          </div>
        </div>
      </section>

      {/* Mobile & Desktop App Install Card */}
      <section
        aria-label="Downloadable App"
        className="group tv-card-hover bg-white/72 backdrop-blur-sm rounded-2xl p-6 sm:p-8 border border-[#D5E2EF] shadow-[0_10px_28px_rgba(7,31,59,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5"
      >
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-13 h-13 rounded-2xl bg-[#071F3B] text-[#00D4C7] flex items-center justify-center shrink-0">
            <Smartphone className="w-6 h-6 tv-icon-hover" />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-[19px] sm:text-[21px] font-bold text-[#071F3B]">
                TrustVault Mobile &amp; Desktop App
              </h3>
              <span
                className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold ${
                  pwa.isInstalled
                    ? 'bg-[#E6FAF8] text-[#008C83] border border-[#00B8AD]/40'
                    : 'bg-[#EAF2FA] text-[#071F3B] border border-[#D5E2EF]'
                }`}
              >
                {pwa.isInstalled ? 'Installed App Mode' : 'Ready to Install'}
              </span>
            </div>
            <p className="text-[15px] text-[#52677D] leading-relaxed">
              Install TrustVault on your Android phone, iPhone, or desktop for quick launch and full-screen mobile workspace access.
            </p>
          </div>
        </div>

        {!pwa.isInstalled && (
          <button
            type="button"
            onClick={pwa.promptInstall}
            className="tv-btn-hover inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#00B8AD] hover:bg-[#009E95] text-white text-sm font-semibold shadow-sm cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Install App</span>
          </button>
        )}
      </section>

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
    </div>
  );
}
