import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
} from 'lucide-react';
import {
  fetchMyAuditActivity,
  verifyAuditChainAdmin,
  extractSyncErrorMessage,
} from '../services/api';

function formatActionLabel(action = '') {
  return action.replace(/_/g, ' ');
}

function getActionBadgeStyle(action = '') {
  if (action.includes('FAILURE') || action.includes('REVOKED') || action.includes('DELETE')) {
    return 'bg-red-50 text-red-700 border-red-200';
  }
  if (action.includes('SHARE') || action.includes('PERMISSION')) {
    return 'bg-[#0D2545]/8 text-[#0B2240] border-[#0D2545]/20';
  }
  return 'bg-[#EFF9F8] text-[#149184] border-[#8ACBC5]/70';
}

export default function AuditLogCard({ user }) {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);

  const loadLogs = useCallback(async (page = 1) => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchMyAuditActivity({ page, limit: 15 });
      setLogs(data.logs || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(extractSyncErrorMessage(err, 'Unable to load audit activity.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs(1);
  }, [loadLogs]);

  const handleVerifyChain = async () => {
    if (isVerifying) return;
    setIsVerifying(true);
    setError('');
    try {
      const result = await verifyAuditChainAdmin();
      setVerifyResult(result);
    } catch (err) {
      setError(extractSyncErrorMessage(err, 'Unable to verify audit chain.'));
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <section
      aria-label="Audit Log"
      className="w-full flex flex-col bg-white rounded-2xl p-6 sm:p-8 border border-[#D5E2EF] shadow-[0_10px_28px_rgba(7,31,59,0.06)] gap-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-[#D5E2EF]">
        <div className="flex flex-col gap-1">
          <h2 className="text-[21px] sm:text-[23px] font-bold text-[#071F3B]">
            Tamper-Evident Audit Log ({pagination.total})
          </h2>
          <p className="text-[14.5px] sm:text-[15px] text-[#52677D]">
            Read-only record of authentication, document, and sharing activity linked via HMAC-SHA256 hash chain.
          </p>
        </div>

        {user?.role === 'admin' && (
          <button
            type="button"
            disabled={isVerifying}
            onClick={handleVerifyChain}
            className="tv-btn-hover inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#071F3B] hover:bg-[#10365B] text-white text-[14.5px] font-semibold cursor-pointer disabled:opacity-60 self-start sm:self-auto"
          >
            {isVerifying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#00D4C7]" />
            )}
            <span>{isVerifying ? 'Verifying...' : 'Verify Integrity Chain'}</span>
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {verifyResult && (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            verifyResult.valid
              ? 'border-[#8ACBC5] bg-[#EFF9F8] text-[#0B2240]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {verifyResult.valid
              ? `Integrity check passed: ${verifyResult.verifiedCount} chained records verified (${verifyResult.legacyUnchainedRecords} legacy pre-chain records).`
              : `Integrity failure detected across ${verifyResult.failures?.length || 0} audit record(s)!`}
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-[#17968B]" />
          <span className="text-sm font-medium">Loading audit records...</span>
        </div>
      ) : logs.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">
          No audit activity recorded for your account yet.
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-slate-100">
          {logs.map((entry) => {
            const ts = entry.timestamp
              ? new Date(entry.timestamp).toLocaleString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '';

            return (
              <div
                key={entry.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${getActionBadgeStyle(
                        entry.action
                      )}`}
                    >
                      {formatActionLabel(entry.action)}
                    </span>
                    {entry.documentName && (
                      <span className="text-[15.5px] font-bold text-[#102A43] truncate">
                        {entry.documentName}
                      </span>
                    )}
                    {entry.recipientEmail && (
                      <span className="text-[13.5px] text-[#52677D]">
                        → {entry.recipientEmail}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-[#52677D]">
                    <span>Actor: {entry.actorEmail || 'system'}</span>
                    {entry.permission && (
                      <>
                        <span>·</span>
                        <span>Permission: {entry.permission}</span>
                      </>
                    )}
                    {entry.hasIntegrityHash && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-[#008C83] font-semibold">
                          <Lock className="w-3.5 h-3.5" />
                          <span>HMAC Chained #{entry.sequence}</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <span className="text-[13px] text-[#52677D] font-medium shrink-0">
                  {ts}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={pagination.page <= 1 || isLoading}
            onClick={() => loadLogs(pagination.page - 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0B2240] hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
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
            onClick={() => loadLogs(pagination.page + 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0B2240] hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
}
