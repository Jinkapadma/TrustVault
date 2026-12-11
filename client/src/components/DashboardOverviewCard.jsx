import React from 'react';
import {
  FileText,
  Users,
  Share2,
  Database,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { formatFileSize } from './DocumentUploadCard';

export default function DashboardOverviewCard({
  user,
  totalDocuments,
  sharedWithMeCount,
  activeSharesCount,
  storageInfo,
  onNavigate,
}) {
  const stats = [
    {
      label: 'My Documents',
      value: totalDocuments == null ? '—' : totalDocuments,
      icon: FileText,
      accent: 'bg-[#071F3B] text-[#00D4C7]',
      tab: 'my-documents',
    },
    {
      label: 'Shared With Me',
      value: sharedWithMeCount == null ? '—' : sharedWithMeCount,
      icon: Users,
      accent: 'bg-[#00B8AD] text-white',
      tab: 'shared-with-me',
    },
    {
      label: 'Active Shares',
      value: activeSharesCount == null ? '—' : activeSharesCount,
      icon: Share2,
      accent: 'bg-[#10365B] text-[#00D4C7]',
      tab: 'my-shares',
    },
    {
      label: 'Storage Used',
      value: storageInfo ? formatFileSize(storageInfo.usedBytes ?? 0) : '—',
      icon: Database,
      accent: 'bg-[#00B8AD] text-white',
      tab: 'my-documents',
    },
  ];

  return (
    <div className="w-full flex flex-col gap-7">
      <div className="tv-card-hover rounded-2xl bg-white/72 backdrop-blur-sm border border-[#D5E2EF] shadow-[0_10px_28px_rgba(7,31,59,0.06)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#071F3B] text-[#00D4C7] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="text-[22px] sm:text-[25px] font-bold text-[#071F3B]">
              Welcome back, {user?.fullName}
            </h2>
            <p className="text-[15.5px] sm:text-[16px] text-[#52677D] leading-relaxed">
              Your protected workspace is active. Manage files, review shared permissions, or inspect tamper-evident audit activity.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('my-documents')}
          className="tv-btn-hover inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-[#00B8AD] hover:bg-[#009E95] text-white text-[15.5px] font-semibold shrink-0 shadow-sm cursor-pointer"
        >
          <span>Go to My Documents</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className="group tv-card-hover text-left bg-gradient-to-br from-white/80 via-white/72 to-[#EAF5FC]/75 backdrop-blur-sm rounded-2xl border border-[#D5E2EF] p-6 shadow-[0_8px_24px_rgba(7,31,59,0.06)] flex items-center justify-between gap-4 cursor-pointer"
            >
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#52677D] uppercase tracking-wider">
                  {item.label}
                </span>
                <span className="text-3xl sm:text-[34px] font-extrabold text-[#071F3B] leading-none">
                  {item.value}
                </span>
              </div>
              <div
                className={`w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${item.accent}`}
              >
                <Icon className="w-6 h-6 tv-icon-hover" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
