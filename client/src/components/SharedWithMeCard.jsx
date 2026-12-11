import React from 'react';
import {
  FileText,
  Image as ImageIcon,
  Eye,
  Download,
  Loader2,
  Users,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import { formatFileSize } from './DocumentUploadCard';
import { SharePermissionPill } from './MySharesCard';

function getFileTypeLabel(mimeType) {
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType === 'image/png') return 'PNG';
  if (mimeType === 'image/jpeg') return 'JPEG';
  return 'FILE';
}

export function PermissionBadge({ permission }) {
  return <SharePermissionPill permission={permission} variant="recipient" />;
}

export default function SharedWithMeCard({
  shares,
  pagination,
  isLoading,
  downloadingId,
  onPageChange,
  onPreview,
  onDownload,
}) {
  return (
    <section
      aria-label="Shared With Me"
      className="w-full flex flex-col bg-white/72 backdrop-blur-sm rounded-2xl p-6 sm:p-8 border border-[#D5E2EF] shadow-[0_10px_30px_rgba(7,31,59,0.06)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-[#D5E2EF]">
        <div className="flex flex-col gap-1">
          <h2 className="text-[21px] sm:text-[23px] font-bold text-[#071F3B]">
            Shared Documents ({pagination.total})
          </h2>
          <p className="text-[15px] text-[#52677D]">
            Documents other TrustVault users have shared with your account.
          </p>
        </div>

        <span className="inline-flex items-center self-start sm:self-auto px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-bold bg-[#E6FAF8] text-[#008C83] border border-[#00B8AD]/35">
          {pagination.total} {pagination.total === 1 ? 'Shared File' : 'Shared Files'}
        </span>
      </div>

      {isLoading ? (
        <div className="py-14 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-[#17968B]" />
          <span className="text-sm font-medium">Loading shared documents...</span>
        </div>
      ) : shares.length === 0 ? (
        <div className="py-14 px-4 flex flex-col items-center justify-center text-center gap-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#0D2545]/6 text-[#0D2545] flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#0B2240]">
            No documents shared with you yet
          </h3>
          <p className="text-sm text-slate-500 max-w-[400px]">
            When another registered TrustVault user shares a document with your email address, it will appear here with your assigned permissions.
          </p>
        </div>
      ) : (
        <div className="mt-4 flex flex-col divide-y divide-slate-100">
          {shares.map((share) => {
            const doc = share.document;
            if (!doc) return null;

            const isPdf = doc.mimeType === 'application/pdf';
            const canDownload = share.permission === 'VIEW_AND_DOWNLOAD';
            const isDownloading = downloadingId === doc.id;
            const sharedDate = share.createdAt
              ? new Date(share.createdAt).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })
              : '';

            return (
              <div
                key={share.id}
                className="py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 hover:bg-[#F8FBFE] rounded-xl px-2 sm:px-3 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isPdf
                        ? 'bg-red-50 text-red-600 border border-red-100'
                        : 'bg-[#E3F2FD] text-[#149184] border border-[#B3D9EE]'
                    }`}
                  >
                    {isPdf ? (
                      <FileText className="w-5 h-5" />
                    ) : (
                      <ImageIcon className="w-5 h-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-[16.5px] font-bold text-[#102A43] break-all">
                        {doc.originalName}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11.5px] font-bold bg-[#EAF2FA] text-[#071F3B]">
                        {getFileTypeLabel(doc.mimeType)}
                      </span>
                      <PermissionBadge permission={share.permission} />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-[#52677D]">
                      <span>
                        From:{' '}
                        <strong className="font-semibold text-[#102A43]">
                          {share.owner?.fullName || share.owner?.email}
                        </strong>
                      </span>
                      <span>·</span>
                      <span>{formatFileSize(doc.fileSize)}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#52677D]" />
                        <span>Shared {sharedDate}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPreview(doc, canDownload)}
                    className="tv-btn-hover inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#00B8AD]/60 bg-[#E6FAF8] text-[#008C83] hover:bg-[#00B8AD] hover:text-white text-[14px] font-semibold cursor-pointer"
                  >
                    <Eye className="w-4 h-4 shrink-0" />
                    <span>Preview</span>
                  </button>

                  {canDownload && (
                    <button
                      type="button"
                      onClick={() => onDownload(doc)}
                      disabled={isDownloading}
                      className="tv-btn-hover inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00B8AD] hover:bg-[#009E95] text-white text-[14px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {isDownloading ? (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4 shrink-0" />
                      )}
                      <span>{isDownloading ? 'Downloading...' : 'Download'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={pagination.page <= 1 || isLoading}
            onClick={() => onPageChange(pagination.page - 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0B2240] hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>

          <span className="text-xs font-medium text-slate-600">
            Page {pagination.page} of {pagination.totalPages}
          </span>

          <button
            type="button"
            disabled={pagination.page >= pagination.totalPages || isLoading}
            onClick={() => onPageChange(pagination.page + 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0B2240] hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
}
