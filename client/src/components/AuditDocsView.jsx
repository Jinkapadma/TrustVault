import React from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  GitCommitHorizontal,
  FileCheck2,
  AlertTriangle,
} from 'lucide-react';

export default function AuditDocsView({ onBack }) {
  return (
    <div className="min-h-screen bg-[#F8FAFC]/35 text-[#102A43] py-8 px-4 sm:px-6 lg:px-10">
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#D5E2EF] text-[#071F3B] font-semibold text-sm hover:border-[#00B8AD] transition-colors cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-4 h-4 text-[#00B8AD]" />
            <span>Back to TrustVault Dashboard</span>
          </button>
        </div>

        <header className="rounded-2xl bg-gradient-to-r from-[#071F3B] via-[#0B2D54] to-[#0D3C63] p-6 sm:p-8 text-white shadow-lg border border-[#144472]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-11 h-11 rounded-xl bg-[#00D4C7]/15 border border-[#00D4C7]/40 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-[#00D4C7]" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                TrustVault Audit Architecture
              </h1>
              <p className="text-sm text-slate-300">
                Append-Only Activity Logging &amp; HMAC-SHA256 Hash Chain Integrity
              </p>
            </div>
          </div>
          <p className="text-[15px] text-slate-200 leading-relaxed">
            Every authentication attempt, document lifecycle action, sharing grant, revocation,
            and denied authorization check in TrustVault is recorded sequentially into an
            append-only audit trail protected by cryptographic chaining.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="bg-white/75 backdrop-blur-sm rounded-2xl p-6 border border-[#D5E2EF] shadow-xs flex flex-col gap-3">
            <div className="flex items-center gap-2.5 text-[#071F3B] font-bold text-lg">
              <GitCommitHorizontal className="w-5 h-5 text-[#00B8AD]" />
              <h2>Cryptographic Hash Chaining</h2>
            </div>
            <p className="text-sm text-[#52677D] leading-relaxed">
              Each chained audit record stores a canonical HMAC-SHA256 digest combining its unique
              event ID, sequence number, actor identity, timestamp, metadata, severity, and the{' '}
              <code>previousHash</code> of the preceding entry. Modifying any field breaks the
              downstream chain.
            </p>
          </section>

          <section className="bg-white/75 backdrop-blur-sm rounded-2xl p-6 border border-[#D5E2EF] shadow-xs flex flex-col gap-3">
            <div className="flex items-center gap-2.5 text-[#071F3B] font-bold text-lg">
              <Lock className="w-5 h-5 text-[#00B8AD]" />
              <h2>Independent Checkpoints</h2>
            </div>
            <p className="text-sm text-[#52677D] leading-relaxed">
              Alongside the chained records, TrustVault maintains an HMAC-signed checkpoint of the
              highest committed sequence and hash so trailing record deletions and chain truncations
              can be detected during integrity verification.
            </p>
          </section>

          <section className="bg-white/75 backdrop-blur-sm rounded-2xl p-6 border border-[#D5E2EF] shadow-xs flex flex-col gap-3">
            <div className="flex items-center gap-2.5 text-[#071F3B] font-bold text-lg">
              <FileCheck2 className="w-5 h-5 text-[#00B8AD]" />
              <h2>Scoped Access &amp; Safe CSV Export</h2>
            </div>
            <p className="text-sm text-[#52677D] leading-relaxed">
              Document owners can inspect audit events for their own documents and personal login
              history, while global chain verification is restricted server-side to authorized
              administrators. CSV exports sanitize formula-injection characters and exclude secrets.
            </p>
          </section>

          <section className="bg-white/75 backdrop-blur-sm rounded-2xl p-6 border border-[#D5E2EF] shadow-xs flex flex-col gap-3">
            <div className="flex items-center gap-2.5 text-[#071F3B] font-bold text-lg">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <h2>Security Scope &amp; Limitations</h2>
            </div>
            <p className="text-sm text-[#52677D] leading-relaxed">
              Hash chaining and zero update/delete API routes make tampering detectable at the
              application layer. However, hash chaining alone does not provide absolute immutability
              against an attacker with full database administrator privileges and access to server
              HMAC keys.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
