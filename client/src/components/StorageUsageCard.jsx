import React from 'react';
import { PieChart, Database } from 'lucide-react';
import { formatFileSize } from './DocumentUploadCard';

export default function StorageUsageCard({ storageInfo, isLoading = false }) {
  const hasData = Boolean(storageInfo);
  const usedBytes = storageInfo?.usedBytes ?? 0;
  const quotaBytes = storageInfo?.quotaBytes ?? 0;
  const rawPct = hasData && quotaBytes > 0 ? (usedBytes / quotaBytes) * 100 : 0;
  const displayPct = rawPct > 0 && rawPct < 1 ? rawPct.toFixed(1) : Math.round(rawPct);
  const barWidth = hasData ? Math.min(100, Math.max(usedBytes > 0 ? 3 : 0, rawPct)) : 0;

  return (
    <div className="tv-card-hover relative overflow-hidden w-full lg:w-[360px] shrink-0 rounded-2xl bg-white/72 backdrop-blur-sm border border-[#D5E2EF] shadow-[0_10px_28px_rgba(7,31,59,0.06)] p-6 sm:p-7 flex flex-col justify-between gap-4">
      <Database
        aria-hidden="true"
        className="pointer-events-none absolute right-5 top-5 w-16 h-16 text-[#10365B]/10"
      />

      <div className="relative z-10 flex items-center gap-2.5">
        <PieChart className="w-5 h-5 text-[#00B8AD] shrink-0" />
        <h3 className="text-[19px] font-bold text-[#071F3B]">Storage Usage</h3>
      </div>

      {!hasData ? (
        <div className="relative z-10 flex flex-col gap-2 py-2">
          <span className="text-lg font-bold text-[#071F3B]">
            {isLoading ? 'Checking...' : 'Unable to retrieve data'}
          </span>
          <span className="text-xs text-[#52677D]">
            {isLoading
              ? 'Loading storage usage from backend...'
              : 'Storage usage metrics could not be loaded.'}
          </span>
        </div>
      ) : (
        <div className="relative z-10 flex flex-col gap-2.5">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-[28px] font-extrabold text-[#071F3B]">
              {formatFileSize(usedBytes)}
            </span>
            <span className="text-[15px] font-semibold text-[#52677D]">
              / {formatFileSize(quotaBytes)}
            </span>
          </div>

          <div className="w-full h-3 rounded-full bg-[#EAF2FA] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00B8AD] to-[#00D4C7] transition-all duration-300"
              style={{ width: `${barWidth}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[13.5px]">
            <span className="font-bold text-[#008C83]">{displayPct}% Used</span>
            <span className="text-[#52677D] font-semibold">
              {storageInfo.provider === 'gridfs'
                ? 'MongoDB GridFS'
                : storageInfo.isCloud
                ? 'R2 Private'
                : 'Local Private (Dev)'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
