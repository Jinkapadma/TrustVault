import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Ban,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Filter,
  Info,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  exportAuditLogsCsv,
  extractSyncErrorMessage,
  fetchAuditLogDetail,
  fetchAuditLogs,
  fetchAuditSummary,
  verifyAuditLogsChain,
  verifyScopedAuditLogsChain,
} from '../services/api';

function getActionPresentation(action = '') {
  switch (action) {
    case 'DOCUMENT_SHARE':
      return {
        Icon: Share2,
        circleClass: 'bg-blue-500 text-white shadow-blue-200',
      };
    case 'DOCUMENT_DOWNLOAD':
      return {
        Icon: Download,
        circleClass: 'bg-emerald-500 text-white shadow-emerald-200',
      };
    case 'DOCUMENT_PERMISSION_CHANGE':
      return {
        Icon: KeyRound,
        circleClass: 'bg-amber-500 text-white shadow-amber-200',
      };
    case 'DOCUMENT_VIEW':
      return {
        Icon: Eye,
        circleClass: 'bg-indigo-500 text-white shadow-indigo-200',
      };
    case 'DOCUMENT_UPLOAD':
      return {
        Icon: UploadCloud,
        circleClass: 'bg-[#00B8AD] text-white shadow-teal-200',
      };
    case 'DOCUMENT_DELETE':
      return {
        Icon: Trash2,
        circleClass: 'bg-orange-500 text-white shadow-orange-200',
      };
    case 'DOCUMENT_ACCESS_REVOKED':
    case 'DOCUMENT_REVOKE':
      return {
        Icon: Ban,
        circleClass: 'bg-rose-500 text-white shadow-rose-200',
      };
    case 'UNAUTHORIZED_ACCESS_ATTEMPT':
    case 'UNAUTHORIZED_DOWNLOAD_ATTEMPT':
    case 'PERMISSION_DENIED':
    case 'AUTH_LOGIN_FAILURE':
      return {
        Icon: ShieldAlert,
        circleClass: 'bg-red-600 text-white shadow-red-200',
      };
    case 'AUTH_LOGOUT':
      return {
        Icon: LogOut,
        circleClass: 'bg-slate-600 text-white shadow-slate-200',
      };
    case 'AUTH_REGISTER_SUCCESS':
      return {
        Icon: UserCheck,
        circleClass: 'bg-[#0D3C63] text-[#00D4C7] shadow-slate-200',
      };
    case 'AUDIT_EXPORT':
      return {
        Icon: FileText,
        circleClass: 'bg-cyan-600 text-white shadow-cyan-200',
      };
    case 'AUTH_LOGIN_SUCCESS':
    default:
      return {
        Icon: LogIn,
        circleClass: 'bg-[#0B2D54] text-[#00D4C7] shadow-slate-200',
      };
  }
}

function getSeverityBadge(severity = 'INFO') {
  switch (severity) {
    case 'CRITICAL':
      return {
        label: 'Critical',
        classes: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'WARNING':
      return {
        label: 'Warning',
        classes: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'INFO':
    default:
      return {
        label: 'Info',
        classes: 'bg-sky-50 text-sky-700 border-sky-200',
      };
  }
}

function formatDateTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatCard({ label, value, trend, Icon, iconBg, isLoading, hasError }) {
  const hasTrend = trend !== null && trend !== undefined && !Number.isNaN(trend);
  const isPositiveOrZero = trend >= 0;

  return (
    <div className="tv-card-hover bg-white/72 backdrop-blur-sm rounded-2xl p-5 border border-[#D5E2EF] shadow-[0_6px_20px_rgba(7,31,59,0.05)] flex items-center gap-4">
      <div
        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${iconBg}`}
      >
        <Icon className="w-6 h-6" />
      </div>
      <div className="flex flex-col min-w-0 flex-1">
        <span className="text-[13.5px] font-semibold text-[#52677D] truncate">{label}</span>
        <div className="flex items-baseline gap-2.5 mt-0.5">
          <span className="text-[26px] font-extrabold text-[#071F3B] leading-tight">
            {isLoading || hasError ? '—' : value.toLocaleString()}
          </span>
          {hasTrend && !isLoading && (
            <span
              className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${
                isPositiveOrZero
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
              title="Change vs previous equal period"
            >
              {isPositiveOrZero ? `↑ +${trend}%` : `↓ ${trend}%`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function EventDetailModal({ isOpen, isLoading, error, eventDetail, onClose }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const severityBadge = getSeverityBadge(eventDetail?.severity);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#071F3B]/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-detail-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white border border-[#D5E2EF] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-gradient-to-r from-[#071F3B] to-[#10365B] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#00D4C7] shrink-0" />
            <h3 id="audit-detail-modal-title" className="text-lg font-bold truncate">
              Audit Event Inspection
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit event details"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#52677D]">
              <Loader2 className="w-7 h-7 animate-spin text-[#00B8AD]" />
              <span className="text-sm font-medium">Loading cryptographic event record...</span>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : eventDetail ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D5E2EF]">
                <div>
                  <h4 className="text-xl font-bold text-[#071F3B]">
                    {eventDetail.displayLabel}
                  </h4>
                  <p className="text-sm text-[#52677D] mt-0.5">{eventDetail.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${severityBadge.classes}`}
                  >
                    {severityBadge.label}
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      eventDetail.result === 'FAILURE'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {eventDetail.result}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                <div className="rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] p-3.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#52677D]">
                    Actor
                  </span>
                  <p className="font-bold text-[#071F3B] mt-1 break-all">
                    {eventDetail.actor?.email || 'System'}
                  </p>
                  {eventDetail.actor?.role && (
                    <p className="text-xs text-[#52677D] mt-0.5">
                      Role: {eventDetail.actor.role}
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] p-3.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#52677D]">
                    Timestamp
                  </span>
                  <p className="font-bold text-[#071F3B] mt-1">
                    {formatDateTime(eventDetail.timestamp)}
                  </p>
                  <p className="text-xs text-[#52677D] mt-0.5">
                    Sequence #{eventDetail.sequence ?? 'Legacy'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] p-3.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#52677D]">
                    Document
                  </span>
                  <p className="font-bold text-[#071F3B] mt-1 break-words">
                    {eventDetail.documentName || 'None (Account / System Event)'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] p-3.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#52677D]">
                    Recipient
                  </span>
                  <p className="font-bold text-[#071F3B] mt-1 break-all">
                    {eventDetail.recipientEmail || 'N/A'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#071F3B]/[0.03] border border-[#D5E2EF] p-4 flex flex-col gap-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#071F3B] text-sm">
                  <Lock className="w-4 h-4 text-[#00B8AD]" />
                  <span>Hash Chain Verification Fields</span>
                </div>
                <div className="font-mono break-all text-[#334E68]">
                  <span className="font-semibold text-[#071F3B]">Event ID:</span>{' '}
                  {eventDetail.eventId || 'Legacy'}
                </div>
                <div className="font-mono break-all text-[#334E68]">
                  <span className="font-semibold text-[#071F3B]">Previous Hash:</span>{' '}
                  {eventDetail.previousHash || '—'}
                </div>
                <div className="font-mono break-all text-[#334E68]">
                  <span className="font-semibold text-[#071F3B]">Entry Hash:</span>{' '}
                  {eventDetail.entryHash || '—'}
                </div>
              </div>

              {eventDetail.metadata && Object.keys(eventDetail.metadata).length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#52677D]">
                    Safe Event Metadata
                  </span>
                  <pre className="rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] p-3.5 text-xs text-[#102A43] overflow-x-auto font-mono">
                    {JSON.stringify(eventDetail.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </>
          ) : null}
        </div>

        <div className="px-6 py-3.5 bg-[#F8FBFE] border-t border-[#D5E2EF] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#071F3B] hover:bg-[#10365B] text-white text-sm font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AuditLogCard({
  user,
  externalSearch = '',
  onClearExternalSearch,
  onOpenAuditDocs,
}) {
  const [range, setRange] = useState('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedUserId, setSelectedUserId] = useState('all');
  const [localSearch, setLocalSearch] = useState('');
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [summary, setSummary] = useState({
    stats: { totalEvents: 0, shareEvents: 0, downloadEvents: 0, securityEvents: 0 },
    trends: { totalEvents: null, shareEvents: null, downloadEvents: null, securityEvents: null },
    actors: [],
    lastVerification: null,
  });

  const [isLoadingLogs, setIsLoadingLogs] = useState(true);
  const [isLoadingSummary, setIsLoadingSummary] = useState(true);
  const [error, setError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyError, setVerifyError] = useState('');

  const [isExporting, setIsExporting] = useState(false);

  const [detailModal, setDetailModal] = useState({
    isOpen: false,
    isLoading: false,
    error: '',
    eventDetail: null,
  });

  const effectiveSearch = (localSearch || externalSearch || '').trim();

  const buildQueryParams = useCallback(
    (overridePage = page) => {
      const params = {
        page: overridePage,
        limit: 10,
        range,
        category,
      };
      if (range === 'custom' && startDate) {
        params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }
      if (selectedUserId && selectedUserId !== 'all') {
        params.userId = selectedUserId;
      }
      if (effectiveSearch) {
        params.search = effectiveSearch;
      }
      return params;
    },
    [page, range, startDate, endDate, category, selectedUserId, effectiveSearch]
  );

  const loadAuditData = useCallback(
    async (targetPage = page) => {
      if (range === 'custom' && !startDate) {
        return;
      }
      setIsLoadingLogs(true);
      setIsLoadingSummary(true);
      setError('');

      const queryParams = buildQueryParams(targetPage);
      const summaryParams = { range };
      if (range === 'custom' && startDate) {
        summaryParams.startDate = startDate;
        if (endDate) summaryParams.endDate = endDate;
      }

      try {
        const [logsData, summaryData] = await Promise.all([
          fetchAuditLogs(queryParams),
          fetchAuditSummary(summaryParams),
        ]);
        setLogs(logsData.logs || []);
        setPagination(logsData.pagination || { page: 1, totalPages: 1, total: 0 });
        setSummary(
          summaryData || {
            stats: { totalEvents: 0, shareEvents: 0, downloadEvents: 0, securityEvents: 0 },
            trends: { totalEvents: null, shareEvents: null, downloadEvents: null, securityEvents: null },
            actors: [],
            lastVerification: null,
          }
        );
      } catch (err) {
        setError(extractSyncErrorMessage(err, 'Unable to load audit trail data.'));
      } finally {
        setIsLoadingLogs(false);
        setIsLoadingSummary(false);
      }
    },
    [buildQueryParams, page, range, startDate, endDate]
  );

  useEffect(() => {
    loadAuditData(page);
  }, [loadAuditData, page]);

  const handleFilterChange = (setter) => (value) => {
    setPage(1);
    setter(value);
  };

  const handleClearFilters = () => {
    setRange('30d');
    setStartDate('');
    setEndDate('');
    setCategory('all');
    setSelectedUserId('all');
    setLocalSearch('');
    if (onClearExternalSearch) onClearExternalSearch();
    setPage(1);
    setActionNotice('');
  };

  const hasActiveFilters =
    range !== '30d' ||
    category !== 'all' ||
    selectedUserId !== 'all' ||
    Boolean(localSearch) ||
    Boolean(externalSearch);

  const handleVerifyChain = async () => {
    if (isVerifying) return;
    setIsVerifying(true);
    setVerifyError('');
    setActionNotice('');
    try {
      const result =
        user?.role === 'admin'
          ? await verifyAuditLogsChain()
          : await verifyScopedAuditLogsChain();
      setVerifyResult(result);
      loadAuditData(page);
    } catch (err) {
      if (err?.response?.status === 409 && err?.response?.data) {
        setVerifyResult(err.response.data);
      } else {
        setVerifyError(
          extractSyncErrorMessage(
            err,
            'Unable to verify audit chain integrity right now.'
          )
        );
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleExportCsv = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setError('');
    setActionNotice('');
    try {
      const params = buildQueryParams(1);
      delete params.page;
      delete params.limit;
      const blob = await exportAuditLogsCsv(params);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `trustvault-audit-log-${new Date().toISOString().slice(0, 10)}.csv`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setActionNotice('Audit report CSV exported and recorded in the audit trail.');
      loadAuditData(page);
    } catch (err) {
      setError(extractSyncErrorMessage(err, 'Unable to export audit logs.'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleInspectEvent = async (eventId) => {
    setDetailModal({ isOpen: true, isLoading: true, error: '', eventDetail: null });
    try {
      const data = await fetchAuditLogDetail(eventId);
      setDetailModal({
        isOpen: true,
        isLoading: false,
        error: '',
        eventDetail: data.event,
      });
    } catch (err) {
      setDetailModal({
        isOpen: true,
        isLoading: false,
        error: extractSyncErrorMessage(err, 'Unable to load audit event details.'),
        eventDetail: null,
      });
    }
  };

  // Integrity verification display (never hardcodes "100%" before verification runs)
  const verificationSource = verifyResult
    ? {
        checked: true,
        valid: verifyResult.valid,
        count: verifyResult.verifiedCount ?? 0,
        missingCount: verifyResult.missingCount ?? 0,
        failures: verifyResult.failures || [],
        verifiedAt: verifyResult.verifiedAt,
      }
    : summary.lastVerification
    ? {
        checked: true,
        valid: Boolean(summary.lastVerification.valid),
        count: summary.lastVerification.verifiedCount ?? 0,
        missingCount: 0,
        failures: [],
        verifiedAt: summary.lastVerification.verifiedAt,
      }
    : {
        checked: false,
        valid: null,
        count: 0,
        missingCount: 0,
        failures: [],
        verifiedAt: null,
      };

  const ringStrokeClass = !verificationSource.checked
    ? 'stroke-slate-300'
    : verificationSource.valid
    ? 'stroke-[#00B8AD]'
    : 'stroke-rose-500';

  const ringDashOffset = !verificationSource.checked
    ? 264
    : verificationSource.valid
    ? 0
    : 88;

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Hero Banner matching Phase 4 Reference */}
      <section
        aria-label="Audit Log Header"
        className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#071F3B] via-[#0B2D54] to-[#0E3F6B] p-6 sm:p-8 text-white shadow-[0_14px_34px_rgba(7,31,59,0.16)] border border-[#144472]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 w-72 h-72 rounded-full bg-[#00D4C7]/15 blur-3xl"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#0D3C63] to-[#071F3B] border border-[#00D4C7]/50 shadow-[0_0_24px_rgba(0,212,199,0.22)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-8 h-8 text-[#00D4C7]" />
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-tight leading-tight">
                Audit Log
              </h1>
              <p className="text-[14.5px] sm:text-[16px] text-slate-200">
                Track all security-related activities and document events
              </p>
            </div>
          </div>

          <div className="self-start lg:self-auto flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/[0.08] border border-[#00D4C7]/35 backdrop-blur-xs">
            <div className="w-9 h-9 rounded-full bg-[#00D4C7] text-[#071F3B] flex items-center justify-center shrink-0">
              <Lock className="w-4.5 h-4.5" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-white">Tamper-Evident Log</span>
              <span className="text-xs text-[#9FEBE6]">
                {verificationSource.checked
                  ? verificationSource.valid
                    ? `Verified (${verificationSource.count} checked)`
                    : 'Integrity issues detected'
                  : 'Hash-chained · Not verified yet'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Export Controls Bar */}
      <section
        aria-label="Audit Filters"
        className="w-full bg-white/72 backdrop-blur-sm rounded-2xl p-4 sm:p-5 border border-[#D5E2EF] shadow-[0_6px_18px_rgba(7,31,59,0.04)] flex flex-col gap-3"
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="w-full xl:w-auto flex flex-wrap items-center gap-2.5 sm:gap-3">
            {/* Time Range */}
            <div className="relative flex items-center w-full sm:w-auto min-w-0">
              <Calendar className="w-4 h-4 text-[#00B8AD] absolute left-3.5 pointer-events-none" />
              <select
                aria-label="Filter audit logs by time range"
                value={range}
                onChange={(e) => handleFilterChange(setRange)(e.target.value)}
                className="h-10.5 w-full sm:w-auto pl-10 pr-8 rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] text-sm font-semibold text-[#102A43] focus:outline-none focus:border-[#00B8AD] cursor-pointer"
              >
                <option value="24h">Last 24 Hours</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="custom">Custom Date Range</option>
                <option value="all">All Time</option>
              </select>
            </div>

            {/* Category */}
            <div className="relative flex items-center w-full sm:w-auto min-w-0">
              <Filter className="w-4 h-4 text-[#00B8AD] absolute left-3.5 pointer-events-none" />
              <select
                aria-label="Filter audit logs by event category"
                value={category}
                onChange={(e) => handleFilterChange(setCategory)(e.target.value)}
                className="h-10.5 w-full sm:w-auto pl-10 pr-8 rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] text-sm font-semibold text-[#102A43] focus:outline-none focus:border-[#00B8AD] cursor-pointer"
              >
                <option value="all">All Events</option>
                <option value="login">Login Events</option>
                <option value="upload">Upload Events</option>
                <option value="download">Download Events</option>
                <option value="share">Share Events</option>
                <option value="revocation">Revocation Events</option>
                <option value="security">Security Events</option>
                <option value="documents">Document Activity</option>
              </select>
            </div>

            {/* User Scope */}
            <div className="relative flex items-center w-full sm:w-auto min-w-0">
              <Users className="w-4 h-4 text-[#00B8AD] absolute left-3.5 pointer-events-none" />
              <select
                aria-label="Filter audit logs by user"
                value={selectedUserId}
                onChange={(e) => handleFilterChange(setSelectedUserId)(e.target.value)}
                className="h-10.5 w-full sm:w-auto sm:max-w-[240px] pl-10 pr-8 rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] text-sm font-semibold text-[#102A43] focus:outline-none focus:border-[#00B8AD] cursor-pointer"
              >
                <option value="all">All Users</option>
                {(summary.actors || []).map((actorItem) => (
                  <option key={actorItem.userId} value={actorItem.userId}>
                    {actorItem.email || actorItem.fullName || actorItem.userId}
                  </option>
                ))}
              </select>
            </div>

            {/* Search by Document or Actor */}
            <div className="relative flex items-center w-full sm:w-auto min-w-0">
              <Search className="w-4 h-4 text-[#52677D] absolute left-3.5 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by document or email..."
                aria-label="Filter audit logs by document name or actor email"
                className="h-10.5 pl-9 pr-3.5 w-full sm:w-56 rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] text-sm text-[#102A43] placeholder-[#7B8FA3] focus:outline-none focus:border-[#00B8AD]"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 h-10.5 px-3.5 rounded-xl border border-[#D5E2EF] text-xs font-bold text-[#52677D] hover:text-[#071F3B] hover:bg-[#EAF2FA] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Filters</span>
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportCsv}
            className="tv-btn-hover inline-flex items-center justify-center gap-2 h-10.5 px-5 rounded-xl bg-[#00A89D] hover:bg-[#008E85] text-white text-sm font-semibold shadow-xs cursor-pointer disabled:opacity-60 self-start xl:self-auto shrink-0"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{isExporting ? 'Exporting...' : 'Export Logs'}</span>
          </button>
        </div>

        {range === 'custom' && (
          <div className="pt-2 border-t border-[#D5E2EF]/70 flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2 font-medium text-[#52677D]">
              <span>From:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-3 rounded-lg border border-[#D5E2EF] bg-[#F4F8FC] text-[#102A43]"
              />
            </label>
            <label className="flex items-center gap-2 font-medium text-[#52677D]">
              <span>To:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-3 rounded-lg border border-[#D5E2EF] bg-[#F4F8FC] text-[#102A43]"
              />
            </label>
          </div>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {actionNotice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#8ACBC5] bg-[#EFF9F8] px-4 py-3 text-sm text-[#0B2240]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#00A89D]" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* 4 Statistics Cards Row */}
      <section
        aria-label="Audit Statistics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <StatCard
          label="Total Events"
          value={summary.stats?.totalEvents ?? 0}
          trend={summary.trends?.totalEvents}
          Icon={FileText}
          iconBg="bg-blue-50 text-blue-600"
          isLoading={isLoadingSummary}
          hasError={Boolean(error)}
        />
        <StatCard
          label="Share Events"
          value={summary.stats?.shareEvents ?? 0}
          trend={summary.trends?.shareEvents}
          Icon={Share2}
          iconBg="bg-teal-50 text-[#00A89D]"
          isLoading={isLoadingSummary}
          hasError={Boolean(error)}
        />
        <StatCard
          label="Download Events"
          value={summary.stats?.downloadEvents ?? 0}
          trend={summary.trends?.downloadEvents}
          Icon={Download}
          iconBg="bg-sky-50 text-sky-600"
          isLoading={isLoadingSummary}
          hasError={Boolean(error)}
        />
        <StatCard
          label="Security Events"
          value={summary.stats?.securityEvents ?? 0}
          trend={summary.trends?.securityEvents}
          Icon={ShieldCheck}
          iconBg="bg-emerald-50 text-emerald-600"
          isLoading={isLoadingSummary}
          hasError={Boolean(error)}
        />
      </section>

      {/* Main Content Split: Activity Timeline (Left) + Security Overview & Quick Actions (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Activity Timeline */}
        <section
          aria-label="Activity Timeline"
          className="xl:col-span-8 bg-white/72 backdrop-blur-sm rounded-2xl p-5 sm:p-7 border border-[#D5E2EF] shadow-[0_8px_24px_rgba(7,31,59,0.05)] flex flex-col gap-5"
        >
          <div className="flex items-center justify-between pb-4 border-b border-[#D5E2EF]">
            <div className="flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-[#00B8AD]" />
              <h2 className="text-xl font-bold text-[#071F3B]">Activity Timeline</h2>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#EAF2FA] text-[#10365B]">
              {pagination.total} record{pagination.total === 1 ? '' : 's'}
            </span>
          </div>

          {isLoadingLogs ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#52677D]">
              <Loader2 className="w-7 h-7 animate-spin text-[#00B8AD]" />
              <span className="text-sm font-medium">Loading audit timeline...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="py-16 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#EAF2FA] text-[#071F3B] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-[#00B8AD]" />
              </div>
              <p className="text-base font-bold text-[#071F3B]">
                {error ? 'Unable to retrieve data' : 'No records available'}
              </p>
              <p className="text-sm text-[#52677D] max-w-md">
                {error
                  ? 'Audit records could not be retrieved from the server.'
                  : 'No authorized audit events matched your active filters or time range.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="mt-1 px-4 py-2 rounded-xl bg-[#071F3B] text-white text-xs font-semibold cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="relative flex flex-col">
              {/* Vertical Timeline Rail */}
              <div
                aria-hidden="true"
                className="hidden sm:block absolute left-5 top-6 bottom-6 w-[2px] bg-[#E2ECF5]"
              />

              <div className="flex flex-col divide-y divide-[#EDF3F8]">
                {logs.map((entry) => {
                  const { Icon, circleClass } = getActionPresentation(entry.action);
                  const sev = getSeverityBadge(entry.severity);

                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => handleInspectEvent(entry.id)}
                      className="group relative w-full text-left py-4 px-2 sm:px-3 rounded-xl hover:bg-[#F5F9FD] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div
                          className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-sm ${circleClass}`}
                        >
                          <Icon className="w-4.5 h-4.5" />
                        </div>

                        <div className="flex flex-col min-w-0 gap-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[15.5px] font-bold text-[#071F3B]">
                              {entry.displayLabel}
                            </span>
                            {entry.result === 'FAILURE' && (
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-red-100 text-red-700">
                                FAILURE
                              </span>
                            )}
                          </div>
                          <p className="text-[13.5px] text-[#52677D] break-words">
                            {entry.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3 pl-0 sm:pl-0 shrink-0">
                        <span className="text-[12.5px] font-medium text-[#52677D] whitespace-nowrap">
                          {formatDateTime(entry.timestamp)}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold border ${sev.classes}`}
                        >
                          {sev.label}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#7B8FA3] group-hover:text-[#071F3B] group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="pt-4 border-t border-[#D5E2EF] flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={pagination.page <= 1 || isLoadingLogs}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D5E2EF] text-xs font-bold text-[#071F3B] hover:bg-[#EAF2FA] disabled:opacity-45 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <span className="text-xs font-semibold text-[#52677D]">
                Page {pagination.page} of {pagination.totalPages}
              </span>

              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages || isLoadingLogs}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D5E2EF] text-xs font-bold text-[#071F3B] hover:bg-[#EAF2FA] disabled:opacity-45 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>

        {/* Right Sidebar Cards: Security Overview & Quick Actions */}
        <aside className="xl:col-span-4 flex flex-col gap-6">
          {/* Security Overview Card */}
          <section
            aria-label="Security Overview"
            className="bg-white/72 backdrop-blur-sm rounded-2xl p-6 border border-[#D5E2EF] shadow-[0_8px_24px_rgba(7,31,59,0.05)] flex flex-col gap-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#00B8AD]" />
                <h2 className="text-xl font-bold text-[#071F3B]">Security Overview</h2>
              </div>
              <div className="flex items-center gap-2">
                {user?.role === 'admin' && (
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#EAF2FA] text-[#071F3B]">
                    Admin Verifier
                  </span>
                )}
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={handleVerifyChain}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00B8AD]/50 bg-[#E6FAF8] hover:bg-[#00B8AD] hover:text-white text-[#008C83] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isVerifying ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  <span>{isVerifying ? 'Checking...' : 'Check Now'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row xl:flex-row items-center gap-5">
              {/* Integrity Ring */}
              <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                <svg className="w-32 h-32 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="#EAF2FA"
                    strokeWidth="10"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray="264"
                    strokeDashoffset={ringDashOffset}
                    className={`transition-all duration-500 ${ringStrokeClass}`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                  {verificationSource.checked ? (
                    verificationSource.valid ? (
                      <>
                        <ShieldCheck className="w-5 h-5 text-[#00B8AD] mb-0.5" />
                        <span className="text-lg font-extrabold text-[#071F3B] leading-tight">
                          {verificationSource.count}
                        </span>
                        <span className="text-[11px] font-semibold text-[#52677D]">
                          Checked
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-5 h-5 text-rose-500 mb-0.5" />
                        <span className="text-lg font-extrabold text-rose-700 leading-tight">
                          {verificationSource.failures.length || 1}
                        </span>
                        <span className="text-[11px] font-semibold text-rose-600">
                          Failure(s)
                        </span>
                      </>
                    )
                  ) : (
                    <>
                      <Lock className="w-4 h-4 text-[#7B8FA3] mb-1" />
                      <span className="text-[11px] font-bold text-[#52677D] leading-snug">
                        Not checked yet
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Status Checklist */}
              <div className="flex flex-col gap-3 text-sm flex-1 min-w-0">
                <div className="flex items-center gap-2.5">
                  {verificationSource.checked && verificationSource.valid ? (
                    <CheckCircle2 className="w-4.5 h-4.5 text-[#00B8AD] shrink-0" />
                  ) : verificationSource.checked ? (
                    <AlertCircle className="w-4.5 h-4.5 text-rose-500 shrink-0" />
                  ) : (
                    <Info className="w-4.5 h-4.5 text-[#7B8FA3] shrink-0" />
                  )}
                  <span className="font-semibold text-[#102A43]">
                    {!verificationSource.checked
                      ? 'Hash Chain Not Checked Yet'
                      : verificationSource.valid
                      ? 'Hash Chain Valid'
                      : 'Hash Chain Broken'}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  {verificationSource.checked && verificationSource.valid ? (
                    <CheckCircle2 className="w-4.5 h-4.5 text-[#00B8AD] shrink-0" />
                  ) : verificationSource.checked ? (
                    <AlertTriangle className="w-4.5 h-4.5 text-rose-500 shrink-0" />
                  ) : (
                    <Info className="w-4.5 h-4.5 text-[#7B8FA3] shrink-0" />
                  )}
                  <span className="font-semibold text-[#102A43]">
                    {!verificationSource.checked
                      ? 'Tampering Not Checked Yet'
                      : verificationSource.valid
                      ? 'No Tampering Detected'
                      : 'Tampering Detected'}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  {verificationSource.checked &&
                  verificationSource.valid &&
                  verificationSource.missingCount === 0 ? (
                    <CheckCircle2 className="w-4.5 h-4.5 text-[#00B8AD] shrink-0" />
                  ) : verificationSource.checked ? (
                    <AlertCircle className="w-4.5 h-4.5 text-rose-500 shrink-0" />
                  ) : (
                    <Info className="w-4.5 h-4.5 text-[#7B8FA3] shrink-0" />
                  )}
                  <span className="font-semibold text-[#102A43]">
                    {!verificationSource.checked
                      ? 'Completeness Not Checked Yet'
                      : verificationSource.missingCount > 0
                      ? `${verificationSource.missingCount} Missing Record(s)`
                      : verificationSource.valid
                      ? 'All Records Intact'
                      : 'Integrity Mismatch'}
                  </span>
                </div>
              </div>
            </div>

            {verificationSource.verifiedAt && (
              <p className="text-xs font-medium text-[#52677D]">
                Last verified: {formatDateTime(verificationSource.verifiedAt)}
              </p>
            )}

            {verifyError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{verifyError}</span>
              </div>
            )}

            {verificationSource.checked && !verificationSource.valid && verificationSource.failures.length > 0 && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 flex flex-col gap-1.5"
              >
                <span className="font-bold">Detected Integrity Failures:</span>
                {verificationSource.failures.slice(0, 5).map((fail, idx) => (
                  <div key={`${fail.sequence}-${idx}`}>
                    • Sequence #{fail.sequence ?? '?'}: {fail.reason}
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-xl bg-[#F2F7FC] border border-[#D5E2EF] p-3.5 flex items-start gap-2.5 text-xs text-[#334E68]">
              <Info className="w-4 h-4 text-[#00B8AD] shrink-0 mt-0.5" />
              <span>
                Audit log is protected with HMAC-SHA256 cryptographic hash chaining and
                independent sequence checkpoints.
              </span>
            </div>
          </section>

          {/* Quick Actions Card */}
          <section
            aria-label="Quick Actions"
            className="bg-white/72 backdrop-blur-sm rounded-2xl p-6 border border-[#D5E2EF] shadow-[0_8px_24px_rgba(7,31,59,0.05)] flex flex-col gap-4"
          >
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-[#00B8AD]" />
              <h2 className="text-xl font-bold text-[#071F3B]">Quick Actions</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isVerifying}
                onClick={handleVerifyChain}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#D5E2EF] bg-white hover:bg-[#EAF2FA] text-[#071F3B] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {isVerifying ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#00B8AD]" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#00B8AD]" />
                )}
                <span>{isVerifying ? 'Verifying...' : 'Verify Audit Chain'}</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportCsv}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00A89D] hover:bg-[#008E85] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>Download Report</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCategory('documents');
                  setPage(1);
                }}
                className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAF2FA] hover:bg-[#DCE9F7] text-[#071F3B] text-sm font-semibold transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 text-[#00B8AD]" />
                <span>View Document Activity</span>
              </button>
            </div>
          </section>
        </aside>
      </div>

      {/* Footer Info Banner */}
      <footer className="rounded-2xl bg-gradient-to-r from-[#EAF5FB] to-[#E6F8F6] border border-[#CFE4EF] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#102A43]">
          <ShieldCheck className="w-5 h-5 text-[#00A89D] shrink-0" />
          <span>
            TrustVault maintains a complete and tamper-evident audit trail of all security
            activities.
          </span>
        </div>

        <a
          href="/docs/audit"
          onClick={(e) => {
            if (onOpenAuditDocs) {
              e.preventDefault();
              onOpenAuditDocs();
            }
          }}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#008C83] hover:text-[#071F3B] transition-colors shrink-0"
        >
          <span>Learn more</span>
          <ArrowRight className="w-4 h-4" />
        </a>
      </footer>

      <EventDetailModal
        isOpen={detailModal.isOpen}
        isLoading={detailModal.isLoading}
        error={detailModal.error}
        eventDetail={detailModal.eventDetail}
        onClose={() =>
          setDetailModal({ isOpen: false, isLoading: false, error: '', eventDetail: null })
        }
      />
    </div>
  );
}
