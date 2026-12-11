import React, { useEffect, useState } from 'react';
import { X, Download, Loader2, AlertCircle, FileText, Image as ImageIcon } from 'lucide-react';
import { fetchDocumentPreviewBlob, extractErrorMessage } from '../services/api';
import { formatFileSize } from './DocumentUploadCard';

export default function DocumentPreviewModal({
  documentItem,
  canDownload = true,
  onClose,
  onDownload,
}) {
  const [objectUrl, setObjectUrl] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!documentItem) return undefined;

    let isActive = true;
    let createdUrl = '';

    async function loadPreview() {
      setIsLoading(true);
      setError('');
      try {
        const blob = await fetchDocumentPreviewBlob(documentItem.id);
        if (!isActive) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      } catch (err) {
        if (!isActive) return;
        const message = await extractErrorMessage(
          err,
          'Unable to load document preview.'
        );
        setError(message);
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadPreview();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      isActive = false;
      window.removeEventListener('keydown', handleKeyDown);
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [documentItem, onClose]);

  if (!documentItem) return null;

  const isPdf = documentItem.mimeType === 'application/pdf';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${documentItem.originalName}`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0B2240]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[960px] h-[90dvh] sm:h-[85dvh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-[#F8FBFE]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#0D2545] text-[#2DD4BF] flex items-center justify-center shrink-0">
              {isPdf ? (
                <FileText className="w-4 h-4" />
              ) : (
                <ImageIcon className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 flex flex-col">
              <h3 className="text-sm sm:text-base font-bold text-[#0B2240] truncate">
                {documentItem.originalName}
              </h3>
              <span className="text-xs text-slate-500">
                {documentItem.mimeType} · {formatFileSize(documentItem.fileSize)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canDownload && (
              <button
                type="button"
                onClick={() => onDownload(documentItem)}
                className="tv-btn-hover inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#17968B] hover:bg-[#127D73] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Download</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-2 rounded-lg text-slate-500 hover:text-[#0B2240] hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Preview Content */}
        <div className="flex-1 min-h-0 bg-slate-100 flex items-center justify-center p-3 sm:p-4 overflow-auto">
          {isLoading ? (
            <div className="flex flex-col items-center gap-3 text-slate-600">
              <Loader2 className="w-7 h-7 animate-spin text-[#17968B]" />
              <span className="text-sm font-medium">Streaming secure preview...</span>
            </div>
          ) : error ? (
            <div className="max-w-md rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-2.5 text-sm text-red-700">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          ) : isPdf ? (
            <iframe
              src={objectUrl}
              title={`Preview of ${documentItem.originalName}`}
              className="w-full h-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <img
              src={objectUrl}
              alt={documentItem.originalName}
              className="max-w-full max-h-full object-contain rounded-lg shadow-md bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}
