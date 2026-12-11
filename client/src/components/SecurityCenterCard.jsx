import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  History,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
} from 'lucide-react';
import {
  downloadSecurityReportMarkdown,
  extractSyncErrorMessage,
  fetchLatestSecurityScan,
  fetchSecurityReportMarkdown,
  fetchSecurityScanById,
  runSecurityAssessmentScan,
} from '../services/api';

function formatDateTime(ts) {
  if (!ts) return 'Not run yet';
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getStatusBadge(status) {
  switch (status) {
    case 'PASS':
      return {
        label: 'PASS',
        classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        Icon: CheckCircle2,
      };
    case 'FAIL':
      return {
        label: 'FAIL',
        classes: 'bg-rose-50 text-rose-700 border-rose-200',
        Icon: ShieldX,
      };
    case 'NOT RUN':
    default:
      return {
        label: 'NOT RUN',
        classes: 'bg-slate-100 text-slate-600 border-slate-300',
        Icon: Clock,
      };
  }
}

function getSeverityBadge(severity = 'HIGH') {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'HIGH':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'MEDIUM':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'LOW':
    case 'INFO':
    default:
      return 'bg-sky-50 text-sky-700 border-sky-200';
  }
}

function getGateIcon(gateId) {
  switch (gateId) {
    case 'G1':
      return Lock;
    case 'G2':
      return ShieldX;
    case 'G3':
      return KeyRound;
    case 'G4':
      return ShieldAlert;
    case 'G5':
    default:
      return ShieldCheck;
  }
}

function getThreatStatusMeta(status) {
  switch (status) {
    case 'COVERED_PASS':
      return {
        label: 'Verified Pass',
        classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'EXPOSED_FAIL':
      return {
        label: 'Finding Detected',
        classes: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'UNVERIFIED':
    default:
      return {
        label: 'Not Verified',
        classes: 'bg-slate-100 text-slate-600 border-slate-300',
      };
  }
}

export default function SecurityCenterCard() {
  const [hasRun, setHasRun] = useState(false);
  const [activeReport, setActiveReport] = useState(null);
  const [catalog, setCatalog] = useState({ categories: [], tests: [] });
  const [history, setHistory] = useState([]);
  const [markdownPreview, setMarkdownPreview] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedTestId, setExpandedTestId] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [isDownloadingReport, setIsDownloadingReport] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadLatest = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchLatestSecurityScan();
      setHasRun(Boolean(data.hasRun));
      setActiveReport(data.latestReport || null);
      setHistory(data.history || []);
      setCatalog(data.catalog || { categories: [], tests: [] });
    } catch (err) {
      setError(extractSyncErrorMessage(err, 'Unable to load Security Center data.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLatest();
  }, [loadLatest]);

  const handleRunScan = async () => {
    if (isScanning) return;
    setIsScanning(true);
    setError('');
    setNotice('');
    try {
      const data = await runSecurityAssessmentScan();
      setHasRun(true);
      setActiveReport(data.report);
      setHistory(data.history || []);
      setMarkdownPreview(data.markdown || '');
      const s = data.report?.summary || {};
      setNotice(
        `Isolated sandbox scan completed in ${data.report?.durationMs ?? 0} ms: ${
          s.passed ?? 0
        } PASS, ${s.failed ?? 0} FAIL, ${s.notRun ?? 0} NOT RUN.`
      );
    } catch (err) {
      setError(extractSyncErrorMessage(err, 'Security scan failed to execute.'));
    } finally {
      setIsScanning(false);
    }
  };

  const handleSelectHistory = async (scanId) => {
    setError('');
    setNotice('');
    try {
      const data = await fetchSecurityScanById(scanId);
      setActiveReport(data.report);
      setHasRun(true);
    } catch (err) {
      setError(extractSyncErrorMessage(err, 'Unable to load selected scan report.'));
    }
  };

  const handleViewMarkdownReport = async () => {
    setError('');
    try {
      const data = await fetchSecurityReportMarkdown();
      setMarkdownPreview(data.markdown || '');
      setShowReportModal(true);
    } catch (err) {
      setError(extractSyncErrorMessage(err, 'No security report generated yet.'));
    }
  };

  const handleDownloadMarkdownReport = async () => {
    if (isDownloadingReport) return;
    setIsDownloadingReport(true);
    setError('');
    try {
      const blob = await downloadSecurityReportMarkdown();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'SECURITY_TEST_REPORT.md');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractSyncErrorMessage(err, 'Unable to download SECURITY_TEST_REPORT.md.'));
    } finally {
      setIsDownloadingReport(false);
    }
  };

  const displayTests = activeReport?.tests || catalog.tests || [];
  const filteredTests = displayTests.filter((t) => {
    const matchCategory = categoryFilter === 'ALL' || t.category === categoryFilter;
    const matchStatus = statusFilter === 'ALL' || t.status === statusFilter;
    return matchCategory && matchStatus;
  });

  const summary = activeReport?.summary || {
    total: displayTests.length,
    passed: 0,
    failed: 0,
    notRun: displayTests.length,
  };

  const gateCategories = (activeReport?.categories || catalog.categories || []).filter((c) =>
    ['G1', 'G2', 'G3', 'G4', 'G5'].includes(c.id)
  );

  const threatCoverage = activeReport?.threatCoverage || [];

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Navy Security Center Header Banner */}
      <section
        aria-label="Security Center Overview"
        className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#071F3B] via-[#0B2D54] to-[#0E3F6B] p-6 sm:p-8 text-white shadow-[0_14px_34px_rgba(7,31,59,0.16)] border border-[#144472]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 w-72 h-72 rounded-full bg-[#00D4C7]/15 blur-3xl"
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#0D3C63] to-[#071F3B] border border-[#00D4C7]/50 shadow-[0_0_24px_rgba(0,212,199,0.22)] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-8 h-8 text-[#00D4C7]" />
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-tight leading-tight">
                Security Center
              </h1>
              <p className="text-[14.5px] sm:text-[16px] text-slate-200">
                Real isolated security testing across G1–G5 gates and platform hardening controls
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2.5 rounded-xl bg-white/[0.08] border border-[#00D4C7]/35 text-xs flex flex-col">
              <span className="text-[#9FEBE6] font-bold uppercase tracking-wider">
                Isolation Mode
              </span>
              <span className="text-white font-semibold mt-0.5">
                Ephemeral Memory DB + Temp Storage
              </span>
            </div>

            <button
              type="button"
              disabled={isScanning}
              onClick={handleRunScan}
              className="tv-btn-hover inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#00B8AD] hover:bg-[#009E95] text-white text-sm font-bold shadow-md cursor-pointer disabled:opacity-65"
            >
              {isScanning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Running Sandbox Scan...</span>
                </>
              ) : hasRun ? (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>Run Tests Again</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Run Security Tests</span>
                </>
              )}
            </button>
          </div>
        </div>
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

      {notice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#8ACBC5] bg-[#EFF9F8] px-4 py-3 text-sm text-[#0B2240]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#00A89D]" />
          <span>{notice}</span>
        </div>
      )}

      {/* Safety & Honest Reporting Notice */}
      <div className="rounded-2xl bg-[#F2F7FC] border border-[#CFE4EF] px-5 py-3.5 flex items-start gap-3 text-xs sm:text-sm text-[#334E68]">
        <Info className="w-4.5 h-4.5 text-[#00A89D] shrink-0 mt-0.5" />
        <span>
          Tests run inside a scrubbed isolated subprocess against an ephemeral in-memory database and
          temporary storage directory. Production user documents and Atlas credentials are never
          touched, and results reflect executed test cases rather than formal certification.
        </span>
      </div>

      {/* 4 Summary Metric Cards (Passed, Failed, Not Run, Last Scan) */}
      <section
        aria-label="Security Test Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="tv-card-hover bg-white/72 backdrop-blur-sm rounded-2xl p-5 border border-[#D5E2EF] shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-bold uppercase tracking-wider text-[#52677D]">
              Passed Tests
            </span>
            <span className="text-2xl font-extrabold text-[#071F3B]">
              {isLoading || (error && !hasRun) ? '—' : summary.passed}
            </span>
          </div>
        </div>

        <div className="tv-card-hover bg-white/72 backdrop-blur-sm rounded-2xl p-5 border border-[#D5E2EF] shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <ShieldX className="w-6 h-6" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-bold uppercase tracking-wider text-[#52677D]">
              Failed Tests
            </span>
            <span className="text-2xl font-extrabold text-[#071F3B]">
              {isLoading || (error && !hasRun) ? '—' : summary.failed}
            </span>
          </div>
        </div>

        <div className="tv-card-hover bg-white/72 backdrop-blur-sm rounded-2xl p-5 border border-[#D5E2EF] shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-bold uppercase tracking-wider text-[#52677D]">
              Not-Run Tests
            </span>
            <span className="text-2xl font-extrabold text-[#071F3B]">
              {isLoading || (error && !hasRun) ? '—' : summary.notRun}
            </span>
          </div>
        </div>

        <div className="tv-card-hover bg-white/72 backdrop-blur-sm rounded-2xl p-5 border border-[#D5E2EF] shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EAF2FA] text-[#071F3B] flex items-center justify-center shrink-0">
            <History className="w-6 h-6 text-[#00B8AD]" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-[#52677D]">
              Last Scan
            </span>
            <span className="text-sm font-bold text-[#071F3B] truncate">
              {isLoading
                ? '—'
                : error && !hasRun
                ? 'Unable to retrieve data'
                : activeReport?.completedAt
                ? formatDateTime(activeReport.completedAt)
                : 'Not checked yet'}
            </span>
            {activeReport?.durationMs != null && (
              <span className="text-xs text-[#52677D]">
                Duration: {activeReport.durationMs} ms · {summary.total} checks
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Hard-Gate Security Tests (G1 – G5) */}
      <section aria-label="Hard-Gate Security Tests" className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-[#071F3B]">Hard-Gate Security Tests (G1–G5)</h2>
          <span className="text-xs font-semibold text-[#52677D]">
            Click a gate card to filter results below
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {gateCategories.map((gate) => {
            const Icon = getGateIcon(gate.id);
            const gatePassed = gate.passed ?? 0;
            const gateFailed = gate.failed ?? 0;
            const gateNotRun = gate.notRun ?? gate.total ?? 0;
            const isSelected = categoryFilter === gate.id;

            let stateBadge = { text: 'Not checked yet', cls: 'bg-slate-100 text-slate-600' };
            if (gateFailed > 0) {
              stateBadge = { text: `${gateFailed} Failed`, cls: 'bg-rose-50 text-rose-700' };
            } else if (gateNotRun > 0 && gatePassed === 0) {
              stateBadge = { text: 'Not checked yet', cls: 'bg-slate-100 text-slate-600' };
            } else if (gateNotRun > 0) {
              stateBadge = { text: `${gateNotRun} Pending`, cls: 'bg-amber-50 text-amber-700' };
            } else if (gatePassed > 0) {
              stateBadge = {
                text: `${gatePassed}/${gate.total} Passed`,
                cls: 'bg-emerald-50 text-emerald-700',
              };
            }

            return (
              <button
                key={gate.id}
                type="button"
                onClick={() => setCategoryFilter(isSelected ? 'ALL' : gate.id)}
                className={`tv-card-hover text-left bg-white/72 backdrop-blur-sm rounded-2xl p-4.5 border transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                  isSelected
                    ? 'border-[#00B8AD] ring-2 ring-[#00B8AD]/25 shadow-md'
                    : 'border-[#D5E2EF] shadow-xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[#071F3B] text-[#00D4C7] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${stateBadge.cls}`}>
                    {stateBadge.text}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-bold text-[#071F3B] leading-snug">{gate.title}</h3>
                  <p className="text-xs text-[#52677D] leading-relaxed">{gate.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split: Detailed Test Results + Sidebar (Threat Coverage, Security Report, Scan History) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Test Results Panel */}
        <section
          aria-label="Test Results"
          className="xl:col-span-8 bg-white/72 backdrop-blur-sm rounded-2xl p-5 sm:p-6 border border-[#D5E2EF] shadow-xs flex flex-col gap-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#D5E2EF]">
            <div>
              <h2 className="text-xl font-bold text-[#071F3B]">Security Test Results</h2>
              <p className="text-xs sm:text-sm text-[#52677D]">
                Click any row to inspect execution evidence, error details, and remediation guidance
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by test category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9.5 px-3 rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] text-xs font-semibold text-[#102A43] cursor-pointer"
              >
                <option value="ALL">All Categories</option>
                <option value="G1">G1 Unauthorized Access</option>
                <option value="G2">G2 Immediate Revocation</option>
                <option value="G3">G3 Permission Enforcement</option>
                <option value="G4">G4 Owner-Only Controls</option>
                <option value="G5">G5 Tamper-Evident Audit</option>
                <option value="ADDITIONAL">Additional Security Tests</option>
              </select>

              <select
                aria-label="Filter by test result status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9.5 px-3 rounded-xl bg-[#F4F8FC] border border-[#D5E2EF] text-xs font-semibold text-[#102A43] cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="PASS">PASS</option>
                <option value="FAIL">FAIL</option>
                <option value="NOT RUN">NOT RUN</option>
              </select>
            </div>
          </div>

          {isLoading ? (
            <div className="py-14 flex flex-col items-center justify-center gap-3 text-[#52677D]">
              <Loader2 className="w-7 h-7 animate-spin text-[#00B8AD]" />
              <span className="text-sm font-medium">Loading security checks...</span>
            </div>
          ) : filteredTests.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#52677D]">
              No security tests matched the active filters.
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-[#EDF3F8]">
              {filteredTests.map((t) => {
                const badge = getStatusBadge(t.status);
                const BadgeIcon = badge.Icon;
                const isExpanded = expandedTestId === t.requirementId;

                return (
                  <div key={t.requirementId} className="py-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedTestId(isExpanded ? null : t.requirementId)
                      }
                      className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2 rounded-xl hover:bg-[#F5F9FD] transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="px-2.5 py-1 rounded-lg bg-[#071F3B] text-[#00D4C7] font-mono text-xs font-bold shrink-0">
                          {t.requirementId}
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="text-sm font-bold text-[#071F3B]">{t.name}</span>
                          <span className="text-xs text-[#52677D]">
                            Category: {t.category} · Runtime: {t.executionTimeMs ?? 0} ms
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 pl-14 sm:pl-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${getSeverityBadge(
                            t.severity
                          )}`}
                        >
                          {t.severity}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${badge.classes}`}
                        >
                          <BadgeIcon className="w-3.5 h-3.5" />
                          <span>{badge.label}</span>
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#52677D]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#52677D]" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="mt-2 ml-2 sm:ml-14 mr-2 p-4 rounded-xl bg-[#F6FAFE] border border-[#D5E2EF] flex flex-col gap-2 text-xs text-[#102A43]">
                        <div>
                          <span className="font-bold text-[#071F3B]">Execution Evidence: </span>
                          <span>
                            {t.evidence || 'Not executed yet — run a security scan to observe live evidence.'}
                          </span>
                        </div>
                        {t.errorDetails && (
                          <div className="text-rose-700">
                            <span className="font-bold">Error Details: </span>
                            <span>{t.errorDetails}</span>
                          </div>
                        )}
                        {t.recommendation && (
                          <div className="text-[#334E68]">
                            <span className="font-bold text-[#071F3B]">
                              Recommended Control / Correction:{' '}
                            </span>
                            <span>{t.recommendation}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Threat Coverage, Security Report, Execution History */}
        <aside className="xl:col-span-4 flex flex-col gap-6">
          {/* Threat Coverage Card */}
          <section
            aria-label="Threat Coverage"
            className="bg-white/72 backdrop-blur-sm rounded-2xl p-5 sm:p-6 border border-[#D5E2EF] shadow-xs flex flex-col gap-4"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#00B8AD]" />
              <h2 className="text-lg font-bold text-[#071F3B]">Threat Coverage</h2>
            </div>

            {threatCoverage.length === 0 ? (
              <p className="text-xs text-[#52677D]">
                {error && !hasRun
                  ? 'Unable to retrieve data.'
                  : 'Not checked yet — run security tests to evaluate threat coverage.'}
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {threatCoverage.map((row) => {
                  const meta = getThreatStatusMeta(row.status);
                  return (
                    <div
                      key={row.threat}
                      className="p-3 rounded-xl bg-[#F6FAFE] border border-[#E1ECF6] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#071F3B] truncate">{row.threat}</p>
                        <p className="text-[11px] text-[#52677D]">
                          Controls: {(row.checkedControls || []).join(', ')}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${meta.classes}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Security Report Card */}
          <section
            aria-label="Security Report"
            className="bg-white/72 backdrop-blur-sm rounded-2xl p-5 sm:p-6 border border-[#D5E2EF] shadow-xs flex flex-col gap-4"
          >
            <div className="flex items-center gap-2.5">
              <FileText className="w-5 h-5 text-[#00B8AD]" />
              <h2 className="text-lg font-bold text-[#071F3B]">Security Report</h2>
            </div>
            <p className="text-xs text-[#52677D] leading-relaxed">
              Every scan compiles a structured Markdown assessment report from executed G1–G5
              gates, additional checks, severity ratings, findings, and observed test evidence.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={!hasRun}
                onClick={handleViewMarkdownReport}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#D5E2EF] bg-white hover:bg-[#EAF2FA] text-[#071F3B] text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-4 h-4 text-[#00B8AD]" />
                <span>Preview Report</span>
              </button>
              <button
                type="button"
                disabled={!hasRun || isDownloadingReport}
                onClick={handleDownloadMarkdownReport}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#071F3B] hover:bg-[#10365B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-[#00D4C7]" />
                <span>{isDownloadingReport ? 'Downloading...' : 'Download .md'}</span>
              </button>
            </div>
          </section>

          {/* Test Execution History */}
          <section
            aria-label="Test Execution History"
            className="bg-white/72 backdrop-blur-sm rounded-2xl p-5 sm:p-6 border border-[#D5E2EF] shadow-xs flex flex-col gap-3.5"
          >
            <div className="flex items-center gap-2.5">
              <History className="w-5 h-5 text-[#00B8AD]" />
              <h2 className="text-lg font-bold text-[#071F3B]">Test Execution History</h2>
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-[#52677D]">
                {error && !hasRun ? 'Unable to retrieve data' : 'No records available'}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {history.map((item) => {
                  const isCurrent = activeReport?.scanId === item.scanId;
                  return (
                    <button
                      key={item.scanId}
                      type="button"
                      onClick={() => handleSelectHistory(item.scanId)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#EFF9F8] border-[#00B8AD]'
                          : 'bg-[#F8FBFE] border-[#E1ECF6] hover:bg-[#EAF2FA]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#071F3B]">
                          {item.summary?.passed ?? 0} PASS / {item.summary?.failed ?? 0} FAIL
                          {item.summary?.notRun ? ` / ${item.summary.notRun} NOT RUN` : ''}
                        </span>
                        <span className="text-[#52677D]">{item.durationMs} ms</span>
                      </div>
                      <p className="text-[11px] text-[#52677D] mt-1">
                        {formatDateTime(item.completedAt)}
                        {item.triggeredByEmail ? ` · ${item.triggeredByEmail}` : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Markdown Report Preview Modal */}
      {showReportModal && (
        <div
          className="fixed inset-0 z-50 bg-[#071F3B]/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Security Test Report Preview"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[86vh] rounded-2xl bg-white border border-[#D5E2EF] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#071F3B] text-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-[#00D4C7]" />
                <h3 className="text-base font-bold">SECURITY_TEST_REPORT.md</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
            <pre className="p-6 overflow-auto text-xs font-mono text-[#102A43] whitespace-pre-wrap leading-relaxed bg-[#F8FBFE]">
              {markdownPreview}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
