import React from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';

export default function DeleteConfirmModal({
  documentItem,
  isDeleting,
  onCancel,
  onConfirm,
}) {
  if (!documentItem) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirm document deletion"
      onClick={() => !isDeleting && onCancel()}
      className="fixed inset-0 z-50 bg-[#0B2240]/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0B2240]">Delete Document</h3>
              <p className="text-xs text-slate-500">This action cannot be undone</p>
            </div>
          </div>
          {!isDeleting && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close confirmation dialog"
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B2240] hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Are you sure you want to permanently delete{' '}
          <span className="font-semibold text-[#0B2240] break-all">
            {documentItem.originalName}
          </span>
          ? The file will be removed from private storage and the deletion will be recorded in the audit log.
        </p>

        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-65"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Delete Permanently</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
