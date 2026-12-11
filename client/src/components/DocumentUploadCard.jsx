import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  FolderOpen,
  FileText,
  Image as ImageIcon,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { uploadDocument, extractSyncErrorMessage } from '../services/api';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg'];

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function DocumentUploadCard({ onUploadSuccess }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [description, setDescription] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const fileInputRef = useRef(null);

  const validateClientFile = (file) => {
    if (!file) return 'Please select a file to upload.';
    if (file.size === 0) return 'Empty files cannot be uploaded.';
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return 'File size exceeds the 10 MB maximum limit.';
    }

    const lowerName = (file.name || '').toLowerCase();
    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasAllowedExt) {
      return 'Unsupported file format. Only PDF, PNG, JPG, and JPEG files are allowed.';
    }
    return '';
  };

  const handleFileChosen = (file) => {
    setSuccessMessage('');
    const validationError = validateClientFile(file);
    if (validationError) {
      setSelectedFile(null);
      setError(validationError);
      return;
    }
    setError('');
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isUploading) return;

    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      handleFileChosen(droppedFile);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (isUploading) return;

    const validationError = validateClientFile(selectedFile);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setSuccessMessage('');
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const uploadedDoc = await uploadDocument({
        file: selectedFile,
        description,
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.min(
              100,
              Math.round((progressEvent.loaded * 100) / progressEvent.total)
            );
            setUploadProgress(pct);
          }
        },
      });

      setSelectedFile(null);
      setDescription('');
      setUploadProgress(100);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setSuccessMessage(`"${uploadedDoc.originalName}" uploaded and verified.`);
      onUploadSuccess?.(uploadedDoc);
    } catch (err) {
      setError(
        extractSyncErrorMessage(err, 'Failed to upload document. Please try again.')
      );
      setUploadProgress(0);
    } finally {
      setIsUploading(false);
    }
  };

  const isPdf =
    selectedFile?.type === 'application/pdf' ||
    selectedFile?.name?.toLowerCase().endsWith('.pdf');

  return (
    <section
      aria-label="Upload Document"
      className="flex-1 min-w-0 flex flex-col gap-3"
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isUploading) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragging(false);
        }}
        onDrop={handleDrop}
        className={`w-full rounded-2xl border-2 border-dashed px-6 py-7 sm:px-9 transition-colors flex flex-col justify-center gap-4 ${
          isDragging
            ? 'border-[#00B8AD] bg-[#D9F6F4]/85 backdrop-blur-sm'
            : 'border-[#00B8AD]/70 bg-white/72 backdrop-blur-sm hover:border-[#00B8AD] hover:bg-[#F2FCFB]/80'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          disabled={isUploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileChosen(file);
          }}
          className="hidden"
        />

        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-8 text-center sm:text-left">
          <div
            onClick={() => !isUploading && fileInputRef.current?.click()}
            className="shrink-0 w-16 h-16 rounded-2xl bg-[#EAF2FA] border border-[#D5E2EF] flex items-center justify-center cursor-pointer"
          >
            <UploadCloud
              className="w-9 h-9 text-[#071F3B]"
              strokeWidth={1.8}
            />
          </div>

          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-col items-center text-center gap-1">
              <p className="text-[17px] sm:text-[18px] font-bold text-[#071F3B]">
                Drag &amp; drop your files here, or click to browse
              </p>
              <p className="text-[14px] text-[#52677D]">
                Supports: PDF, PNG, JPG, JPEG (Max size: 10MB)
              </p>
            </div>

            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="tv-btn-hover inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-xl bg-[#00B8AD] hover:bg-[#009E95] text-white text-[15.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-60"
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span>Choose Files</span>
            </button>
          </div>
        </div>

        {/* Selected File + Upload Form */}
        {selectedFile && (
          <form
            onSubmit={handleUpload}
            className="mt-1 pt-4 border-t border-[#6EC9C3]/40 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#8ACBC5] bg-white px-4 py-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#17968B]/12 text-[#149184] flex items-center justify-center shrink-0">
                  {isPdf ? (
                    <FileText className="w-4 h-4" />
                  ) : (
                    <ImageIcon className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0 flex flex-col">
                  <span className="text-sm font-semibold text-[#0B2240] truncate">
                    {selectedFile.name}
                  </span>
                  <span className="text-xs text-slate-500">
                    {formatFileSize(selectedFile.size)}
                  </span>
                </div>
              </div>
              {!isUploading && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  aria-label="Remove selected file"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <input
                type="text"
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isUploading}
                placeholder="Optional description (e.g. Q4 financial report)"
                className="flex-1 min-w-0 px-3.5 py-2 text-sm text-[#0B2240] placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#17968B] focus:ring-2 focus:ring-[#17968B]/20"
              />
              <button
                type="submit"
                disabled={isUploading}
                className="tv-btn-hover inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#0D2545] hover:bg-[#163968] text-white text-sm font-semibold shrink-0 cursor-pointer disabled:opacity-60"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                    <span>Uploading {uploadProgress}%</span>
                  </>
                ) : (
                  <span>Upload Document</span>
                )}
              </button>
            </div>

            {isUploading && (
              <div className="w-full h-1.5 rounded-full bg-white overflow-hidden">
                <div
                  className="h-full bg-[#17968B] transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
          </form>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span className="min-w-0 flex-1">{error}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#8ACBC5] bg-[#EFF9F8] px-3.5 py-2.5 text-[13px] text-[#0B2240]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#149184]" />
          <span className="min-w-0 flex-1">{successMessage}</span>
        </div>
      )}
    </section>
  );
}
