export type Language = 'ar' | 'en';

export type StageKey = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'stage5';

export type StageStatus = 'idle' | 'running' | 'completed' | 'error';

export interface ParsedTable {
  index: number;
  rows: string[][];
}

export interface ParsedManuscript {
  fileName: string;
  fileType: 'docx' | 'pdf';
  fileSizeBytes: number;
  rawText: string;
  tables: ParsedTable[];
  equations: string[];
  referencesRaw: string[];
  pdfBase64?: string;
  pageCount?: number;
  wordCount: number;
}

export interface DeclarationCheck {
  labelEn: string;
  labelAr: string;
  found: boolean;
  snippet?: string;
}

export interface DeterministicPreCheck {
  citationStyle: 'numbered' | 'author-year' | 'mixed' | 'unknown';
  inTextCitationsCount: number;
  referenceListCount: number;
  missingFromRefList: string[];
  uncitedReferences: string[];
  tableCallouts: number[];
  missingTableNumbers: number[];
  figureCallouts: number[];
  missingFigureNumbers: number[];
  dimensionlessNumbersFound: string[];
  siUnitsFound: string[];
  declarations: DeclarationCheck[];
}

export interface VerifiedReference {
  index: number;
  rawText: string;
  extractedTitle: string;
  extractedYear: string;
  extractedDoi: string;
  status: 'verified' | 'mismatch' | 'retracted' | 'unverified';
  matchedTitle?: string;
  matchedDoi?: string;
  matchedJournal?: string;
  matchedYear?: string;
  citationCount?: number;
  isRetracted?: boolean;
  source: 'CrossRef' | 'OpenAlex' | 'None';
  notes: string;
}

// ==========================================
// STAGE 1: PRISMA 2020 & Reproducibility
// ==========================================
export interface PrismaChecklistItem {
  itemNumber: string;
  section: string;
  requirement: string;
  status: 'Compliant' | 'Partial' | 'Missing' | 'Not Applicable';
  verbatimQuote: string;
  locationInManuscript: string;
  gapAndFix: string;
}

export interface PrismaDatabaseCount {
  database: string;
  recordsFound: number;
}

export interface PrismaExclusionReason {
  reason: string;
  count: number;
}

export interface PrismaFlowNumbers {
  databases: PrismaDatabaseCount[];
  registersCount: number;
  duplicatesRemoved: number;
  automationRemoved: number;
  otherRemovedBeforeScreening: number;
  recordsScreenedReported: number;
  recordsExcludedTitleAbstract: number;
  reportsSoughtForRetrieval: number;
  reportsNotRetrieved: number;
  reportsAssessedForEligibility: number;
  fullTextExclusions: PrismaExclusionReason[];
  studiesIncludedReported: number;
  arithmeticDiscrepancies: string[];
}

export interface QualityBiasAuditItem {
  criterion: string;
  status: 'Addressed' | 'Weak' | 'Missing';
  assessment: string;
  recommendation: string;
}

export interface Stage1Result {
  executiveSummary: string;
  searchStrategyAudit: {
    databasesListed: string[];
    booleanStringsStatus: string;
    dateRangeStatus: string;
    inclusionExclusionStatus: string;
    reproducibilityScore: number;
    weaknesses: string[];
  };
  prismaFlow: PrismaFlowNumbers;
  prismaChecklist: PrismaChecklistItem[];
  qualityBiasAudit: QualityBiasAuditItem[];
}

// ==========================================
// STAGE 2: Critical Analysis & Thermal Metrics
// ==========================================
export interface RqAlignmentRow {
  rqId: string;
  researchQuestion: string;
  addressedInResults: 'Fully' | 'Partially' | 'Missing';
  addressedInDiscussion: 'Fully' | 'Partially' | 'Missing';
  addressedInConclusion: 'Fully' | 'Partially' | 'Missing';
  evidenceAndGap: string;
}

export interface DescriptiveFlag {
  section: string;
  issueType: 'Descriptive Listing' | 'Weak Physical Mechanism' | 'Missing Comparative Synthesis';
  excerpt: string;
  criticalRewriteGuidance: string;
}

export interface ThermalMetricRow {
  parameterName: string;
  symbolOrFormula: string;
  reportedValueOrRange: string;
  unit: string;
  recalculatedCheck: string;
  numericBaseline?: number;
  numericComparison?: number;
  verificationStatus: 'Verified' | 'Discrepancy' | 'Unverifiable';
  notes: string;
}

export interface Stage2Result {
  executiveSummary: string;
  discoveredSubDomain: string;
  analyticalFramework: string;
  discoveredEquationsAndMetrics: string[];
  rqAlignmentMatrix: RqAlignmentRow[];
  descriptiveSynthesisFlags: DescriptiveFlag[];
  thermalMetricsAudit: ThermalMetricRow[];
  actionableResearchGaps: string[];
}

// ==========================================
// STAGE 3: Numerical & Technical Audit
// ==========================================
export interface NumericalReconciliationRow {
  metricLabel: string;
  abstractValue: string;
  resultsValue: string;
  conclusionValue: string;
  tableOrFigureValue: string;
  status: 'MATCH' | 'MISMATCH' | 'PARTIAL';
  severity: 'Critical' | 'Moderate' | 'Minor';
  explanation: string;
}

export interface TechnicalFormattingIssue {
  category: 'Table Callout' | 'Figure Callout' | 'SI Units' | 'Nomenclature' | 'Citation';
  location: string;
  issue: string;
  fix: string;
}

export interface CitationCrossCheckRow {
  citationKey: string;
  inTextCount: number;
  inReferenceList: 'Yes' | 'No';
  status: 'OK' | 'Missing in Refs' | 'Uncited in Text';
  notes: string;
}

export interface Stage3Result {
  executiveSummary: string;
  numericalReconciliation: NumericalReconciliationRow[];
  technicalFormattingIssues: TechnicalFormattingIssue[];
  citationsCrossCheck: CitationCrossCheckRow[];
}

// ==========================================
// STAGE 4: Q1 Academic Language & Bibliometrics
// ==========================================
export interface LanguageEditRow {
  location: string;
  issueCategory: 'Grammar' | 'Clarity & Flow' | 'Tense Consistency' | 'Q1 Academic Tone' | 'Thermal Terminology';
  originalText: string;
  polishedQ1Version: string;
  explanation: string;
}

export interface BibliometricReferenceRow {
  refNumber: string;
  firstAuthorYear: string;
  year: number;
  journal: string;
  methodologyType: 'Experimental' | 'Numerical (CFD/FEM)' | 'Analytical' | 'Hybrid' | 'Review' | 'Other';
  metadataStatus: 'Complete' | 'Missing DOI' | 'Incomplete Metadata' | 'Duplicate' | 'Retracted/Flagged';
  issueDetails: string;
}

export interface Stage4Result {
  executiveSummary: string;
  languageQualityScore: number;
  languageEdits: LanguageEditRow[];
  referenceIntegritySummary: string;
  bibliometricTable: BibliometricReferenceRow[];
}

// ==========================================
// STAGE 5: Q1 Peer Reviewer & Readiness Scorecard
// ==========================================
export interface SectionCritiqueRow {
  sectionPath: string;
  scientificRigor: number;
  physicalInsight: number;
  clarity: number;
  strengths: string;
  weaknesses: string;
  requiredRevisions: string;
}

export interface ReviewCommentRow {
  commentId: string;
  severity: 'Major' | 'Minor';
  section: string;
  critique: string;
  requiredAction: string;
  status: 'Open' | 'In Progress' | 'Resolved';
}

export interface ReadinessCriterionRow {
  criterion: string;
  weight: number;
  scoreOutOf10: number;
  justification: string;
}

export interface Stage5Result {
  editorialRecommendation: 'Accept' | 'Minor Revision' | 'Major Revision' | 'Reject';
  decisionRationale: string;
  targetQ1JournalsFit: string[];
  sectionBySectionCritique: SectionCritiqueRow[];
  majorAndMinorComments: ReviewCommentRow[];
  readinessScorecard: ReadinessCriterionRow[];
}

export interface AuditResults {
  stage1?: Stage1Result;
  stage2?: Stage2Result;
  stage3?: Stage3Result;
  stage4?: Stage4Result;
  stage5?: Stage5Result;
}

export interface AppSettings {
  modelId: string;
  customModelId: string;
  manualApiKey: string;
  maxRefsToVerify: number;
  targetJournalHint: string;
}
