import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Eye,
  Download,
  Trash2,
  Share2,
  MoreVertical,
  Loader2,
  FolderOpen,
  ChevronRight,
  Database,
  Calendar,
} from 'lucide-react';
import { formatFileSize } from './DocumentUploadCard';

function getFileExtensionBadge(mimeType, originalName = '') {
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType === 'image/png') return 'PNG';
  if (mimeType === 'image/jpeg') {
    return originalName.toLowerCase().endsWith('.jpeg') ? 'JPEG' : 'JPG';
  }
  return 'FILE';
}

function DocumentTypeBadgeArt({ mimeType, originalName }) {
  const isPdf = mimeType === 'application/pdf';
  const label = getFileExtensionBadge(mimeType, originalName);

  if (isPdf) {
    return (
      <div className="relative flex items-center justify-center w-20 h-20 mx-auto my-2 select-none">
        <svg viewBox="0 0 80 88" className="w-16 h-[72px] drop-shadow-xs" aria-hidden="true">
          <path
            d="M12 6C12 2.69 14.69 0 18 0H50L70 20V82C70 85.31 67.31 88 64 88H18C14.69 88 12 85.31 12 82V6Z"
            fill="#E02D3A"
          />
          <path d="M50 0L70 20H56C52.69 20 50 17.31 50 14V0Z" fill="#F27982" />
          {/* Stylised PDF mark */}
          <path
            d="M39 27C37 27 36 30 37.5 34.5C39 39 43.5 45.5 47 49.5C50.5 53.5 53 54 53 51.5C53 49 48.5 48 43 49C37.5 50 30.5 53 28 56C25.5 59 27 61 29.5 60C32 59 36.5 52 39 45C41.5 38 41 27 39 27Z"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
        <span className="absolute right-0 bottom-2 px-2 py-0.5 rounded-md bg-[#0B2240] text-white text-[10px] font-bold tracking-wide shadow-xs">
          {label}
        </span>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center w-20 h-20 mx-auto my-2 select-none">
      <div className="w-[68px] h-[68px] rounded-2xl bg-[#DCEFF9] border-2 border-[#B3D9EE] flex items-end justify-center overflow-hidden relative shadow-xs">
        <span className="absolute top-3 left-3.5 w-3.5 h-3.5 rounded-full bg-[#F5B935]" />
        <svg viewBox="0 0 68 40" className="w-full h-10" aria-hidden="true">
          <path d="M0 40L20 18L36 33L48 21L68 40H0Z" fill="#1B9AAA" />
          <path d="M24 40L44 16L68 40H24Z" fill="#127D8C" />
        </svg>
      </div>
      <span className="absolute right-0 bottom-1.5 px-2 py-0.5 rounded-md bg-[#17968B] text-white text-[10px] font-bold tracking-wide shadow-xs">
        {label}
      </span>
    </div>
  );
}

export default function DocumentListCard({
  documents,
  pagination,
  sortBy = 'newest',
  isLoading,
  downloadingId,
  deletingId,
  onSortChange,
  onPageChange,
  onPreview,
  onDownload,
  onShare,
  onRequestDelete,
}) {
  const [openMenuId, setOpenMenuId] = useState(null);
  const menuContainerRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target)) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const totalPages = pagination?.totalPages || 1;
  const currentPage = pagination?.page || 1;
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <section aria-label="Your Documents" className="w-full flex flex-col gap-5">
      {/* Section Header + Sort Dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#071F3B] text-[#00D4C7] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <h2 className="text-[21px] sm:text-[23px] font-bold text-[#071F3B]">
            Your Documents ({pagination?.total ?? documents.length})
          </h2>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <label htmlFor="documents-sort-select" className="sr-only">
            Sort documents
          </label>
          <select
            id="documents-sort-select"
            value={sortBy}
            onChange={(e) => onSortChange?.(e.target.value)}
            className="px-4 py-2.5 rounded-xl bg-white border border-[#D5E2EF] text-sm font-semibold text-[#102A43] shadow-xs focus:outline-none focus:border-[#00B8AD] cursor-pointer"
          >
            <option value="newest">Sort by: Newest First</option>
            <option value="oldest">Sort by: Oldest First</option>
            <option value="name">Sort by: Name (A–Z)</option>
            <option value="size">Sort by: Largest First</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white/72 backdrop-blur-sm rounded-2xl border border-[#D5E2EF] py-16 flex flex-col items-center justify-center gap-3 text-[#52677D] shadow-xs">
          <Loader2 className="w-7 h-7 animate-spin text-[#00B8AD]" />
          <span className="text-[15.5px] font-medium">Loading your documents...</span>
        </div>
      ) : documents.length === 0 ? (
        <div className="bg-white/72 backdrop-blur-sm rounded-2xl border border-[#D5E2EF] py-16 px-6 flex flex-col items-center justify-center text-center gap-3 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#EAF2FA] text-[#071F3B] flex items-center justify-center">
            <FolderOpen className="w-7 h-7" />
          </div>
          <h3 className="text-[19px] font-bold text-[#071F3B]">
            No documents uploaded yet
          </h3>
          <p className="text-[15px] text-[#52677D] max-w-[420px]">
            Use the upload area above to store PDF, PNG, JPG, or JPEG documents securely in your private vault.
          </p>
        </div>
      ) : (
        <div
          ref={menuContainerRef}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
        >
          {documents.map((doc) => {
            const isDownloading = downloadingId === doc.id;
            const isDeleting = deletingId === doc.id;
            const menuOpen = openMenuId === doc.id;
            const shortDate = doc.createdAt
              ? new Date(doc.createdAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : '';

            return (
              <article
                key={doc.id}
                className="tv-card-hover relative bg-white/72 backdrop-blur-sm rounded-2xl border border-[#D5E2EF] p-6 shadow-[0_8px_26px_rgba(7,31,59,0.06)] flex flex-col justify-between gap-4"
              >
                {/* Top-right 3-dot Menu */}
                <div className="absolute top-3.5 right-3.5">
                  <button
                    type="button"
                    aria-label={`More actions for ${doc.originalName}`}
                    onClick={() => setOpenMenuId(menuOpen ? null : doc.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B2240] hover:bg-slate-100 cursor-pointer"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 mt-1 w-44 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-20">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onShare?.(doc);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#0B2240] hover:bg-[#EFF9F8] hover:text-[#149184] flex items-center gap-2 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share Document</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onPreview(doc);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onDownload(doc);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onRequestDelete(doc);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* File Icon & Badge */}
                <div className="pt-2">
                  <DocumentTypeBadgeArt
                    mimeType={doc.mimeType}
                    originalName={doc.originalName}
                  />
                </div>

                {/* Filename + Meta */}
                <div className="flex flex-col gap-1.5 min-w-0">
                  <h3
                    title={doc.originalName}
                    className="text-[16px] font-bold text-[#102A43] truncate"
                  >
                    {doc.originalName}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#52677D]">
                    <span className="inline-flex items-center gap-1">
                      <Database className="w-3.5 h-3.5 text-[#52677D] shrink-0" />
                      <span>{formatFileSize(doc.fileSize)}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#52677D] shrink-0" />
                      <span>{shortDate}</span>
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onPreview(doc)}
                    disabled={isDeleting}
                    className="tv-btn-hover flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#00B8AD]/60 bg-white text-[#008C83] hover:bg-[#E6FAF8] text-[13.5px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Eye className="w-4 h-4 shrink-0" />
                    <span className="truncate">Preview</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDownload(doc)}
                    disabled={isDownloading || isDeleting}
                    className="tv-btn-hover flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#00B8AD] hover:bg-[#009E95] text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isDownloading ? (
                      <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {isDownloading ? 'Saving' : 'Download'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRequestDelete(doc)}
                    disabled={isDeleting}
                    aria-label={`Delete ${doc.originalName}`}
                    className="tv-btn-hover p-2.5 rounded-xl border border-red-200 bg-white text-red-600 hover:bg-red-600 hover:text-white hover:border-red-600 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {isDeleting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Numbered Pagination matching reference */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-2 pt-2">
          {pageNumbers.map((num) => {
            const active = num === currentPage;
            return (
              <button
                key={num}
                type="button"
                disabled={isLoading}
                onClick={() => onPageChange(num)}
                className={`w-9 h-9 rounded-lg text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#17968B] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-[#0B2240] hover:bg-slate-50'
                }`}
              >
                {num}
              </button>
            );
          })}

          <button
            type="button"
            disabled={currentPage >= totalPages || isLoading}
            onClick={() => onPageChange(currentPage + 1)}
            aria-label="Next page"
            className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#0B2240] hover:bg-slate-50 flex items-center justify-center disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
}
