import React from 'react';
import {
  Smartphone,
  Share,
  MoreVertical,
  Download,
  CheckCircle2,
  X,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';

export default function PwaInstallModal({
  isOpen,
  onClose,
  canNativePrompt,
  isIos,
  isAndroid,
  isSecure = true,
  isInstalled,
  onTriggerNativeInstall,
}) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Install TrustVault App"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#071F3B]/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] bg-white rounded-2xl border border-[#D5E2EF] shadow-2xl p-6 flex flex-col gap-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#071F3B] text-[#00D4C7] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#071F3B]">Download TrustVault App</h3>
              <p className="text-xs text-[#52677D]">
                Install directly to your phone or desktop home screen
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#071F3B] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isInstalled ? (
          <div className="rounded-xl border border-[#00B8AD]/40 bg-[#E6FAF8] p-4 flex items-center gap-3 text-sm font-semibold text-[#071F3B]">
            <CheckCircle2 className="w-5 h-5 text-[#008C83] shrink-0" />
            <span>TrustVault is already installed on this device.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {!isSecure && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Mobile browsers require HTTPS to download/install web apps. Open your deployed HTTPS link (<strong className="font-semibold">https://client-lovat-eta-50.vercel.app</strong>) on your phone instead of a local HTTP IP address.
                </span>
              </div>
            )}

            {canNativePrompt && (
              <button
                type="button"
                onClick={onTriggerNativeInstall}
                className="tv-btn-hover w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#00B8AD] hover:bg-[#009E95] text-white text-sm font-bold shadow-sm cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Install TrustVault Now</span>
              </button>
            )}

            <div
              className={`rounded-xl border p-4 flex flex-col gap-2 ${
                isAndroid
                  ? 'border-[#00B8AD] bg-[#F2FCFB]'
                  : 'border-[#D5E2EF] bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[#071F3B]">
                <MoreVertical className="w-4 h-4 text-[#00B8AD] shrink-0" />
                <span>Android &amp; Desktop (Chrome / Edge)</span>
              </div>
              <p className="text-xs sm:text-[13px] text-[#52677D] leading-relaxed">
                Open this site over HTTPS (or localhost), tap the browser <strong className="text-[#071F3B]">⋮ Menu</strong> or address-bar install icon, and choose{' '}
                <strong className="text-[#071F3B]">Install app</strong> /{' '}
                <strong className="text-[#071F3B]">Add to Home screen</strong>.
              </p>
            </div>

            <div
              className={`rounded-xl border p-4 flex flex-col gap-2 ${
                isIos
                  ? 'border-[#00B8AD] bg-[#F2FCFB]'
                  : 'border-[#D5E2EF] bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[#071F3B]">
                <Share className="w-4 h-4 text-[#00B8AD] shrink-0" />
                <span>iPhone &amp; iPad (Safari)</span>
              </div>
              <p className="text-xs sm:text-[13px] text-[#52677D] leading-relaxed">
                Open in <strong className="text-[#071F3B]">Safari</strong>, tap the{' '}
                <strong className="text-[#071F3B]">Share (↑)</strong> button, scroll down, and tap{' '}
                <strong className="text-[#071F3B]">Add to Home Screen</strong>.
              </p>
            </div>

            <div className="rounded-xl border border-[#D5E2EF] bg-[#F8FAFC] p-3.5 flex items-start gap-2.5 text-xs text-[#52677D]">
              <ShieldCheck className="w-4 h-4 text-[#00B8AD] shrink-0 mt-0.5" />
              <span>
                The installed app runs in full-screen standalone mode while keeping private documents encrypted in transit and streamed only via live backend sessions.
              </span>
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#D5E2EF] text-sm font-semibold text-[#071F3B] hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
