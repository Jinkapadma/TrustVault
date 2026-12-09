import React, { useEffect, useState } from 'react';
import {
  Share2,
  Mail,
  ShieldCheck,
  Eye,
  Download,
  X,
  Loader2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { shareDocument, extractSyncErrorMessage } from '../services/api';

export default function ShareDocumentModal({
  isOpen,
  initialDocument = null,
  ownedDocuments = [],
  onClose,
  onShared,
}) {
  const [selectedDocId, setSelectedDocId] = useState('');
  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState('VIEW_ONLY');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setEmail('');
    setPermission('VIEW_ONLY');
    if (initialDocument?.id) {
      setSelectedDocId(initialDocument.id);
    } else if (ownedDocuments.length > 0) {
      setSelectedDocId(ownedDocuments[0].id);
    } else {
      setSelectedDocId('');
    }
  }, [isOpen, initialDocument, ownedDocuments]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!selectedDocId) {
      setError('Please select a document to share.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('Please enter a valid registered user email address.');
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const share = await shareDocument({
        documentId: selectedDocId,
        email: trimmedEmail,
        permission,
      });
      onShared?.(share);
      onClose();
    } catch (err) {
      setError(
        extractSyncErrorMessage(err, 'Unable to share document. Please try again.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share Document"
      onClick={() => !isSubmitting && onClose()}
      className="fixed inset-0 z-50 bg-[#0B2240]/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 flex flex-col gap-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0D2545] text-[#2DD4BF] flex items-center justify-center shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0B2240]">Share Document</h3>
              <p className="text-xs text-slate-500">
                Grant controlled access to a registered TrustVault user
              </p>
            </div>
          </div>

          {!isSubmitting && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close share dialog"
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B2240] hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span className="min-w-0 flex-1">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {initialDocument ? (
            <div className="rounded-xl bg-[#F8FBFE] border border-slate-200/80 px-3.5 py-2.5 flex items-center gap-2.5">
              <FileText className="w-4 h-4 shrink-0 text-[#17968B]" />
              <span className="text-sm font-semibold text-[#0B2240] truncate">
                {initialDocument.originalName}
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="share-doc-select"
                className="text-[13px] font-semibold text-[#0B2240]"
              >
                Select Document
              </label>
              <select
                id="share-doc-select"
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
                disabled={isSubmitting || ownedDocuments.length === 0}
                className="w-full px-3.5 py-2.5 text-[14px] text-[#0B2240] bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#17968B] focus:ring-2 focus:ring-[#17968B]/20"
              >
                {ownedDocuments.length === 0 ? (
                  <option value="">No uploaded documents available</option>
                ) : (
                  ownedDocuments.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.originalName}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="share-recipient-email"
              className="text-[13px] font-semibold text-[#0B2240]"
            >
              Recipient Email Address
            </label>
            <div className="flex items-center w-full gap-2.5 px-3.5 bg-white border border-slate-200 rounded-lg focus-within:border-[#17968B] focus-within:ring-2 focus-within:ring-[#17968B]/20">
              <Mail className="w-4 h-4 shrink-0 text-slate-400 pointer-events-none" />
              <input
                id="share-recipient-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="colleague@company.com"
                disabled={isSubmitting}
                className="flex-1 min-w-0 py-2.5 text-[14px] text-[#0B2240] placeholder:text-slate-400 bg-transparent focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-[#0B2240]">
              Access Permission
            </span>
            <div className="flex flex-col gap-2.5">
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  permission === 'VIEW_ONLY'
                    ? 'border-[#17968B] bg-[#EFF9F8]'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="share-permission"
                  value="VIEW_ONLY"
                  checked={permission === 'VIEW_ONLY'}
                  onChange={() => setPermission('VIEW_ONLY')}
                  disabled={isSubmitting}
                  className="mt-1 accent-[#17968B]"
                />
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0B2240]">
                    <Eye className="w-4 h-4 text-[#17968B]" />
                    <span>View Only</span>
                  </div>
                  <span className="text-xs text-slate-500">
                    Recipient can preview the document inside TrustVault; downloads are blocked.
                  </span>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  permission === 'VIEW_AND_DOWNLOAD'
                    ? 'border-[#17968B] bg-[#EFF9F8]'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="share-permission"
                  value="VIEW_AND_DOWNLOAD"
                  checked={permission === 'VIEW_AND_DOWNLOAD'}
                  onChange={() => setPermission('VIEW_AND_DOWNLOAD')}
                  disabled={isSubmitting}
                  className="mt-1 accent-[#17968B]"
                />
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0B2240]">
                    <Download className="w-4 h-4 text-[#17968B]" />
                    <span>View and Download</span>
                  </div>
                  <span className="text-xs text-slate-500">
                    Recipient can both preview and download a copy of the document.
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedDocId}
              className="tv-btn-hover inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#17968B] hover:bg-[#127D73] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                  <span>Sharing...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Share Document</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
