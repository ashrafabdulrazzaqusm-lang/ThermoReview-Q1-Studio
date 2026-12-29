import React, { useRef } from 'react';
import { Download, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Language, PrismaFlowNumbers } from '../types/audit';
import { t } from '../i18n/translations';

interface Props {
  flow: PrismaFlowNumbers;
  lang: Language;
}

export const PrismaFlowDiagram: React.FC<Props> = ({ flow, lang }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const tr = t(lang);

  const totalDb = flow.databases.reduce((s, d) => s + (d.recordsFound || 0), 0);
  const totalIdentified = totalDb + (flow.registersCount || 0);
  const totalRemovedBefore =
    (flow.duplicatesRemoved || 0) +
    (flow.automationRemoved || 0) +
    (flow.otherRemovedBeforeScreening || 0);
  const expectedScreened = totalIdentified - totalRemovedBefore;
  const expectedSought = expectedScreened - (flow.recordsExcludedTitleAbstract || 0);
  const expectedEligible = expectedSought - (flow.reportsNotRetrieved || 0);
  const totalFtExcluded = flow.fullTextExclusions.reduce((s, e) => s + (e.count || 0), 0);
  const expectedIncluded = expectedEligible - totalFtExcluded;

  const isBalanced =
    expectedScreened === flow.recordsScreenedReported &&
    expectedIncluded === flow.studiesIncludedReported &&
    flow.arithmeticDiscrepancies.length === 0;

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgRef.current);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'PRISMA_2020_Flow_Diagram.svg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-academic-navy">
            PRISMA 2020 Flow Diagram &amp; Arithmetic Audit
          </h3>
          <div className="mt-1 flex items-center gap-2 text-xs">
            {isBalanced ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {lang === 'ar'
                  ? 'الأرقام متطابقة حسابياً 100%'
                  : '100% Arithmetically Reconciled'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 font-medium text-rose-700 border border-rose-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                {lang === 'ar'
                  ? `فجوة حسابية: المتوقع النهائي ${expectedIncluded} مقابل المذكور ${flow.studiesIncludedReported}`
                  : `Arithmetic Discrepancy: Expected Final = ${expectedIncluded} vs Reported = ${flow.studiesIncludedReported}`}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={handleDownloadSvg}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-ink-800 hover:bg-slate-100 transition"
        >
          <Download className="h-3.5 w-3.5" />
          {tr.downloadSvg}
        </button>
      </div>

      <div className="overflow-x-auto" dir="ltr">
        <svg
          ref={svgRef}
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 780 540"
          className="mx-auto w-full max-w-[780px] rounded-lg border border-slate-100 bg-slate-50/40"
        >
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#334155" />
            </marker>
          </defs>

          {/* Phase Sidebars */}
          <rect x="14" y="18" width="32" height="115" rx="6" fill="#0F2544" />
          <text
            x="30"
            y="76"
            fill="#FFFFFF"
            fontSize="11"
            fontWeight="700"
            textAnchor="middle"
            transform="rotate(-90 30 76)"
          >
            IDENTIFICATION
          </text>

          <rect x="14" y="148" width="32" height="275" rx="6" fill="#1D4ED8" />
          <text
            x="30"
            y="286"
            fill="#FFFFFF"
            fontSize="11"
            fontWeight="700"
            textAnchor="middle"
            transform="rotate(-90 30 286)"
          >
            SCREENING
          </text>

          <rect x="14" y="438" width="32" height="82" rx="6" fill="#0F766E" />
          <text
            x="30"
            y="479"
            fill="#FFFFFF"
            fontSize="11"
            fontWeight="700"
            textAnchor="middle"
            transform="rotate(-90 30 479)"
          >
            INCLUDED
          </text>

          {/* Box 1: Identified */}
          <rect x="64" y="18" width="320" height="115" rx="8" fill="#FFFFFF" stroke="#0F2544" strokeWidth="1.5" />
          <text x="78" y="38" fill="#0F2544" fontSize="12" fontWeight="700">
            Records identified from databases (n = {totalIdentified})
          </text>
          {flow.databases.slice(0, 4).map((db, i) => (
            <text key={i} x="82" y={57 + i * 16} fill="#334155" fontSize="11">
              • {db.database}: n = {db.recordsFound}
            </text>
          ))}
          {flow.registersCount > 0 && (
            <text x="82" y="121" fill="#334155" fontSize="11">
              • Registers: n = {flow.registersCount}
            </text>
          )}

          {/* Box 1 Right: Removed before screening */}
          <line x1="384" y1="75" x2="430" y2="75" stroke="#334155" strokeWidth="1.4" markerEnd="url(#arrow)" />
          <rect x="434" y="18" width="328" height="115" rx="8" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.4" />
          <text x="448" y="38" fill="#92400E" fontSize="12" fontWeight="700">
            Records removed before screening (n = {totalRemovedBefore})
          </text>
          <text x="452" y="60" fill="#475569" fontSize="11">
            • Duplicate records removed: n = {flow.duplicatesRemoved}
          </text>
          <text x="452" y="79" fill="#475569" fontSize="11">
            • Marked ineligible by automation: n = {flow.automationRemoved}
          </text>
          <text x="452" y="98" fill="#475569" fontSize="11">
            • Removed for other reasons: n = {flow.otherRemovedBeforeScreening}
          </text>

          {/* Arrow 1 -> 2 */}
          <line x1="224" y1="133" x2="224" y2="148" stroke="#334155" strokeWidth="1.5" markerEnd="url(#arrow)" />

          {/* Box 2: Records Screened */}
          <rect
            x="64"
            y="152"
            width="320"
            height="68"
            rx="8"
            fill="#FFFFFF"
            stroke={expectedScreened === flow.recordsScreenedReported ? '#1D4ED8' : '#DC2626'}
            strokeWidth="1.5"
          />
          <text x="78" y="176" fill="#0F172A" fontSize="12" fontWeight="700">
            Records screened (Reported n = {flow.recordsScreenedReported})
          </text>
          <text x="78" y="198" fill={expectedScreened === flow.recordsScreenedReported ? '#0F766E' : '#DC2626'} fontSize="11" fontWeight="600">
            Recalculated check: n = {expectedScreened}
          </text>

          {/* Box 2 Right: Excluded T/A */}
          <line x1="384" y1="186" x2="430" y2="186" stroke="#334155" strokeWidth="1.4" markerEnd="url(#arrow)" />
          <rect x="434" y="152" width="328" height="68" rx="8" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.3" />
          <text x="448" y="180" fill="#991B1B" fontSize="12" fontWeight="700">
            Records excluded (Title/Abstract)
          </text>
          <text x="448" y="200" fill="#475569" fontSize="11">
            n = {flow.recordsExcludedTitleAbstract}
          </text>

          {/* Arrow 2 -> 3 */}
          <line x1="224" y1="220" x2="224" y2="238" stroke="#334155" strokeWidth="1.5" markerEnd="url(#arrow)" />

          {/* Box 3: Sought for retrieval */}
          <rect x="64" y="242" width="320" height="58" rx="8" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.5" />
          <text x="78" y="266" fill="#0F172A" fontSize="12" fontWeight="700">
            Reports sought for retrieval (n = {flow.reportsSoughtForRetrieval})
          </text>
          <text x="78" y="286" fill="#64748B" fontSize="11">
            Recalculated: n = {expectedSought}
          </text>

          {/* Box 3 Right: Not retrieved */}
          <line x1="384" y1="271" x2="430" y2="271" stroke="#334155" strokeWidth="1.4" markerEnd="url(#arrow)" />
          <rect x="434" y="242" width="328" height="58" rx="8" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.3" />
          <text x="448" y="275" fill="#991B1B" fontSize="12" fontWeight="700">
            Reports not retrieved: n = {flow.reportsNotRetrieved}
          </text>

          {/* Arrow 3 -> 4 */}
          <line x1="224" y1="300" x2="224" y2="318" stroke="#334155" strokeWidth="1.5" markerEnd="url(#arrow)" />

          {/* Box 4: Assessed for eligibility */}
          <rect x="64" y="322" width="320" height="98" rx="8" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.5" />
          <text x="78" y="352" fill="#0F172A" fontSize="12" fontWeight="700">
            Reports assessed for eligibility
          </text>
          <text x="78" y="374" fill="#334155" fontSize="12">
            Reported: n = {flow.reportsAssessedForEligibility}
          </text>
          <text x="78" y="394" fill="#64748B" fontSize="11">
            Recalculated: n = {expectedEligible}
          </text>

          {/* Box 4 Right: Full-text exclusions */}
          <line x1="384" y1="370" x2="430" y2="370" stroke="#334155" strokeWidth="1.4" markerEnd="url(#arrow)" />
          <rect x="434" y="322" width="328" height="98" rx="8" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.3" />
          <text x="448" y="342" fill="#991B1B" fontSize="12" fontWeight="700">
            Full-text reports excluded (Total n = {totalFtExcluded})
          </text>
          {flow.fullTextExclusions.slice(0, 4).map((ex, i) => (
            <text key={i} x="452" y={361 + i * 15} fill="#475569" fontSize="10.5">
              • {ex.reason.slice(0, 42)}: n = {ex.count}
            </text>
          ))}

          {/* Arrow 4 -> 5 */}
          <line x1="224" y1="420" x2="224" y2="438" stroke="#334155" strokeWidth="1.5" markerEnd="url(#arrow)" />

          {/* Box 5: Studies Included */}
          <rect
            x="64"
            y="442"
            width="698"
            height="78"
            rx="8"
            fill="#F0FDFA"
            stroke={expectedIncluded === flow.studiesIncludedReported ? '#0F766E' : '#DC2626'}
            strokeWidth="2"
          />
          <text x="84" y="472" fill="#0F766E" fontSize="14" fontWeight="700">
            Studies included in systematic review: Reported n = {flow.studiesIncludedReported}
          </text>
          <text
            x="84"
            y="496"
            fill={expectedIncluded === flow.studiesIncludedReported ? '#115E59' : '#DC2626'}
            fontSize="12"
            fontWeight="600"
          >
            Independent Recalculation: n = {expectedIncluded} (
            {expectedIncluded === flow.studiesIncludedReported
              ? 'EXACT ARITHMETIC MATCH'
              : `DELTA = ${flow.studiesIncludedReported - expectedIncluded}`}
            )
          </text>
        </svg>
      </div>

      {flow.arithmeticDiscrepancies.length > 0 && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          <p className="font-bold mb-1">Arithmetic Discrepancies Flagged:</p>
          <ul className="list-disc ps-5 space-y-1">
            {flow.arithmeticDiscrepancies.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
