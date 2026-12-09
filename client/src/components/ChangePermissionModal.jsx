import React, { useEffect, useState } from 'react';
import { SlidersHorizontal, Loader2, X, Eye, Download } from 'lucide-react';

export default function ChangePermissionModal({
  shareItem,
  isUpdating,
  onCancel,
  onConfirm,
}) {
  const [selectedPermission, setSelectedPermission] = useState('VIEW_ONLY');

  useEffect(() => {
    if (shareItem) {
      setSelectedPermission(
        shareItem.permission === 'VIEW_ONLY' ? 'VIEW_AND_DOWNLOAD' : 'VIEW_ONLY'
      );
    }
  }, [shareItem]);

  if (!shareItem) return null;

  const isSame = selectedPermission === shareItem.permission;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Change Sharing Permission"
      onClick={() => !isUpdating && onCancel()}
      className="fixed inset-0 z-50 bg-[#0B2240]/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0D2545] text-[#2DD4BF] flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0B2240]">
                Change Permission
              </h3>
              <p className="text-xs text-slate-500">
                Update access level for {shareItem.sharedWith?.email}
              </p>
            </div>
          </div>

          {!isUpdating && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close permission dialog"
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B2240] hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Choose the updated permission for{' '}
          <span className="font-semibold text-[#0B2240]">
            {shareItem.document?.originalName}
          </span>
          :
        </p>

        <div className="flex flex-col gap-2">
          <label
            className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${
              selectedPermission === 'VIEW_ONLY'
                ? 'border-[#17968B] bg-[#EFF9F8]'
                : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="update-permission"
              value="VIEW_ONLY"
              checked={selectedPermission === 'VIEW_ONLY'}
              onChange={() => setSelectedPermission('VIEW_ONLY')}
              disabled={isUpdating}
              className="accent-[#17968B]"
            />
            <Eye className="w-4 h-4 text-[#17968B] shrink-0" />
            <span className="text-sm font-semibold text-[#0B2240]">View Only</span>
          </label>

          <label
            className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${
              selectedPermission === 'VIEW_AND_DOWNLOAD'
                ? 'border-[#17968B] bg-[#EFF9F8]'
                : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="update-permission"
              value="VIEW_AND_DOWNLOAD"
              checked={selectedPermission === 'VIEW_AND_DOWNLOAD'}
              onChange={() => setSelectedPermission('VIEW_AND_DOWNLOAD')}
              disabled={isUpdating}
              className="accent-[#17968B]"
            />
            <Download className="w-4 h-4 text-[#17968B] shrink-0" />
            <span className="text-sm font-semibold text-[#0B2240]">
              View and Download
            </span>
          </label>
        </div>

        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            disabled={isUpdating}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isUpdating || isSame}
            onClick={() => onConfirm(selectedPermission)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#17968B] hover:bg-[#127D73] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {isUpdating ? (
              <>
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                <span>Updating...</span>
              </>
            ) : (
              <span>Confirm Change</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
