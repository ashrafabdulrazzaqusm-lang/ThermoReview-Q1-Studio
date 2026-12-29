import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Loader2,
  ExternalLink,
  SearchCheck,
} from 'lucide-react';
import {
  DeterministicPreCheck,
  Language,
  ParsedManuscript,
  VerifiedReference,
} from '../types/audit';
import { t } from '../i18n/translations';

interface Props {
  lang: Language;
  manuscript: ParsedManuscript | null;
  parsing: boolean;
  precheck: DeterministicPreCheck | null;
  verifiedRefs: VerifiedReference[];
  verifyingRefs: boolean;
  verifyProgress: { done: number; total: number };
  onFileSelected: (file: File) => void;
  onRunVerifyRefs: () => void;
}

export const UploadPanel: React.FC<Props> = ({
  lang,
  manuscript,
  parsing,
  precheck,
  verifiedRefs,
  verifyingRefs,
  verifyProgress,
  onFileSelected,
  onRunVerifyRefs,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [showRefsTable, setShowRefsTable] = useState(false);
  const tr = t(lang);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const f = e.dataTransfer.files?.[0];
    if (f) onFileSelected(f);
  };

  const verifiedOk = verifiedRefs.filter((r) => r.status === 'verified').length;
  const verifiedMismatch = verifiedRefs.filter((r) => r.status === 'mismatch').length;
  const verifiedRetracted = verifiedRefs.filter((r) => r.status === 'retracted').length;
  const verifiedUnverified = verifiedRefs.filter((r) => r.status === 'unverified').length;

  return (
    <div className="space-y-4">
      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border-2 border-dashed p-6 transition ${
          dragActive
            ? 'border-academic-cobalt bg-blue-50/70'
            : manuscript
              ? 'border-emerald-300 bg-white'
              : 'border-slate-300 bg-white hover:border-academic-cobalt/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".docx,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFileSelected(f);
          }}
        />

        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-academic-navy text-white shadow-sm">
              {parsing ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : manuscript ? (
                <FileText className="h-6 w-6 text-emerald-300" />
              ) : (
                <UploadCloud className="h-6 w-6 text-sky-300" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-academic-navy">
                {parsing
                  ? tr.parsingFile
                  : manuscript
                    ? manuscript.fileName
                    : dragActive
                      ? tr.dropActive
                      : tr.uploadTitle}
              </h2>
              <p className="mt-1 text-xs text-ink-600 max-w-2xl">
                {tr.uploadHint}
              </p>

              {manuscript && (
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium">
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-ink-800">
                    {manuscript.wordCount.toLocaleString()} {tr.words}
                  </span>
                  {manuscript.fileType === 'docx' ? (
                    <>
                      <span className="rounded-md bg-blue-50 px-2.5 py-1 text-academic-cobalt">
                        {manuscript.tables.length} {tr.tables}
                      </span>
                      <span className="rounded-md bg-teal-50 px-2.5 py-1 text-academic-teal">
                        {manuscript.equations.length} {tr.equations}
                      </span>
                    </>
                  ) : (
                    <span className="rounded-md bg-purple-50 px-2.5 py-1 text-purple-800">
                      {manuscript.pageCount || '?'} {tr.pages} (Multimodal PDF Vision)
                    </span>
                  )}
                  <span className="rounded-md bg-amber-50 px-2.5 py-1 text-academic-amber">
                    {manuscript.referencesRaw.length} {tr.references}
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            onClick={() => inputRef.current?.click()}
            disabled={parsing}
            className="shrink-0 rounded-xl bg-academic-navy px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-ink-800 disabled:opacity-50 transition"
          >
            {tr.browseFile}
          </button>
        </div>
      </div>

      {/* Instant Deterministic Pre-Check + Live CrossRef/OpenAlex Bar */}
      {precheck && manuscript && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Deterministic Pre-Check Cards */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-academic-navy">
                  {tr.precheckTitle}
                </h3>
                <p className="text-[11px] text-ink-500">{tr.precheckSubtitle}</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                LOCAL XML/REGEX
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <div className="text-xs font-bold text-ink-700">
                  {tr.citationsMatched}
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-xs">
                  <span className="text-rose-700 font-semibold">
                    {tr.missingRefs}: {precheck.missingFromRefList.length}
                  </span>
                  <span className="text-amber-700 font-semibold">
                    {tr.uncitedRefs}: {precheck.uncitedReferences.length}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <div className="text-xs font-bold text-ink-700">
                  {tr.tablesFiguresSeq}
                </div>
                <div className="mt-1.5 text-xs">
                  {precheck.missingTableNumbers.length === 0 &&
                  precheck.missingFigureNumbers.length === 0 ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {tr.allSequential} ({precheck.tableCallouts.length}T /{' '}
                      {precheck.figureCallouts.length}F)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {tr.gapsDetected}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Q1 Declarations strip */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {precheck.declarations.map((d, idx) => (
                <span
                  key={idx}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium border ${
                    d.found
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  {d.found ? '✓' : '✗'} {lang === 'ar' ? d.labelAr : d.labelEn}
                </span>
              ))}
            </div>
          </div>

          {/* Live CrossRef + OpenAlex Verification Card */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-academic-navy flex items-center gap-1.5">
                  <SearchCheck className="h-4 w-4 text-academic-teal" />
                  {tr.verifyRefsTitle}
                </h3>
              </div>

              {verifyingRefs && (
                <div className="mt-3">
                  <div className="flex justify-between text-xs text-ink-600 mb-1">
                    <span>{tr.verifyingRefs}</span>
                    <span className="font-mono font-semibold">
                      {verifyProgress.done} / {verifyProgress.total}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full bg-academic-teal transition-all"
                      style={{
                        width: `${
                          verifyProgress.total > 0
                            ? Math.round(
                                (verifyProgress.done / verifyProgress.total) * 100
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {verifiedRefs.length > 0 && (
                <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg bg-emerald-50 p-2 border border-emerald-200">
                    <div className="text-base font-bold text-emerald-700">
                      {verifiedOk}
                    </div>
                    <div className="text-[10px] font-medium text-emerald-800">
                      {tr.verifiedCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-2 border border-amber-200">
                    <div className="text-base font-bold text-amber-700">
                      {verifiedMismatch}
                    </div>
                    <div className="text-[10px] font-medium text-amber-800">
                      {tr.mismatchCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-rose-50 p-2 border border-rose-200">
                    <div className="text-base font-bold text-rose-700">
                      {verifiedRetracted}
                    </div>
                    <div className="text-[10px] font-medium text-rose-800">
                      {tr.retractedCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 border border-slate-200">
                    <div className="text-base font-bold text-slate-700">
                      {verifiedUnverified}
                    </div>
                    <div className="text-[10px] font-medium text-slate-600">
                      {tr.unverifiedCount}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={onRunVerifyRefs}
                disabled={verifyingRefs || manuscript.referencesRaw.length === 0}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-academic-teal px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 transition"
              >
                {verifyingRefs && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {tr.verifyRefsBtn}
              </button>
              {verifiedRefs.length > 0 && (
                <button
                  onClick={() => setShowRefsTable((s) => !s)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-slate-50"
                >
                  {showRefsTable
                    ? lang === 'ar'
                      ? 'إخفاء'
                      : 'Hide'
                    : lang === 'ar'
                      ? 'عرض الجدول'
                      : 'Inspect'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Expandable Live CrossRef/OpenAlex Table */}
      {showRefsTable && verifiedRefs.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm overflow-x-auto">
          <table className="w-full text-xs border-collapse" dir="ltr">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-ink-700">
                <th className="p-2.5">#</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5">Source</th>
                <th className="p-2.5">Matched Title / Journal</th>
                <th className="p-2.5">Year</th>
                <th className="p-2.5">DOI</th>
                <th className="p-2.5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {verifiedRefs.map((ref) => (
                <tr key={ref.index} className="hover:bg-slate-50/70">
                  <td className="p-2.5 font-mono text-ink-500">{ref.index}</td>
                  <td className="p-2.5">
                    {ref.status === 'verified' && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                        VERIFIED
                      </span>
                    )}
                    {ref.status === 'mismatch' && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                        MISMATCH
                      </span>
                    )}
                    {ref.status === 'retracted' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-800">
                        <ShieldAlert className="h-3 w-3" /> RETRACTED
                      </span>
                    )}
                    {ref.status === 'unverified' && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                        UNVERIFIED
                      </span>
                    )}
                  </td>
                  <td className="p-2.5 font-medium">{ref.source}</td>
                  <td className="p-2.5 max-w-xs">
                    <div className="font-medium text-ink-900 line-clamp-2">
                      {ref.matchedTitle || ref.extractedTitle}
                    </div>
                    {ref.matchedJournal && (
                      <div className="text-[11px] text-ink-500">
                        {ref.matchedJournal}
                      </div>
                    )}
                  </td>
                  <td className="p-2.5 font-mono">
                    {ref.matchedYear || ref.extractedYear || '—'}
                  </td>
                  <td className="p-2.5 font-mono">
                    {ref.matchedDoi ? (
                      <a
                        href={`https://doi.org/${ref.matchedDoi}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-academic-cobalt hover:underline"
                      >
                        {ref.matchedDoi.slice(0, 22)}...
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="p-2.5 text-ink-600 max-w-xs">{ref.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
