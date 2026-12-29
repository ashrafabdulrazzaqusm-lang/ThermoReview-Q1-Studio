import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Award,
  Flame,
  BookOpenCheck,
  Sparkles,
} from 'lucide-react';
import {
  Language,
  Stage1Result,
  Stage2Result,
  Stage3Result,
  Stage4Result,
  Stage5Result,
} from '../types/audit';
import { PrismaFlowDiagram } from './PrismaFlowDiagram';

function Badge({
  text,
  tone,
}: {
  text: string;
  tone: 'emerald' | 'amber' | 'rose' | 'blue' | 'slate';
}) {
  const styles = {
    emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    rose: 'bg-rose-50 text-rose-800 border-rose-200',
    blue: 'bg-blue-50 text-blue-800 border-blue-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${styles[tone]}`}
    >
      {text}
    </span>
  );
}

// ============================================================================
// STAGE 1 VIEW
// ============================================================================
export const Stage1View: React.FC<{ data: Stage1Result; lang: Language }> = ({
  data,
  lang,
}) => {
  const compliant = data.prismaChecklist.filter((i) => i.status === 'Compliant').length;
  const partial = data.prismaChecklist.filter((i) => i.status === 'Partial').length;
  const missing = data.prismaChecklist.filter((i) => i.status === 'Missing').length;

  return (
    <div className="space-y-6">
      {/* Executive Summary & KPI Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 mb-4">
          <div className="rounded-xl bg-academic-navy p-3.5 text-white">
            <div className="text-[11px] text-sky-200">Reproducibility Score</div>
            <div className="mt-1 text-2xl font-bold">
              {data.searchStrategyAudit.reproducibilityScore}
              <span className="text-sm font-normal text-sky-200">/10</span>
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
            <div className="text-[11px] font-medium text-emerald-700">PRISMA Compliant</div>
            <div className="mt-1 text-2xl font-bold text-emerald-900">{compliant}</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
            <div className="text-[11px] font-medium text-amber-700">PRISMA Partial</div>
            <div className="mt-1 text-2xl font-bold text-amber-900">{partial}</div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5">
            <div className="text-[11px] font-medium text-rose-700">PRISMA Missing</div>
            <div className="mt-1 text-2xl font-bold text-rose-900">{missing}</div>
          </div>
        </div>
        <p className="text-sm leading-relaxed text-ink-800" dir="ltr">
          {data.executiveSummary}
        </p>
      </div>

      {/* Interactive PRISMA 2020 SVG Flow Diagram */}
      <PrismaFlowDiagram flow={data.prismaFlow} lang={lang} />

      {/* 27-Item PRISMA Checklist Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <h3 className="mb-3 text-base font-bold text-academic-navy">
          PRISMA 2020 27-Item Checklist Audit (with Verbatim Quotes)
        </h3>
        <table className="w-full text-xs border-collapse" dir="ltr">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-ink-700">
              <th className="p-2.5">Item</th>
              <th className="p-2.5">Section &amp; Requirement</th>
              <th className="p-2.5">Status</th>
              <th className="p-2.5">Verbatim Quote &amp; Location</th>
              <th className="p-2.5">Gap &amp; Fix Recommendation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.prismaChecklist.map((item, idx) => (
              <tr key={idx} className="align-top hover:bg-slate-50/70">
                <td className="p-2.5 font-mono font-bold text-academic-navy">
                  #{item.itemNumber}
                </td>
                <td className="p-2.5 max-w-[220px]">
                  <div className="font-semibold text-ink-900">{item.section}</div>
                  <div className="text-ink-600 mt-0.5">{item.requirement}</div>
                </td>
                <td className="p-2.5">
                  <Badge
                    text={item.status}
                    tone={
                      item.status === 'Compliant'
                        ? 'emerald'
                        : item.status === 'Partial'
                          ? 'amber'
                          : item.status === 'Missing'
                            ? 'rose'
                            : 'slate'
                    }
                  />
                </td>
                <td className="p-2.5 max-w-[240px]">
                  {item.verbatimQuote ? (
                    <blockquote className="border-l-2 border-slate-300 pl-2 italic text-ink-700">
                      “{item.verbatimQuote}”
                    </blockquote>
                  ) : (
                    <span className="text-ink-400">No quote found</span>
                  )}
                  <div className="mt-1 text-[11px] font-medium text-academic-cobalt">
                    {item.locationInManuscript}
                  </div>
                </td>
                <td className="p-2.5 max-w-[260px] text-ink-700">{item.gapAndFix}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Quality & Risk of Bias */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-base font-bold text-academic-navy">
          Thermal Engineering Quality &amp; Risk-of-Bias Assessment
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2" dir="ltr">
          {data.qualityBiasAudit.map((q, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-ink-900">{q.criterion}</span>
                <Badge
                  text={q.status}
                  tone={
                    q.status === 'Addressed'
                      ? 'emerald'
                      : q.status === 'Weak'
                        ? 'amber'
                        : 'rose'
                  }
                />
              </div>
              <p className="mt-2 text-xs text-ink-700">{q.assessment}</p>
              <p className="mt-2 text-xs font-medium text-academic-teal">
                → {q.recommendation}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// STAGE 2 VIEW
// ============================================================================
export const Stage2View: React.FC<{ data: Stage2Result }> = ({ data }) => (
  <div className="space-y-6" dir="ltr">
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-1 text-xs font-bold text-orange-800 border border-orange-200">
          <Flame className="h-3.5 w-3.5" />
          Sub-Domain: {data.discoveredSubDomain}
        </span>
        <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-ink-700">
          Framework: {data.analyticalFramework}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-ink-800">{data.executiveSummary}</p>
      {data.discoveredEquationsAndMetrics.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {data.discoveredEquationsAndMetrics.map((m, i) => (
            <span
              key={i}
              className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] text-academic-cobalt border border-blue-100"
            >
              {m}
            </span>
          ))}
        </div>
      )}
    </div>

    {/* RQ Alignment Matrix */}
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
      <h3 className="mb-3 text-base font-bold text-academic-navy">
        Research Question (RQ) → Conclusion Alignment Matrix
      </h3>
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-ink-700">
            <th className="p-2.5">RQ</th>
            <th className="p-2.5">Question</th>
            <th className="p-2.5">Results</th>
            <th className="p-2.5">Discussion</th>
            <th className="p-2.5">Conclusion</th>
            <th className="p-2.5">Evidence &amp; Gap</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.rqAlignmentMatrix.map((r, i) => (
            <tr key={i} className="align-top">
              <td className="p-2.5 font-mono font-bold text-academic-navy">{r.rqId}</td>
              <td className="p-2.5 max-w-xs font-medium text-ink-900">
                {r.researchQuestion}
              </td>
              <td className="p-2.5">
                <Badge
                  text={r.addressedInResults}
                  tone={
                    r.addressedInResults === 'Fully'
                      ? 'emerald'
                      : r.addressedInResults === 'Partially'
                        ? 'amber'
                        : 'rose'
                  }
                />
              </td>
              <td className="p-2.5">
                <Badge
                  text={r.addressedInDiscussion}
                  tone={
                    r.addressedInDiscussion === 'Fully'
                      ? 'emerald'
                      : r.addressedInDiscussion === 'Partially'
                        ? 'amber'
                        : 'rose'
                  }
                />
              </td>
              <td className="p-2.5">
                <Badge
                  text={r.addressedInConclusion}
                  tone={
                    r.addressedInConclusion === 'Fully'
                      ? 'emerald'
                      : r.addressedInConclusion === 'Partially'
                        ? 'amber'
                        : 'rose'
                  }
                />
              </td>
              <td className="p-2.5 text-ink-700 max-w-xs">{r.evidenceAndGap}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    {/* Thermal Metrics Recalculation */}
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
      <h3 className="mb-3 text-base font-bold text-academic-navy">
        Thermal Equations &amp; Quantitative Recalculation Audit
      </h3>
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-ink-700">
            <th className="p-2.5">Parameter</th>
            <th className="p-2.5">Formula / Symbol</th>
            <th className="p-2.5">Reported</th>
            <th className="p-2.5">Unit</th>
            <th className="p-2.5">Recalculated Check</th>
            <th className="p-2.5">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.thermalMetricsAudit.map((m, i) => (
            <tr key={i} className="align-top">
              <td className="p-2.5 font-semibold text-ink-900">{m.parameterName}</td>
              <td className="p-2.5 font-mono text-academic-cobalt">{m.symbolOrFormula}</td>
              <td className="p-2.5 font-mono">{m.reportedValueOrRange}</td>
              <td className="p-2.5 font-mono text-ink-600">{m.unit}</td>
              <td className="p-2.5 text-ink-700 max-w-xs">{m.recalculatedCheck}</td>
              <td className="p-2.5">
                <Badge
                  text={m.verificationStatus}
                  tone={
                    m.verificationStatus === 'Verified'
                      ? 'emerald'
                      : m.verificationStatus === 'Discrepancy'
                        ? 'rose'
                        : 'amber'
                  }
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    {/* Descriptive vs Critical Flags */}
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-3 text-base font-bold text-academic-navy">
        Descriptive-vs-Critical Synthesis Flags
      </h3>
      <div className="space-y-3">
        {data.descriptiveSynthesisFlags.map((f, i) => (
          <div key={i} className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-academic-navy">{f.section}</span>
              <Badge text={f.issueType} tone="amber" />
            </div>
            <p className="mt-2 text-xs italic text-ink-700">“{f.excerpt}”</p>
            <p className="mt-2 text-xs font-medium text-academic-teal">
              → Q1 Synthesis Upgrade: {f.criticalRewriteGuidance}
            </p>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// ============================================================================
// STAGE 3 VIEW
// ============================================================================
export const Stage3View: React.FC<{ data: Stage3Result }> = ({ data }) => {
  const mismatches = data.numericalReconciliation.filter((n) => n.status !== 'MATCH').length;
  return (
    <div className="space-y-6" dir="ltr">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-academic-navy">
            Zero-Tolerance Numerical Reconciliation Summary
          </h3>
          <Badge
            text={`${mismatches} Discrepancies Flagged`}
            tone={mismatches === 0 ? 'emerald' : 'rose'}
          />
        </div>
        <p className="text-sm text-ink-800">{data.executiveSummary}</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <h3 className="mb-3 text-base font-bold text-academic-navy">
          Cross-Section Numerical &amp; Percentage Matrix
        </h3>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-ink-700">
              <th className="p-2.5">Metric</th>
              <th className="p-2.5">Abstract</th>
              <th className="p-2.5">Results</th>
              <th className="p-2.5">Conclusion</th>
              <th className="p-2.5">Table / Fig</th>
              <th className="p-2.5">Status</th>
              <th className="p-2.5">Explanation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.numericalReconciliation.map((n, i) => (
              <tr
                key={i}
                className={n.status === 'MISMATCH' ? 'bg-rose-50/40' : ''}
              >
                <td className="p-2.5 font-semibold text-ink-900">{n.metricLabel}</td>
                <td className="p-2.5 font-mono">{n.abstractValue}</td>
                <td className="p-2.5 font-mono">{n.resultsValue}</td>
                <td className="p-2.5 font-mono">{n.conclusionValue}</td>
                <td className="p-2.5 font-mono">{n.tableOrFigureValue}</td>
                <td className="p-2.5">
                  <Badge
                    text={n.status}
                    tone={
                      n.status === 'MATCH'
                        ? 'emerald'
                        : n.status === 'MISMATCH'
                          ? 'rose'
                          : 'amber'
                    }
                  />
                </td>
                <td className="p-2.5 text-ink-700 max-w-xs">{n.explanation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Technical Formatting & Nomenclature */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-base font-bold text-academic-navy">
          Tables, Figures, SI Units &amp; Nomenclature Issues
        </h3>
        <div className="space-y-2.5">
          {data.technicalFormattingIssues.map((issue, i) => (
            <div
              key={i}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge text={issue.category} tone="blue" />
                  <span className="font-bold text-ink-900">{issue.location}</span>
                </div>
                <p className="mt-1 text-ink-700">{issue.issue}</p>
              </div>
              <div className="text-academic-teal font-medium sm:text-right max-w-sm">
                Fix: {issue.fix}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// STAGE 4 VIEW
// ============================================================================
export const Stage4View: React.FC<{ data: Stage4Result }> = ({ data }) => (
  <div className="space-y-6" dir="ltr">
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
      <div className="max-w-3xl">
        <h3 className="text-base font-bold text-academic-navy flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-academic-cobalt" />
          Q1 Academic Language &amp; Bibliometric Audit
        </h3>
        <p className="mt-1.5 text-sm text-ink-800">{data.executiveSummary}</p>
      </div>
      <div className="rounded-xl bg-academic-navy px-5 py-3 text-center text-white">
        <div className="text-[11px] text-sky-200">Language Score</div>
        <div className="text-2xl font-bold">{data.languageQualityScore}/10</div>
      </div>
    </div>

    {/* Side-by-Side Academic Diff */}
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-3 text-base font-bold text-academic-navy">
        Side-by-Side Q1 Academic Language Polishing
      </h3>
      <div className="space-y-4">
        {data.languageEdits.map((e, i) => (
          <div key={i} className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2 border-b border-slate-200">
              <span className="text-xs font-bold text-ink-800">{e.location}</span>
              <Badge text={e.issueCategory} tone="blue" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 text-xs">
              <div className="p-3.5 bg-rose-50/30">
                <div className="font-bold text-rose-800 mb-1">Original Text</div>
                <p className="text-ink-800 leading-relaxed">{e.originalText}</p>
              </div>
              <div className="p-3.5 bg-emerald-50/30">
                <div className="font-bold text-emerald-800 mb-1">Q1 Polished Version</div>
                <p className="text-ink-900 font-medium leading-relaxed">
                  {e.polishedQ1Version}
                </p>
              </div>
            </div>
            <div className="bg-white px-4 py-2 text-[11px] text-ink-600 border-t border-slate-100">
              <strong>Editorial Rationale:</strong> {e.explanation}
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* Bibliometric Table */}
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
      <h3 className="mb-1 text-base font-bold text-academic-navy">
        Bibliometric &amp; Reference Metadata Table
      </h3>
      <p className="mb-3 text-xs text-ink-600">{data.referenceIntegritySummary}</p>
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-ink-700">
            <th className="p-2.5">Ref #</th>
            <th className="p-2.5">Author / Year</th>
            <th className="p-2.5">Journal</th>
            <th className="p-2.5">Methodology</th>
            <th className="p-2.5">Metadata Status</th>
            <th className="p-2.5">Details</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.bibliometricTable.map((b, i) => (
            <tr key={i}>
              <td className="p-2.5 font-mono font-bold">{b.refNumber}</td>
              <td className="p-2.5 font-medium">
                {b.firstAuthorYear} ({b.year})
              </td>
              <td className="p-2.5 text-ink-700">{b.journal}</td>
              <td className="p-2.5">
                <Badge text={b.methodologyType} tone="slate" />
              </td>
              <td className="p-2.5">
                <Badge
                  text={b.metadataStatus}
                  tone={
                    b.metadataStatus === 'Complete'
                      ? 'emerald'
                      : b.metadataStatus === 'Retracted/Flagged'
                        ? 'rose'
                        : 'amber'
                  }
                />
              </td>
              <td className="p-2.5 text-ink-600 max-w-xs">{b.issueDetails}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

// ============================================================================
// STAGE 5 VIEW
// ============================================================================
export const Stage5View: React.FC<{ data: Stage5Result }> = ({ data }) => {
  const totalWeight = data.readinessScorecard.reduce((s, r) => s + r.weight, 0) || 100;
  const weightedScore =
    data.readinessScorecard.reduce((s, r) => s + r.weight * r.scoreOutOf10, 0) /
    totalWeight;

  const recColor =
    data.editorialRecommendation === 'Accept'
      ? 'bg-emerald-700'
      : data.editorialRecommendation === 'Minor Revision'
        ? 'bg-teal-700'
        : data.editorialRecommendation === 'Major Revision'
          ? 'bg-amber-700'
          : 'bg-rose-700';

  return (
    <div className="space-y-6" dir="ltr">
      {/* Editorial Decision Banner */}
      <div className={`rounded-2xl ${recColor} p-6 text-white shadow-md`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/80">
              <Award className="h-4 w-4" /> Formal Q1 Editorial Recommendation
            </div>
            <h2 className="mt-1 font-serif text-3xl font-bold">
              {data.editorialRecommendation}
            </h2>
            <p className="mt-2 max-w-3xl text-sm text-white/90 leading-relaxed">
              {data.decisionRationale}
            </p>
          </div>
          <div className="rounded-2xl bg-white/15 px-6 py-4 text-center backdrop-blur-sm border border-white/20">
            <div className="text-xs font-semibold uppercase text-white/80">
              Weighted Q1 Readiness
            </div>
            <div className="mt-1 text-4xl font-bold">
              {weightedScore.toFixed(2)}
              <span className="text-base font-normal text-white/75">/10</span>
            </div>
          </div>
        </div>
        {data.targetQ1JournalsFit.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/20 pt-3 text-xs">
            <span className="font-semibold text-white/80">Suggested Q1 Fit:</span>
            {data.targetQ1JournalsFit.map((j, i) => (
              <span
                key={i}
                className="rounded-full bg-white/20 px-3 py-0.5 font-medium"
              >
                {j}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 8-Criteria Weighted Q1 Scorecard */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-base font-bold text-academic-navy flex items-center gap-2">
          <BookOpenCheck className="h-4 w-4 text-academic-teal" />
          8-Criteria Q1 Publication Readiness Scorecard
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {data.readinessScorecard.map((c, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-3.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-ink-900">{c.criterion}</span>
                <span className="font-mono text-academic-navy">
                  {c.scoreOutOf10}/10 <span className="text-ink-400">({c.weight}%)</span>
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${
                    c.scoreOutOf10 >= 8
                      ? 'bg-emerald-600'
                      : c.scoreOutOf10 >= 6
                        ? 'bg-amber-500'
                        : 'bg-rose-600'
                  }`}
                  style={{ width: `${Math.min(100, c.scoreOutOf10 * 10)}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-ink-600">{c.justification}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Granular Section-by-Section & Subsection Critique */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-base font-bold text-academic-navy">
          Granular Section-by-Section &amp; Subsection Critique
        </h3>
        <div className="space-y-3">
          {data.sectionBySectionCritique.map((s, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-academic-navy">{s.sectionPath}</h4>
                <div className="flex gap-2 text-[11px] font-mono">
                  <span className="rounded bg-slate-100 px-2 py-0.5">
                    Rigor: <strong>{s.scientificRigor}/10</strong>
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5">
                    Insight: <strong>{s.physicalInsight}/10</strong>
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5">
                    Clarity: <strong>{s.clarity}/10</strong>
                  </span>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                <div className="rounded-lg bg-emerald-50/50 p-2.5 border border-emerald-100">
                  <div className="font-bold text-emerald-800 mb-1 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Strengths
                  </div>
                  <p className="text-ink-700">{s.strengths}</p>
                </div>
                <div className="rounded-lg bg-rose-50/50 p-2.5 border border-rose-100">
                  <div className="font-bold text-rose-800 mb-1 flex items-center gap-1">
                    <XCircle className="h-3.5 w-3.5" /> Weaknesses
                  </div>
                  <p className="text-ink-700">{s.weaknesses}</p>
                </div>
                <div className="rounded-lg bg-blue-50/50 p-2.5 border border-blue-100">
                  <div className="font-bold text-blue-900 mb-1 flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" /> Required Revisions
                  </div>
                  <p className="text-ink-700">{s.requiredRevisions}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Major & Minor Comments Revision Tracker */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <h3 className="mb-3 text-base font-bold text-academic-navy">
          Major &amp; Minor Reviewer Comments (Revision Action Tracker)
        </h3>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-ink-700">
              <th className="p-2.5">ID</th>
              <th className="p-2.5">Severity</th>
              <th className="p-2.5">Section</th>
              <th className="p-2.5">Reviewer Critique</th>
              <th className="p-2.5">Required Author Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.majorAndMinorComments.map((c, i) => (
              <tr key={i} className="align-top">
                <td className="p-2.5 font-mono font-bold text-academic-navy">
                  {c.commentId}
                </td>
                <td className="p-2.5">
                  <Badge
                    text={c.severity}
                    tone={c.severity === 'Major' ? 'rose' : 'amber'}
                  />
                </td>
                <td className="p-2.5 font-semibold text-ink-800">{c.section}</td>
                <td className="p-2.5 text-ink-700 max-w-sm">{c.critique}</td>
                <td className="p-2.5 font-medium text-academic-teal max-w-sm">
                  {c.requiredAction}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
