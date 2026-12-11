import React, { useEffect, useRef, useState } from 'react';
import {
  Users,
  Check,
  History,
  Pencil,
  Trash2,
  MoreVertical,
  Calendar,
  Eye,
  Download,
  Share2,
  ShieldCheck,
  ArrowRight,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { shareDocument, extractSyncErrorMessage } from '../services/api';

function ShareDocThumb({ mimeType }) {
  const isPdf = mimeType === 'application/pdf';

  if (isPdf) {
    return (
      <div className="w-14 h-12 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 36 42" className="w-8 h-9" aria-hidden="true">
          <path
            d="M4 3C4 1.34 5.34 0 7 0H23L33 10V39C33 40.66 31.66 42 30 42H7C5.34 42 4 40.66 4 39V3Z"
            fill="#E02D3A"
          />
          <path d="M23 0L33 10H26C24.34 10 23 8.66 23 7V0Z" fill="#F27982" />
          <text
            x="18.5"
            y="29"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.5"
            fontWeight="800"
            fontFamily="Inter, sans-serif"
          >
            PDF
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div className="w-14 h-12 rounded-xl bg-[#DCEFF9] border border-[#B3D9EE] flex items-end justify-center overflow-hidden relative shrink-0">
      <span className="absolute top-2 left-2.5 w-2.5 h-2.5 rounded-full bg-[#F5B935]" />
      <svg viewBox="0 0 56 28" className="w-full h-7" aria-hidden="true">
        <path d="M0 28L16 11L29 22L40 12L56 28H0Z" fill="#1B9AAA" />
        <path d="M20 28L38 9L56 28H20Z" fill="#127D8C" />
      </svg>
    </div>
  );
}

export function SharePermissionPill({ permission, variant = 'owner' }) {
  const canDownload = permission === 'VIEW_AND_DOWNLOAD';

  if (variant === 'recipient' && canDownload) {
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#DCFCE7] text-[#15803D] whitespace-nowrap">
        View &amp; Download
      </span>
    );
  }

  if (canDownload) {
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#EDE9FE] text-[#6D28D9] whitespace-nowrap">
        View &amp; Download
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#E0F2FE] text-[#0369A1] whitespace-nowrap">
      View Only
    </span>
  );
}

export default function MySharesCard({
  shares,
  summary = { total: 0, active: 0, revoked: 0 },
  sharedWithMePreview = [],
  ownedDocuments = [],
  statusFilter,
  isLoading,
  downloadingId,
  onStatusFilterChange,
  onChangePermission,
  onRevokeAccess,
  onPreviewDocument,
  onDownloadDocument,
  onViewAllSharedWithMe,
  onQuickShareSuccess,
}) {
  const [selectedDocId, setSelectedDocId] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [permissionLevel, setPermissionLevel] = useState('VIEW_ONLY');
  const [isSharing, setIsSharing] = useState(false);
  const [shareError, setShareError] = useState('');

  const [openMenuId, setOpenMenuId] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!selectedDocId && ownedDocuments.length > 0) {
      setSelectedDocId(ownedDocuments[0].id);
    } else if (
      selectedDocId &&
      ownedDocuments.length > 0 &&
      !ownedDocuments.some((d) => d.id === selectedDocId)
    ) {
      setSelectedDocId(ownedDocuments[0].id);
    }
  }, [ownedDocuments, selectedDocId]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleQuickShare = async (e) => {
    e.preventDefault();
    if (isSharing) return;

    if (!selectedDocId) {
      setShareError('Please select a document from My Documents first.');
      return;
    }

    const trimmedEmail = recipientEmail.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setShareError('Please enter a valid registered user email address.');
      return;
    }

    setShareError('');
    setIsSharing(true);

    try {
      const share = await shareDocument({
        documentId: selectedDocId,
        email: trimmedEmail,
        permission: permissionLevel,
      });
      setRecipientEmail('');
      setPermissionLevel('VIEW_ONLY');
      onQuickShareSuccess?.(share);
    } catch (err) {
      setShareError(
        extractSyncErrorMessage(err, 'Unable to share document. Please try again.')
      );
    } finally {
      setIsSharing(false);
    }
  };

  const statCards = [
    {
      label: 'Total Shares',
      count: summary.total ?? shares.length,
      filterValue: 'ALL',
      icon: Users,
      iconBg: 'bg-[#E1EFFD] text-[#1D70D6]',
    },
    {
      label: 'Active Shares',
      count: summary.active ?? shares.filter((s) => s.status === 'ACTIVE').length,
      filterValue: 'ACTIVE',
      icon: Check,
      iconBg: 'bg-[#17968B] text-white',
    },
    {
      label: 'Revoked Shares',
      count: summary.revoked ?? shares.filter((s) => s.status === 'REVOKED').length,
      filterValue: 'REVOKED',
      icon: History,
      iconBg: 'bg-[#E6EFF8] text-[#0B2240]',
    },
  ];

  const previewList = sharedWithMePreview.slice(0, 3);

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Top 3 Stat Cards matching Phase 3 reference */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          const isSelected = statusFilter === stat.filterValue;
          return (
            <button
              key={stat.label}
              type="button"
              onClick={() => onStatusFilterChange(stat.filterValue)}
              className={`group tv-card-hover relative overflow-hidden text-left rounded-2xl bg-gradient-to-r from-white via-white to-[#E6FAF8] p-6 sm:p-7 border shadow-[0_8px_24px_rgba(7,31,59,0.06)] flex items-center gap-5 cursor-pointer ${
                isSelected ? 'border-[#00B8AD] ring-2 ring-[#00B8AD]/20' : 'border-[#D5E2EF]'
              }`}
            >
              <div
                className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 shadow-xs ${stat.iconBg}`}
              >
                <Icon className="w-6 h-6 tv-icon-hover" />
              </div>
              <div className="flex flex-col">
                <span className="text-[32px] sm:text-[36px] font-extrabold text-[#071F3B] leading-none">
                  {stat.count}
                </span>
                <span className="mt-1.5 text-[15px] font-semibold text-[#52677D]">
                  {stat.label}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Shared Documents List Card */}
      <section
        aria-label="Shared Documents"
        className="w-full bg-white/72 backdrop-blur-sm rounded-2xl p-6 sm:p-8 border border-[#D5E2EF] shadow-[0_10px_30px_rgba(7,31,59,0.06)] flex flex-col gap-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#D5E2EF]">
          <h2 className="text-[21px] sm:text-[23px] font-bold text-[#071F3B]">
            Shared Documents
          </h2>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start sm:self-auto">
            {['ALL', 'ACTIVE', 'REVOKED'].map((filterVal) => {
              const active = statusFilter === filterVal;
              return (
                <button
                  key={filterVal}
                  type="button"
                  onClick={() => onStatusFilterChange(filterVal)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#0B2240] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B2240]'
                  }`}
                >
                  {filterVal === 'ALL'
                    ? 'All'
                    : filterVal === 'ACTIVE'
                    ? 'Active'
                    : 'Revoked'}
                </button>
              );
            })}
          </div>
        </div>

        {isLoading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#17968B]" />
            <span className="text-sm font-medium">Loading shared documents...</span>
          </div>
        ) : shares.length === 0 ? (
          <div className="py-12 px-4 flex flex-col items-center justify-center text-center gap-2.5">
            <div className="w-12 h-12 rounded-2xl bg-[#0D2545]/6 text-[#0D2545] flex items-center justify-center">
              <Share2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#0B2240]">
              No sharing records found
            </h3>
            <p className="text-sm text-slate-500 max-w-[420px]">
              {statusFilter === 'ALL'
                ? 'Use the "Share a Document" panel below or the Share button in My Documents to grant access.'
                : `No ${statusFilter.toLowerCase()} share records right now.`}
            </p>
          </div>
        ) : (
          <div ref={menuRef} className="flex flex-col divide-y divide-slate-100">
            {shares.map((share) => {
              const docName = share.document?.originalName || 'Deleted Document';
              const isActive = share.status === 'ACTIVE';
              const menuOpen = openMenuId === share.id;

              const sharedDate = share.createdAt
                ? new Date(share.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : '';

              return (
                <div
                  key={share.id}
                  className="py-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 hover:bg-[#F8FBFE] rounded-xl px-2 sm:px-3 transition-colors"
                >
                  {/* Thumbnail + Name + Recipient */}
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <ShareDocThumb mimeType={share.document?.mimeType} />
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <span className="text-[16.5px] font-bold text-[#102A43] truncate">
                        {docName}
                      </span>
                      <span className="text-[14px] text-[#52677D] truncate">
                        Shared with: {share.sharedWith?.email || 'Unknown'}
                      </span>
                    </div>
                  </div>

                  {/* Permission + Date + Status */}
                  <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                    <SharePermissionPill permission={share.permission} />

                    <span className="inline-flex items-center gap-1.5 text-[14px] text-[#52677D] whitespace-nowrap">
                      <Calendar className="w-4 h-4 text-[#52677D] shrink-0" />
                      <span>Shared: {sharedDate}</span>
                    </span>

                    <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          isActive ? 'bg-[#00B8AD]' : 'bg-red-500'
                        }`}
                      />
                      <span className={isActive ? 'text-[#008C83]' : 'text-red-600'}>
                        {isActive ? 'Active' : 'Revoked'}
                      </span>
                    </span>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {isActive ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onChangePermission(share)}
                          className="tv-btn-hover inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D5E2EF] bg-white text-[#102A43] hover:border-[#00B8AD] hover:text-[#008C83] text-[14px] font-semibold cursor-pointer"
                        >
                          <Pencil className="w-4 h-4 shrink-0" />
                          <span>Change Permission</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onRevokeAccess(share)}
                          className="tv-btn-hover inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-200 bg-red-50/70 text-red-600 hover:bg-red-600 hover:text-white hover:border-red-600 text-[14px] font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 shrink-0" />
                          <span>Revoke Access</span>
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400 italic px-2">
                        Access revoked
                      </span>
                    )}

                    {share.document && (
                      <div className="relative">
                        <button
                          type="button"
                          aria-label={`More options for ${docName}`}
                          onClick={() => setOpenMenuId(menuOpen ? null : share.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-[#0B2240] hover:bg-slate-100 cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {menuOpen && (
                          <div className="absolute right-0 mt-1 w-44 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-20">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onPreviewDocument?.(share.document, true);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#0B2240] hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Preview Document</span>
                            </button>
                            {isActive && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onChangePermission(share);
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#0B2240] hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Change Permission</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onRevokeAccess(share);
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Revoke Access</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom 2-Column Split: Shared With Me Preview (Left) + Share a Document Form (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Bottom Left: Shared With Me Quick List */}
        <section
          aria-label="Shared With Me Summary"
          className="tv-card-hover bg-white/72 backdrop-blur-sm rounded-2xl p-6 sm:p-7 border border-[#D5E2EF] shadow-[0_10px_28px_rgba(7,31,59,0.06)] flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#D5E2EF]">
            <div className="flex items-center gap-2.5">
              <Users className="w-5 h-5 text-[#071F3B]" />
              <h3 className="text-[20px] font-bold text-[#071F3B]">
                Shared With Me
              </h3>
            </div>

            <button
              type="button"
              onClick={onViewAllSharedWithMe}
              className="inline-flex items-center gap-1 text-[14.5px] font-semibold text-[#008C83] hover:text-[#00B8AD] cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {previewList.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No documents have been shared with you yet.
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-slate-100">
              {previewList.map((item) => {
                const doc = item.document;
                if (!doc) return null;
                const canDownload = item.permission === 'VIEW_AND_DOWNLOAD';
                const isDownloading = downloadingId === doc.id;
                const sharedDate = item.createdAt
                  ? new Date(item.createdAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : '';

                return (
                  <div
                    key={item.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <ShareDocThumb mimeType={doc.mimeType} />
                      <div className="min-w-0 flex flex-col">
                        <span className="text-[15px] font-bold text-[#0B2240] truncate">
                          {doc.originalName}
                        </span>
                        <span className="text-xs text-slate-500 truncate">
                          From: {item.owner?.fullName || item.owner?.email}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <SharePermissionPill
                        permission={item.permission}
                        variant="recipient"
                      />
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{sharedDate}</span>
                      </span>

                      {canDownload ? (
                        <button
                          type="button"
                          disabled={isDownloading}
                          onClick={() => onDownloadDocument?.(doc)}
                          className="tv-btn-hover inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[#0B2240] hover:border-[#17968B] hover:text-[#149184] text-xs font-semibold cursor-pointer"
                        >
                          {isDownloading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span>Download</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPreviewDocument?.(doc, false)}
                          className="tv-btn-hover inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#8ACBC5] bg-[#EFF9F8] text-[#149184] hover:bg-[#17968B] hover:text-white text-xs font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Bottom Right: Inline Share a Document Form */}
        <section
          id="inline-share-panel"
          aria-label="Share a Document"
          className="tv-card-hover bg-white/72 backdrop-blur-sm rounded-2xl p-6 sm:p-7 border border-[#D5E2EF] shadow-[0_10px_28px_rgba(7,31,59,0.06)] flex flex-col gap-4"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-[#D5E2EF]">
            <div className="w-9 h-9 rounded-xl bg-[#00B8AD] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-[20px] font-bold text-[#071F3B]">
              Share a Document
            </h3>
          </div>

          {shareError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{shareError}</span>
            </div>
          )}

          <form onSubmit={handleQuickShare} noValidate className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-3">
              <label
                htmlFor="inline-share-doc"
                className="text-[14.5px] font-semibold text-[#102A43]"
              >
                Select Document
              </label>
              <select
                id="inline-share-doc"
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
                disabled={isSharing || ownedDocuments.length === 0}
                className="w-full px-3.5 py-2.5 text-[15px] text-[#102A43] bg-white border border-[#D5E2EF] rounded-xl focus:outline-none focus:border-[#00B8AD] focus:ring-2 focus:ring-[#00B8AD]/20"
              >
                {ownedDocuments.length === 0 ? (
                  <option value="">Upload a document in My Documents first</option>
                ) : (
                  ownedDocuments.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.originalName}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-3">
              <label
                htmlFor="inline-share-email"
                className="text-[14.5px] font-semibold text-[#102A43]"
              >
                Recipient Email
              </label>
              <input
                id="inline-share-email"
                type="email"
                value={recipientEmail}
                onChange={(e) => {
                  setRecipientEmail(e.target.value);
                  if (shareError) setShareError('');
                }}
                disabled={isSharing}
                placeholder="Enter recipient's email address"
                className="w-full px-3.5 py-2.5 text-[15px] text-[#102A43] placeholder:text-slate-400 bg-white border border-[#D5E2EF] rounded-xl focus:outline-none focus:border-[#00B8AD] focus:ring-2 focus:ring-[#00B8AD]/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-3">
              <label
                htmlFor="inline-share-permission"
                className="text-[14.5px] font-semibold text-[#102A43]"
              >
                Permission Level
              </label>
              <select
                id="inline-share-permission"
                value={permissionLevel}
                onChange={(e) => setPermissionLevel(e.target.value)}
                disabled={isSharing}
                className="w-full px-3.5 py-2.5 text-[15px] text-[#102A43] bg-white border border-[#D5E2EF] rounded-xl focus:outline-none focus:border-[#00B8AD] focus:ring-2 focus:ring-[#00B8AD]/20"
              >
                <option value="VIEW_ONLY">View Only</option>
                <option value="VIEW_AND_DOWNLOAD">View and Download</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={isSharing || ownedDocuments.length === 0}
              className="tv-btn-hover mt-1 w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#00B8AD] hover:bg-[#009E95] text-white text-[15.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-60"
            >
              {isSharing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sharing Document...</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  <span>Share Document</span>
                </>
              )}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
