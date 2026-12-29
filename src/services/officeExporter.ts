import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import {
  AuditResults,
  Stage1Result,
  Stage2Result,
  Stage3Result,
  Stage4Result,
  Stage5Result,
  StageKey,
  VerifiedReference,
} from '../types/audit';

const NAVY = '0F2544';
const SLATE_BG = 'F1F5F9';
const BORDER_HEX = 'CBD5E1';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ============================================================================
// DOCX HELPERS
// ============================================================================
function h1(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 280, after: 140 },
    children: [
      new TextRun({ text, bold: true, size: 30, color: NAVY, font: 'Calibri' }),
    ],
  });
}

function h2(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 100 },
    children: [
      new TextRun({ text, bold: true, size: 24, color: '1D4ED8', font: 'Calibri' }),
    ],
  });
}

function p(text: string, boldPrefix?: string): Paragraph {
  const children: TextRun[] = [];
  if (boldPrefix) {
    children.push(
      new TextRun({ text: boldPrefix, bold: true, size: 22, font: 'Calibri' })
    );
  }
  children.push(new TextRun({ text: text || '—', size: 22, font: 'Calibri' }));
  return new Paragraph({ spacing: { after: 100 }, children });
}

function makeDocxTable(headers: string[], rows: string[][]): Table {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      (hdr) =>
        new TableCell({
          shading: { type: ShadingType.SOLID, color: NAVY, fill: NAVY },
          margins: { top: 100, bottom: 100, left: 120, right: 120 },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: hdr,
                  bold: true,
                  color: 'FFFFFF',
                  size: 20,
                  font: 'Calibri',
                }),
              ],
            }),
          ],
        })
    ),
  });

  const bodyRows = rows.map(
    (r, rowIdx) =>
      new TableRow({
        children: r.map(
          (val) =>
            new TableCell({
              shading:
                rowIdx % 2 === 1
                  ? { type: ShadingType.SOLID, color: SLATE_BG, fill: SLATE_BG }
                  : undefined,
              margins: { top: 80, bottom: 80, left: 110, right: 110 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: val || '—', size: 19, font: 'Calibri' }),
                  ],
                }),
              ],
            })
        ),
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
      left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
      right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
    },
    rows: [headerRow, ...bodyRows],
  });
}

function buildDocxShell(title: string, subtitle: string, children: (Paragraph | Table)[]): Document {
  return new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: 'THERMOREVIEW Q1 STUDIO — SYSTEMATIC REVIEW AUDIT',
                bold: true,
                size: 18,
                color: '0F766E',
                font: 'Calibri',
              }),
            ],
          }),
          h1(title),
          new Paragraph({
            spacing: { after: 220 },
            children: [
              new TextRun({
                text: subtitle,
                italics: true,
                size: 21,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),
          ...children,
        ],
      },
    ],
  });
}

// ============================================================================
// EXCEL HELPERS
// ============================================================================
function styleHeaderRow(ws: ExcelJS.Worksheet, rowNumber = 1) {
  const row = ws.getRow(rowNumber);
  row.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Calibri' };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2544' } };
  row.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  row.height = 24;
}

function autoWidth(ws: ExcelJS.Worksheet) {
  ws.columns.forEach((col) => {
    let maxLen = 14;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const v = cell.value;
      const str =
        typeof v === 'object' && v !== null && 'formula' in v
          ? String(v.formula)
          : String(v ?? '');
      maxLen = Math.max(maxLen, Math.min(str.length + 4, 48));
    });
    col.width = maxLen;
  });
}

// ============================================================================
// STAGE 1 EXPORTERS
// ============================================================================
export async function buildStage1Docx(data: Stage1Result, manuscriptName: string): Promise<Blob> {
  const doc = buildDocxShell(
    '01 — PRISMA 2020 Methodology & Reproducibility Audit',
    `Manuscript: ${manuscriptName}`,
    [
      h2('Executive Summary'),
      p(data.executiveSummary),
      h2('Search Strategy & Reproducibility Audit'),
      p(data.searchStrategyAudit.databasesListed.join(', '), 'Databases Listed: '),
      p(data.searchStrategyAudit.booleanStringsStatus, 'Boolean Strings: '),
      p(data.searchStrategyAudit.dateRangeStatus, 'Date Range: '),
      p(data.searchStrategyAudit.inclusionExclusionStatus, 'Inclusion/Exclusion Criteria: '),
      p(`${data.searchStrategyAudit.reproducibilityScore} / 10`, 'Reproducibility Score: '),
      ...data.searchStrategyAudit.weaknesses.map((w) => p(`• ${w}`)),
      h2('PRISMA 2020 27-Item Checklist Audit'),
      makeDocxTable(
        ['Item', 'Section', 'Status', 'Verbatim Quote', 'Location', 'Gap & Recommended Fix'],
        data.prismaChecklist.map((c) => [
          c.itemNumber,
          c.section,
          c.status,
          c.verbatimQuote,
          c.locationInManuscript,
          c.gapAndFix,
        ])
      ),
      h2('Thermal Engineering Quality & Risk-of-Bias Audit'),
      makeDocxTable(
        ['Criterion', 'Status', 'Assessment', 'Recommendation'],
        data.qualityBiasAudit.map((q) => [
          q.criterion,
          q.status,
          q.assessment,
          q.recommendation,
        ])
      ),
    ]
  );
  return Packer.toBlob(doc);
}

export async function buildStage1Xlsx(data: Stage1Result): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('PRISMA_Flow_Calculator');

  ws.addRow(['Stage / Database', 'Reported Count', 'Recalculated Formula', 'Status Check', 'Share (%)']);
  styleHeaderRow(ws, 1);

  const dbStart = 2;
  data.prismaFlow.databases.forEach((db) => {
    ws.addRow([db.database, db.recordsFound, '', '', '']);
  });
  const dbEnd = Math.max(dbStart, dbStart + data.prismaFlow.databases.length - 1);

  // Add share formulas for each database
  const totalIdentRowIdx = dbEnd + 2;
  for (let r = dbStart; r <= dbEnd; r++) {
    ws.getCell(`E${r}`).value = {
      formula: `IF(B${totalIdentRowIdx}>0, B${r}/B${totalIdentRowIdx}, 0)`,
    };
    ws.getCell(`E${r}`).numFmt = '0.0%';
  }

  ws.addRow(['Registers', data.prismaFlow.registersCount, '', '', '']);
  const regRow = dbEnd + 1;

  // Total identified
  ws.addRow([
    'TOTAL RECORDS IDENTIFIED',
    { formula: `SUM(B${dbStart}:B${regRow})` },
    { formula: `SUM(B${dbStart}:B${regRow})` },
    'BASE TOTAL',
    1,
  ]);
  ws.getCell(`E${totalIdentRowIdx}`).numFmt = '0.0%';

  ws.addRow(['Duplicates Removed', data.prismaFlow.duplicatesRemoved, '', '', '']);
  const dupRow = totalIdentRowIdx + 1;
  ws.addRow(['Removed by Automation', data.prismaFlow.automationRemoved, '', '', '']);
  const autoRow = dupRow + 1;
  ws.addRow(['Removed for Other Reasons', data.prismaFlow.otherRemovedBeforeScreening, '', '', '']);
  const otherRow = autoRow + 1;

  const screenedRow = otherRow + 1;
  ws.addRow([
    'Records Screened (Title/Abstract)',
    data.prismaFlow.recordsScreenedReported,
    { formula: `B${totalIdentRowIdx}-SUM(B${dupRow}:B${otherRow})` },
    { formula: `IF(B${screenedRow}=C${screenedRow},"RECONCILED","MISMATCH")` },
    '',
  ]);

  const exclTARow = screenedRow + 1;
  ws.addRow(['Excluded at Title/Abstract', data.prismaFlow.recordsExcludedTitleAbstract, '', '', '']);

  const soughtRow = exclTARow + 1;
  ws.addRow([
    'Reports Sought for Retrieval',
    data.prismaFlow.reportsSoughtForRetrieval,
    { formula: `C${screenedRow}-B${exclTARow}` },
    { formula: `IF(B${soughtRow}=C${soughtRow},"RECONCILED","MISMATCH")` },
    '',
  ]);

  const notRetRow = soughtRow + 1;
  ws.addRow(['Reports Not Retrieved', data.prismaFlow.reportsNotRetrieved, '', '', '']);

  const eligRow = notRetRow + 1;
  ws.addRow([
    'Reports Assessed for Eligibility',
    data.prismaFlow.reportsAssessedForEligibility,
    { formula: `C${soughtRow}-B${notRetRow}` },
    { formula: `IF(B${eligRow}=C${eligRow},"RECONCILED","MISMATCH")` },
    '',
  ]);

  const ftStart = eligRow + 1;
  data.prismaFlow.fullTextExclusions.forEach((ex) => {
    ws.addRow([`Full-Text Excluded: ${ex.reason}`, ex.count, '', '', '']);
  });
  const ftEnd = ftStart + data.prismaFlow.fullTextExclusions.length - 1;

  const incRow = (ftEnd >= ftStart ? ftEnd : eligRow) + 1;
  const ftSumExpr = ftEnd >= ftStart ? `SUM(B${ftStart}:B${ftEnd})` : '0';
  ws.addRow([
    'FINAL STUDIES INCLUDED',
    data.prismaFlow.studiesIncludedReported,
    { formula: `C${eligRow}-${ftSumExpr}` },
    { formula: `IF(B${incRow}=C${incRow},"RECONCILED","MISMATCH")` },
    { formula: `IF(B${totalIdentRowIdx}>0, B${incRow}/B${totalIdentRowIdx}, 0)` },
  ]);
  ws.getCell(`E${incRow}`).numFmt = '0.0%';

  autoWidth(ws);

  // Sheet 2: PRISMA 27-Item Checklist Summary with COUNTIF
  const ws2 = wb.addWorksheet('PRISMA_27_Checklist');
  ws2.addRow(['Item #', 'Section', 'Requirement', 'Status', 'Location', 'Verbatim Quote', 'Gap & Fix']);
  styleHeaderRow(ws2, 1);
  data.prismaChecklist.forEach((item) => {
    ws2.addRow([
      item.itemNumber,
      item.section,
      item.requirement,
      item.status,
      item.locationInManuscript,
      item.verbatimQuote,
      item.gapAndFix,
    ]);
  });
  const lastChecklistRow = data.prismaChecklist.length + 1;
  ws2.addRow([]);
  ws2.addRow(['SUMMARY METRICS', 'Count', 'Share']);
  ws2.addRow([
    'Compliant',
    { formula: `COUNTIF(D2:D${lastChecklistRow},"Compliant")` },
    { formula: `B${lastChecklistRow + 3}/COUNTA(D2:D${lastChecklistRow})` },
  ]);
  ws2.addRow([
    'Partial',
    { formula: `COUNTIF(D2:D${lastChecklistRow},"Partial")` },
    { formula: `B${lastChecklistRow + 4}/COUNTA(D2:D${lastChecklistRow})` },
  ]);
  ws2.addRow([
    'Missing',
    { formula: `COUNTIF(D2:D${lastChecklistRow},"Missing")` },
    { formula: `B${lastChecklistRow + 5}/COUNTA(D2:D${lastChecklistRow})` },
  ]);
  autoWidth(ws2);

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

// ============================================================================
// STAGE 2 EXPORTERS
// ============================================================================
export async function buildStage2Docx(data: Stage2Result, manuscriptName: string): Promise<Blob> {
  const doc = buildDocxShell(
    '02 — Critical Analysis, Structural Cohesion & Thermal Metrics Audit',
    `Manuscript: ${manuscriptName}`,
    [
      h2('Executive Summary'),
      p(data.executiveSummary),
      p(data.discoveredSubDomain, 'Discovered Thermal Engineering Sub-Domain: '),
      p(data.analyticalFramework, 'Analytical Framework: '),
      h2('RQ-to-Conclusion Alignment Matrix'),
      makeDocxTable(
        ['RQ ID', 'Research Question', 'Results', 'Discussion', 'Conclusion', 'Evidence & Gap'],
        data.rqAlignmentMatrix.map((r) => [
          r.rqId,
          r.researchQuestion,
          r.addressedInResults,
          r.addressedInDiscussion,
          r.addressedInConclusion,
          r.evidenceAndGap,
        ])
      ),
      h2('Descriptive-vs-Critical Synthesis Flags'),
      makeDocxTable(
        ['Section', 'Issue Type', 'Excerpt', 'Critical Rewrite Guidance'],
        data.descriptiveSynthesisFlags.map((f) => [
          f.section,
          f.issueType,
          f.excerpt,
          f.criticalRewriteGuidance,
        ])
      ),
      h2('Thermal Equations & Quantitative Recalculation'),
      makeDocxTable(
        ['Parameter', 'Formula / Symbol', 'Reported', 'Unit', 'Recalculation', 'Status'],
        data.thermalMetricsAudit.map((m) => [
          m.parameterName,
          m.symbolOrFormula,
          m.reportedValueOrRange,
          m.unit,
          m.recalculatedCheck,
          m.verificationStatus,
        ])
      ),
      h2('Actionable Research Gaps'),
      ...data.actionableResearchGaps.map((g, i) => p(`${i + 1}. ${g}`)),
    ]
  );
  return Packer.toBlob(doc);
}

export async function buildStage2Xlsx(data: Stage2Result): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Thermal_Metrics_Recalc');
  ws.addRow([
    'Parameter',
    'Symbol / Formula',
    'Reported Value/Range',
    'Unit',
    'Numeric Baseline',
    'Numeric Comparison',
    'Calculated Delta (%)',
    'Verification Status',
    'Notes',
  ]);
  styleHeaderRow(ws, 1);

  data.thermalMetricsAudit.forEach((m, idx) => {
    const r = idx + 2;
    ws.addRow([
      m.parameterName,
      m.symbolOrFormula,
      m.reportedValueOrRange,
      m.unit,
      m.numericBaseline ?? '',
      m.numericComparison ?? '',
      { formula: `IF(AND(ISNUMBER(E${r}),ISNUMBER(F${r}),E${r}<>0), (F${r}-E${r})/E${r}, "N/A")` },
      m.verificationStatus,
      m.notes,
    ]);
    ws.getCell(`G${r}`).numFmt = '0.0%';
  });

  const lastRow = Math.max(2, data.thermalMetricsAudit.length + 1);
  ws.addRow([]);
  ws.addRow(['SUMMARY', 'Verified Count', { formula: `COUNTIF(H2:H${lastRow},"Verified")` }]);
  ws.addRow(['SUMMARY', 'Discrepancy Count', { formula: `COUNTIF(H2:H${lastRow},"Discrepancy")` }]);
  ws.addRow(['SUMMARY', 'Average Baseline', { formula: `IF(COUNT(E2:E${lastRow})>0, AVERAGE(E2:E${lastRow}), 0)` }]);

  autoWidth(ws);
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

// ============================================================================
// STAGE 3 EXPORTERS
// ============================================================================
export async function buildStage3Docx(data: Stage3Result, manuscriptName: string): Promise<Blob> {
  const doc = buildDocxShell(
    '03 — Zero-Tolerance Numerical & Technical Audit',
    `Manuscript: ${manuscriptName}`,
    [
      h2('Executive Summary'),
      p(data.executiveSummary),
      h2('Cross-Section Numerical Reconciliation'),
      makeDocxTable(
        ['Metric', 'Abstract', 'Results', 'Conclusion', 'Table/Fig', 'Status', 'Severity'],
        data.numericalReconciliation.map((n) => [
          n.metricLabel,
          n.abstractValue,
          n.resultsValue,
          n.conclusionValue,
          n.tableOrFigureValue,
          n.status,
          n.severity,
        ])
      ),
      h2('Tables, Figures, SI Units & Nomenclature Audit'),
      makeDocxTable(
        ['Category', 'Location', 'Issue', 'Recommended Fix'],
        data.technicalFormattingIssues.map((i) => [
          i.category,
          i.location,
          i.issue,
          i.fix,
        ])
      ),
      h2('Citations Cross-Check'),
      makeDocxTable(
        ['Citation Key', 'In-Text Count', 'In Reference List', 'Status', 'Notes'],
        data.citationsCrossCheck.map((c) => [
          c.citationKey,
          String(c.inTextCount),
          c.inReferenceList,
          c.status,
          c.notes,
        ])
      ),
    ]
  );
  return Packer.toBlob(doc);
}

export async function buildStage3Xlsx(data: Stage3Result): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  const ws1 = wb.addWorksheet('Numerical_Reconciliation');
  ws1.addRow([
    'Metric Label',
    'Abstract',
    'Results',
    'Conclusion',
    'Table / Figure',
    'Formula Match Check (Abstract vs Results)',
    'AI Status',
    'Severity',
    'Explanation',
  ]);
  styleHeaderRow(ws1, 1);

  data.numericalReconciliation.forEach((n, idx) => {
    const r = idx + 2;
    ws1.addRow([
      n.metricLabel,
      n.abstractValue,
      n.resultsValue,
      n.conclusionValue,
      n.tableOrFigureValue,
      { formula: `IF(OR(B${r}="",B${r}="N/A",B${r}="—"),"NOT IN ABSTRACT",IF(B${r}=C${r},"MATCH","MISMATCH"))` },
      n.status,
      n.severity,
      n.explanation,
    ]);
  });
  const last1 = Math.max(2, data.numericalReconciliation.length + 1);
  ws1.addRow([]);
  ws1.addRow(['TOTAL MATCHES', { formula: `COUNTIF(G2:G${last1},"MATCH")` }]);
  ws1.addRow(['TOTAL MISMATCHES', { formula: `COUNTIF(G2:G${last1},"MISMATCH")` }]);
  autoWidth(ws1);

  const ws2 = wb.addWorksheet('Citations_CrossCheck');
  ws2.addRow(['Citation Key', 'In-Text Count', 'In Reference List', 'Formula Check', 'Notes']);
  styleHeaderRow(ws2, 1);
  data.citationsCrossCheck.forEach((c, idx) => {
    const r = idx + 2;
    ws2.addRow([
      c.citationKey,
      c.inTextCount,
      c.inReferenceList,
      { formula: `IF(AND(B${r}>0,C${r}="Yes"),"OK",IF(C${r}="No","MISSING IN REFS","UNCITED"))` },
      c.notes,
    ]);
  });
  autoWidth(ws2);

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

// ============================================================================
// STAGE 4 EXPORTERS
// ============================================================================
export async function buildStage4Docx(data: Stage4Result, manuscriptName: string): Promise<Blob> {
  const doc = buildDocxShell(
    '04 — Q1 Academic Language & Bibliometric Reference Audit',
    `Manuscript: ${manuscriptName}`,
    [
      h2('Executive Summary'),
      p(data.executiveSummary),
      p(`${data.languageQualityScore} / 10`, 'Q1 Language Quality Score: '),
      h2('Side-by-Side Q1 Academic Language Polishing'),
      makeDocxTable(
        ['Location', 'Category', 'Original Text', 'Q1 Polished Version', 'Explanation'],
        data.languageEdits.map((e) => [
          e.location,
          e.issueCategory,
          e.originalText,
          e.polishedQ1Version,
          e.explanation,
        ])
      ),
      h2('Reference Integrity & Bibliometric Audit'),
      p(data.referenceIntegritySummary),
      makeDocxTable(
        ['Ref #', 'Author/Year', 'Year', 'Journal', 'Methodology', 'Status', 'Details'],
        data.bibliometricTable.map((b) => [
          b.refNumber,
          b.firstAuthorYear,
          String(b.year),
          b.journal,
          b.methodologyType,
          b.metadataStatus,
          b.issueDetails,
        ])
      ),
    ]
  );
  return Packer.toBlob(doc);
}

export async function buildStage4Xlsx(
  data: Stage4Result,
  verifiedRefs: VerifiedReference[]
): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Bibliometric_Audit');
  ws.addRow([
    'Ref #',
    'Author/Year',
    'Year',
    'Journal',
    'Methodology Type',
    'Metadata Status',
    'Issue Details',
  ]);
  styleHeaderRow(ws, 1);

  data.bibliometricTable.forEach((b) => {
    ws.addRow([
      b.refNumber,
      b.firstAuthorYear,
      b.year,
      b.journal,
      b.methodologyType,
      b.metadataStatus,
      b.issueDetails,
    ]);
  });
  const lastRow = Math.max(2, data.bibliometricTable.length + 1);
  autoWidth(ws);

  // Sheet 2: Automated Bibliometric Summary with COUNTIF formulas
  const ws2 = wb.addWorksheet('Automated_Stats');
  ws2.addRow(['Methodology Category', 'Count (COUNTIF)', 'Share (%)']);
  styleHeaderRow(ws2, 1);
  const methods = [
    'Experimental',
    'Numerical (CFD/FEM)',
    'Analytical',
    'Hybrid',
    'Review',
    'Other',
  ];
  methods.forEach((m, i) => {
    const r = i + 2;
    ws2.addRow([
      m,
      { formula: `COUNTIF(Bibliometric_Audit!E2:E${lastRow},"${m}")` },
      { formula: `IF(SUM(B2:B7)>0, B${r}/SUM(B2:B7), 0)` },
    ]);
    ws2.getCell(`C${r}`).numFmt = '0.0%';
  });
  ws2.addRow(['TOTAL', { formula: 'SUM(B2:B7)' }, { formula: 'SUM(C2:C7)' }]);
  ws2.getCell('C8').numFmt = '0.0%';
  autoWidth(ws2);

  // Sheet 3: Live CrossRef / OpenAlex Verification Log
  if (verifiedRefs.length > 0) {
    const ws3 = wb.addWorksheet('Live_CrossRef_OpenAlex');
    ws3.addRow([
      'Ref #',
      'Status',
      'Source',
      'Retracted?',
      'Manuscript Year',
      'Verified Year',
      'Matched Journal',
      'Matched DOI',
      'Citations',
      'Notes',
    ]);
    styleHeaderRow(ws3, 1);
    verifiedRefs.forEach((v) => {
      ws3.addRow([
        v.index,
        v.status.toUpperCase(),
        v.source,
        v.isRetracted ? 'YES - RETRACTED' : 'No',
        v.extractedYear,
        v.matchedYear || '',
        v.matchedJournal || '',
        v.matchedDoi || '',
        v.citationCount ?? '',
        v.notes,
      ]);
    });
    autoWidth(ws3);
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

// ============================================================================
// STAGE 5 EXPORTERS
// ============================================================================
export async function buildStage5Docx(data: Stage5Result, manuscriptName: string): Promise<Blob> {
  const doc = buildDocxShell(
    '05 — Formal Q1 Peer Review Report & Readiness Assessment',
    `Manuscript: ${manuscriptName}`,
    [
      h2(`Editorial Recommendation: ${data.editorialRecommendation.toUpperCase()}`),
      p(data.decisionRationale),
      p(data.targetQ1JournalsFit.join(' | '), 'Recommended Q1 Target Journals: '),
      h2('Granular Section-by-Section & Subsection Critique'),
      makeDocxTable(
        ['Section / Subsection', 'Rigor', 'Insight', 'Clarity', 'Strengths', 'Weaknesses & Revisions'],
        data.sectionBySectionCritique.map((s) => [
          s.sectionPath,
          `${s.scientificRigor}/10`,
          `${s.physicalInsight}/10`,
          `${s.clarity}/10`,
          s.strengths,
          `${s.weaknesses}\n→ Action: ${s.requiredRevisions}`,
        ])
      ),
      h2('Major & Minor Reviewer Comments'),
      makeDocxTable(
        ['ID', 'Severity', 'Section', 'Critique', 'Required Action'],
        data.majorAndMinorComments.map((c) => [
          c.commentId,
          c.severity,
          c.section,
          c.critique,
          c.requiredAction,
        ])
      ),
      h2('Q1 Publication Readiness Scorecard'),
      makeDocxTable(
        ['Criterion', 'Weight (%)', 'Score (/10)', 'Justification'],
        data.readinessScorecard.map((r) => [
          r.criterion,
          `${r.weight}%`,
          String(r.scoreOutOf10),
          r.justification,
        ])
      ),
    ]
  );
  return Packer.toBlob(doc);
}

export async function buildStage5Xlsx(data: Stage5Result): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  const ws1 = wb.addWorksheet('Q1_Readiness_Scorecard');
  ws1.addRow(['Core Q1 Criterion', 'Weight (%)', 'Score (1-10)', 'Weighted Contribution', 'Justification']);
  styleHeaderRow(ws1, 1);

  data.readinessScorecard.forEach((c, idx) => {
    const r = idx + 2;
    ws1.addRow([
      c.criterion,
      c.weight,
      c.scoreOutOf10,
      { formula: `(B${r}/100)*C${r}` },
      c.justification,
    ]);
    ws1.getCell(`D${r}`).numFmt = '0.00';
  });

  const lastRow = Math.max(2, data.readinessScorecard.length + 1);
  ws1.addRow([
    'OVERALL WEIGHTED Q1 SCORE (SUMPRODUCT)',
    { formula: `SUM(B2:B${lastRow})` },
    { formula: `AVERAGE(C2:C${lastRow})` },
    { formula: `SUMPRODUCT(B2:B${lastRow},C2:C${lastRow})/SUM(B2:B${lastRow})` },
    `Editorial Recommendation: ${data.editorialRecommendation}`,
  ]);
  ws1.getCell(`C${lastRow + 1}`).numFmt = '0.00';
  ws1.getCell(`D${lastRow + 1}`).numFmt = '0.00';
  autoWidth(ws1);

  const ws2 = wb.addWorksheet('Revision_Action_Tracker');
  ws2.addRow(['Comment ID', 'Severity', 'Section', 'Critique', 'Required Action', 'Status']);
  styleHeaderRow(ws2, 1);
  data.majorAndMinorComments.forEach((c) => {
    ws2.addRow([c.commentId, c.severity, c.section, c.critique, c.requiredAction, c.status]);
  });
  const lastC = Math.max(2, data.majorAndMinorComments.length + 1);
  ws2.addRow([]);
  ws2.addRow(['Major Comments', { formula: `COUNTIF(B2:B${lastC},"Major")` }]);
  ws2.addRow(['Minor Comments', { formula: `COUNTIF(B2:B${lastC},"Minor")` }]);
  ws2.addRow(['Open Items', { formula: `COUNTIF(F2:F${lastC},"Open")` }]);
  autoWidth(ws2);

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

// ============================================================================
// PUBLIC EXPORT DISPATCHERS
// ============================================================================
export async function exportStageWord(
  stage: StageKey,
  results: AuditResults,
  manuscriptName: string
) {
  if (stage === 'stage1' && results.stage1) {
    triggerDownload(await buildStage1Docx(results.stage1, manuscriptName), '01_PRISMA_Methodology_Audit.docx');
  } else if (stage === 'stage2' && results.stage2) {
    triggerDownload(await buildStage2Docx(results.stage2, manuscriptName), '02_Critical_Analysis_Alignment.docx');
  } else if (stage === 'stage3' && results.stage3) {
    triggerDownload(await buildStage3Docx(results.stage3, manuscriptName), '03_Numerical_And_Technical_Audit.docx');
  } else if (stage === 'stage4' && results.stage4) {
    triggerDownload(await buildStage4Docx(results.stage4, manuscriptName), '04_Language_And_Reference_Audit.docx');
  } else if (stage === 'stage5' && results.stage5) {
    triggerDownload(await buildStage5Docx(results.stage5, manuscriptName), '05_Q1_Peer_Review_Report.docx');
  }
}

export async function exportStageExcel(
  stage: StageKey,
  results: AuditResults,
  verifiedRefs: VerifiedReference[]
) {
  if (stage === 'stage1' && results.stage1) {
    triggerDownload(await buildStage1Xlsx(results.stage1), '01_PRISMA_Reproducibility_Calculator.xlsx');
  } else if (stage === 'stage2' && results.stage2) {
    triggerDownload(await buildStage2Xlsx(results.stage2), '02_Thermal_Metrics_Recalculation.xlsx');
  } else if (stage === 'stage3' && results.stage3) {
    triggerDownload(await buildStage3Xlsx(results.stage3), '03_Numbers_And_Citations_Reconciliation.xlsx');
  } else if (stage === 'stage4' && results.stage4) {
    triggerDownload(await buildStage4Xlsx(results.stage4, verifiedRefs), '04_Bibliometric_And_Reference_Check.xlsx');
  } else if (stage === 'stage5' && results.stage5) {
    triggerDownload(await buildStage5Xlsx(results.stage5), '05_Q1_Readiness_Scorecard_And_Tracker.xlsx');
  }
}

export async function exportAllBundleZip(
  results: AuditResults,
  verifiedRefs: VerifiedReference[],
  manuscriptName: string
) {
  const zip = new JSZip();
  if (results.stage1) {
    zip.file('01_PRISMA_Methodology_Audit.docx', await buildStage1Docx(results.stage1, manuscriptName));
    zip.file('01_PRISMA_Reproducibility_Calculator.xlsx', await buildStage1Xlsx(results.stage1));
  }
  if (results.stage2) {
    zip.file('02_Critical_Analysis_Alignment.docx', await buildStage2Docx(results.stage2, manuscriptName));
    zip.file('02_Thermal_Metrics_Recalculation.xlsx', await buildStage2Xlsx(results.stage2));
  }
  if (results.stage3) {
    zip.file('03_Numerical_And_Technical_Audit.docx', await buildStage3Docx(results.stage3, manuscriptName));
    zip.file('03_Numbers_And_Citations_Reconciliation.xlsx', await buildStage3Xlsx(results.stage3));
  }
  if (results.stage4) {
    zip.file('04_Language_And_Reference_Audit.docx', await buildStage4Docx(results.stage4, manuscriptName));
    zip.file('04_Bibliometric_And_Reference_Check.xlsx', await buildStage4Xlsx(results.stage4, verifiedRefs));
  }
  if (results.stage5) {
    zip.file('05_Q1_Peer_Review_Report.docx', await buildStage5Docx(results.stage5, manuscriptName));
    zip.file('05_Q1_Readiness_Scorecard_And_Tracker.xlsx', await buildStage5Xlsx(results.stage5));
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const baseName = manuscriptName.replace(/\.[^.]+$/, '');
  triggerDownload(blob, `${baseName}_Q1_Audit_Bundle.zip`);
}
