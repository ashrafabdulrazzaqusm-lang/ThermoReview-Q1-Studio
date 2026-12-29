import { GoogleGenAI, Type, Schema } from '@google/genai';
import {
  AppSettings,
  AuditResults,
  DeterministicPreCheck,
  ParsedManuscript,
  Stage1Result,
  Stage2Result,
  Stage3Result,
  Stage4Result,
  Stage5Result,
  StageKey,
  VerifiedReference,
} from '../types/audit';

export const AVAILABLE_MODELS = [
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Recommended — Deep Reasoning)' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Fast — High Throughput)' },
  { id: 'gemini-3-pro-preview', label: 'Gemini 3 Pro Preview (Next-Gen)' },
  { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview' },
];

export function resolveApiKey(settings: AppSettings): string {
  const manual = settings.manualApiKey?.trim();
  if (manual) return manual;
  // Injected automatically inside Google AI Studio Build
  const envKey = (process.env.API_KEY as string | undefined)?.trim();
  return envKey || '';
}

export function resolveModelId(settings: AppSettings): string {
  const custom = settings.customModelId?.trim();
  return custom || settings.modelId || 'gemini-2.5-pro';
}

function buildManuscriptContextText(manuscript: ParsedManuscript): string {
  let ctx = `MANUSCRIPT FILENAME: ${manuscript.fileName}\nFORMAT: ${manuscript.fileType.toUpperCase()}\nWORD COUNT: ${manuscript.wordCount}\n\n`;
  ctx += `=== FULL MANUSCRIPT TEXT ===\n${manuscript.rawText.slice(0, 320000)}\n`;

  if (manuscript.tables.length > 0) {
    ctx += `\n=== EXTRACTED DOCX TABLES (${manuscript.tables.length} tables) ===\n`;
    manuscript.tables.slice(0, 40).forEach((tbl) => {
      ctx += `\n[Table #${tbl.index}]\n`;
      tbl.rows.slice(0, 60).forEach((row) => {
        ctx += row.join(' | ') + '\n';
      });
    });
  }

  if (manuscript.equations.length > 0) {
    ctx += `\n=== EXTRACTED WORD OMML EQUATIONS (${manuscript.equations.length}) ===\n`;
    manuscript.equations.slice(0, 120).forEach((eq, idx) => {
      ctx += `Eq(${idx + 1}): ${eq}\n`;
    });
  }

  return ctx;
}

// ============================================================================
// RESPONSE SCHEMAS FOR ALL 5 STAGES
// ============================================================================
const stage1Schema: Schema = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: { type: Type.STRING },
    searchStrategyAudit: {
      type: Type.OBJECT,
      properties: {
        databasesListed: { type: Type.ARRAY, items: { type: Type.STRING } },
        booleanStringsStatus: { type: Type.STRING },
        dateRangeStatus: { type: Type.STRING },
        inclusionExclusionStatus: { type: Type.STRING },
        reproducibilityScore: { type: Type.NUMBER },
        weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'databasesListed',
        'booleanStringsStatus',
        'dateRangeStatus',
        'inclusionExclusionStatus',
        'reproducibilityScore',
        'weaknesses',
      ],
    },
    prismaFlow: {
      type: Type.OBJECT,
      properties: {
        databases: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              database: { type: Type.STRING },
              recordsFound: { type: Type.NUMBER },
            },
            required: ['database', 'recordsFound'],
          },
        },
        registersCount: { type: Type.NUMBER },
        duplicatesRemoved: { type: Type.NUMBER },
        automationRemoved: { type: Type.NUMBER },
        otherRemovedBeforeScreening: { type: Type.NUMBER },
        recordsScreenedReported: { type: Type.NUMBER },
        recordsExcludedTitleAbstract: { type: Type.NUMBER },
        reportsSoughtForRetrieval: { type: Type.NUMBER },
        reportsNotRetrieved: { type: Type.NUMBER },
        reportsAssessedForEligibility: { type: Type.NUMBER },
        fullTextExclusions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              reason: { type: Type.STRING },
              count: { type: Type.NUMBER },
            },
            required: ['reason', 'count'],
          },
        },
        studiesIncludedReported: { type: Type.NUMBER },
        arithmeticDiscrepancies: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'databases',
        'registersCount',
        'duplicatesRemoved',
        'automationRemoved',
        'otherRemovedBeforeScreening',
        'recordsScreenedReported',
        'recordsExcludedTitleAbstract',
        'reportsSoughtForRetrieval',
        'reportsNotRetrieved',
        'reportsAssessedForEligibility',
        'fullTextExclusions',
        'studiesIncludedReported',
        'arithmeticDiscrepancies',
      ],
    },
    prismaChecklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          itemNumber: { type: Type.STRING },
          section: { type: Type.STRING },
          requirement: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['Compliant', 'Partial', 'Missing', 'Not Applicable'],
          },
          verbatimQuote: { type: Type.STRING },
          locationInManuscript: { type: Type.STRING },
          gapAndFix: { type: Type.STRING },
        },
        required: [
          'itemNumber',
          'section',
          'requirement',
          'status',
          'verbatimQuote',
          'locationInManuscript',
          'gapAndFix',
        ],
      },
    },
    qualityBiasAudit: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          criterion: { type: Type.STRING },
          status: { type: Type.STRING, enum: ['Addressed', 'Weak', 'Missing'] },
          assessment: { type: Type.STRING },
          recommendation: { type: Type.STRING },
        },
        required: ['criterion', 'status', 'assessment', 'recommendation'],
      },
    },
  },
  required: [
    'executiveSummary',
    'searchStrategyAudit',
    'prismaFlow',
    'prismaChecklist',
    'qualityBiasAudit',
  ],
};

const stage2Schema: Schema = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: { type: Type.STRING },
    discoveredSubDomain: { type: Type.STRING },
    analyticalFramework: { type: Type.STRING },
    discoveredEquationsAndMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
    rqAlignmentMatrix: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          rqId: { type: Type.STRING },
          researchQuestion: { type: Type.STRING },
          addressedInResults: { type: Type.STRING, enum: ['Fully', 'Partially', 'Missing'] },
          addressedInDiscussion: { type: Type.STRING, enum: ['Fully', 'Partially', 'Missing'] },
          addressedInConclusion: { type: Type.STRING, enum: ['Fully', 'Partially', 'Missing'] },
          evidenceAndGap: { type: Type.STRING },
        },
        required: [
          'rqId',
          'researchQuestion',
          'addressedInResults',
          'addressedInDiscussion',
          'addressedInConclusion',
          'evidenceAndGap',
        ],
      },
    },
    descriptiveSynthesisFlags: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          section: { type: Type.STRING },
          issueType: {
            type: Type.STRING,
            enum: [
              'Descriptive Listing',
              'Weak Physical Mechanism',
              'Missing Comparative Synthesis',
            ],
          },
          excerpt: { type: Type.STRING },
          criticalRewriteGuidance: { type: Type.STRING },
        },
        required: ['section', 'issueType', 'excerpt', 'criticalRewriteGuidance'],
      },
    },
    thermalMetricsAudit: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          parameterName: { type: Type.STRING },
          symbolOrFormula: { type: Type.STRING },
          reportedValueOrRange: { type: Type.STRING },
          unit: { type: Type.STRING },
          recalculatedCheck: { type: Type.STRING },
          numericBaseline: { type: Type.NUMBER },
          numericComparison: { type: Type.NUMBER },
          verificationStatus: {
            type: Type.STRING,
            enum: ['Verified', 'Discrepancy', 'Unverifiable'],
          },
          notes: { type: Type.STRING },
        },
        required: [
          'parameterName',
          'symbolOrFormula',
          'reportedValueOrRange',
          'unit',
          'recalculatedCheck',
          'verificationStatus',
          'notes',
        ],
      },
    },
    actionableResearchGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'executiveSummary',
    'discoveredSubDomain',
    'analyticalFramework',
    'discoveredEquationsAndMetrics',
    'rqAlignmentMatrix',
    'descriptiveSynthesisFlags',
    'thermalMetricsAudit',
    'actionableResearchGaps',
  ],
};

const stage3Schema: Schema = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: { type: Type.STRING },
    numericalReconciliation: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          metricLabel: { type: Type.STRING },
          abstractValue: { type: Type.STRING },
          resultsValue: { type: Type.STRING },
          conclusionValue: { type: Type.STRING },
          tableOrFigureValue: { type: Type.STRING },
          status: { type: Type.STRING, enum: ['MATCH', 'MISMATCH', 'PARTIAL'] },
          severity: { type: Type.STRING, enum: ['Critical', 'Moderate', 'Minor'] },
          explanation: { type: Type.STRING },
        },
        required: [
          'metricLabel',
          'abstractValue',
          'resultsValue',
          'conclusionValue',
          'tableOrFigureValue',
          'status',
          'severity',
          'explanation',
        ],
      },
    },
    technicalFormattingIssues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            enum: ['Table Callout', 'Figure Callout', 'SI Units', 'Nomenclature', 'Citation'],
          },
          location: { type: Type.STRING },
          issue: { type: Type.STRING },
          fix: { type: Type.STRING },
        },
        required: ['category', 'location', 'issue', 'fix'],
      },
    },
    citationsCrossCheck: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          citationKey: { type: Type.STRING },
          inTextCount: { type: Type.NUMBER },
          inReferenceList: { type: Type.STRING, enum: ['Yes', 'No'] },
          status: {
            type: Type.STRING,
            enum: ['OK', 'Missing in Refs', 'Uncited in Text'],
          },
          notes: { type: Type.STRING },
        },
        required: ['citationKey', 'inTextCount', 'inReferenceList', 'status', 'notes'],
      },
    },
  },
  required: [
    'executiveSummary',
    'numericalReconciliation',
    'technicalFormattingIssues',
    'citationsCrossCheck',
  ],
};

const stage4Schema: Schema = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: { type: Type.STRING },
    languageQualityScore: { type: Type.NUMBER },
    languageEdits: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          location: { type: Type.STRING },
          issueCategory: {
            type: Type.STRING,
            enum: [
              'Grammar',
              'Clarity & Flow',
              'Tense Consistency',
              'Q1 Academic Tone',
              'Thermal Terminology',
            ],
          },
          originalText: { type: Type.STRING },
          polishedQ1Version: { type: Type.STRING },
          explanation: { type: Type.STRING },
        },
        required: [
          'location',
          'issueCategory',
          'originalText',
          'polishedQ1Version',
          'explanation',
        ],
      },
    },
    referenceIntegritySummary: { type: Type.STRING },
    bibliometricTable: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          refNumber: { type: Type.STRING },
          firstAuthorYear: { type: Type.STRING },
          year: { type: Type.NUMBER },
          journal: { type: Type.STRING },
          methodologyType: {
            type: Type.STRING,
            enum: [
              'Experimental',
              'Numerical (CFD/FEM)',
              'Analytical',
              'Hybrid',
              'Review',
              'Other',
            ],
          },
          metadataStatus: {
            type: Type.STRING,
            enum: [
              'Complete',
              'Missing DOI',
              'Incomplete Metadata',
              'Duplicate',
              'Retracted/Flagged',
            ],
          },
          issueDetails: { type: Type.STRING },
        },
        required: [
          'refNumber',
          'firstAuthorYear',
          'year',
          'journal',
          'methodologyType',
          'metadataStatus',
          'issueDetails',
        ],
      },
    },
  },
  required: [
    'executiveSummary',
    'languageQualityScore',
    'languageEdits',
    'referenceIntegritySummary',
    'bibliometricTable',
  ],
};

const stage5Schema: Schema = {
  type: Type.OBJECT,
  properties: {
    editorialRecommendation: {
      type: Type.STRING,
      enum: ['Accept', 'Minor Revision', 'Major Revision', 'Reject'],
    },
    decisionRationale: { type: Type.STRING },
    targetQ1JournalsFit: { type: Type.ARRAY, items: { type: Type.STRING } },
    sectionBySectionCritique: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sectionPath: { type: Type.STRING },
          scientificRigor: { type: Type.NUMBER },
          physicalInsight: { type: Type.NUMBER },
          clarity: { type: Type.NUMBER },
          strengths: { type: Type.STRING },
          weaknesses: { type: Type.STRING },
          requiredRevisions: { type: Type.STRING },
        },
        required: [
          'sectionPath',
          'scientificRigor',
          'physicalInsight',
          'clarity',
          'strengths',
          'weaknesses',
          'requiredRevisions',
        ],
      },
    },
    majorAndMinorComments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          commentId: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['Major', 'Minor'] },
          section: { type: Type.STRING },
          critique: { type: Type.STRING },
          requiredAction: { type: Type.STRING },
          status: { type: Type.STRING, enum: ['Open', 'In Progress', 'Resolved'] },
        },
        required: ['commentId', 'severity', 'section', 'critique', 'requiredAction', 'status'],
      },
    },
    readinessScorecard: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          criterion: { type: Type.STRING },
          weight: { type: Type.NUMBER },
          scoreOutOf10: { type: Type.NUMBER },
          justification: { type: Type.STRING },
        },
        required: ['criterion', 'weight', 'scoreOutOf10', 'justification'],
      },
    },
  },
  required: [
    'editorialRecommendation',
    'decisionRationale',
    'targetQ1JournalsFit',
    'sectionBySectionCritique',
    'majorAndMinorComments',
    'readinessScorecard',
  ],
};

// ============================================================================
// PROMPT BUILDERS (Grounded in Thermal_Engineering_Q1_Review_Prompts.docx)
// ============================================================================
function buildPromptForStage(
  stage: StageKey,
  settings: AppSettings,
  precheck: DeterministicPreCheck | null,
  verifiedRefs: VerifiedReference[],
  priorResults: AuditResults
): { prompt: string; schema: Schema } {
  const journalTarget =
    settings.targetJournalHint?.trim() ||
    'top-tier Q1 Thermal Engineering journals (such as International Journal of Heat and Mass Transfer, Applied Thermal Engineering, or Renewable and Sustainable Energy Reviews)';

  if (stage === 'stage1') {
    return {
      schema: stage1Schema,
      prompt: `Act as an expert methodologist specializing in Systematic Reviews in Thermal Engineering. Audit the attached manuscript strictly against PRISMA 2020 guidelines (all 27 numbered items) and Q1 reproducibility standards for ${journalTarget}.

Perform the following tasks with zero hallucination (cite verbatim quotes and exact section locations from the manuscript; if an item is absent, explicitly mark it Missing and quote nothing):
1. Audit Search Strategy & Reproducibility: Verify databases, exact Boolean strings, date ranges, inclusion/exclusion criteria, and quality/risk-of-bias assessment methods (e.g., experimental uncertainty analysis, CFD grid/mesh independence, turbulence model validation).
2. Recalculate PRISMA Numbers: Extract all record counts from database searches, registers, duplicates removed, automation/other removals, title/abstract screening, reports sought/not retrieved, full-text exclusions (with reasons and counts), and final included studies. Check if the arithmetic adds up without a single missing or extra paper, and list every arithmetic discrepancy found.
3. Audit all 27 PRISMA 2020 checklist items (Items 1 through 27) systematically with status (Compliant/Partial/Missing/Not Applicable), verbatimQuote, locationInManuscript, and exact text recommendation to fix each gap.
4. Audit Quality/Risk-of-Bias criteria specific to Thermal Engineering systematic reviews.

Return strictly valid JSON matching the required schema.`,
    };
  }

  if (stage === 'stage2') {
    return {
      schema: stage2Schema,
      prompt: `Act as a senior professor in Thermal Engineering and Heat Transfer. Analyze the attached manuscript for internal structural cohesion, analytical depth, and mathematical/analytical reproducibility targeting ${journalTarget}.

Perform the following tasks:
1. Autonomous Topic & Methodology Discovery: Automatically identify the exact thermal engineering sub-domain, analytical framework, and all mathematical equations, dimensionless parameters, or performance metrics actually used in the manuscript—without assuming predefined formulas.
2. Cross-Section Alignment & Critical Synthesis: Verify that every Research Question (RQ) or objective in the Introduction is fully answered in the Results, Discussion, and Conclusion. Flag specific paragraphs that merely summarize studies descriptively ("Author A did X, Author B did Y") instead of synthesizing physical mechanisms and comparative trends, providing concrete critical rewrite guidance.
3. Reproducibility & Recalculation Audit: Extract all key equations, statistical analyses, and quantitative comparisons reported in the manuscript's synthesis, and recalculate them independently to verify physical, mathematical, and logical accuracy. Provide numericBaseline and numericComparison where applicable so Excel recalculation formulas can verify ratios/deltas.
4. Formulate high-impact, actionable research gaps grounded in the manuscript's findings.

Return strictly valid JSON matching the required schema.`,
    };
  }

  if (stage === 'stage3') {
    const precheckSummary = precheck
      ? `\n\nDETERMINISTIC LOCAL PRE-CHECK FINDINGS (100% exact regex/XML scan — incorporate and verify these):\n${JSON.stringify(
          {
            citationStyle: precheck.citationStyle,
            inTextCitationsCount: precheck.inTextCitationsCount,
            referenceListCount: precheck.referenceListCount,
            missingFromRefList: precheck.missingFromRefList.slice(0, 40),
            uncitedReferences: precheck.uncitedReferences.slice(0, 40),
            tableCallouts: precheck.tableCallouts,
            missingTableNumbers: precheck.missingTableNumbers,
            figureCallouts: precheck.figureCallouts,
            missingFigureNumbers: precheck.missingFigureNumbers,
            dimensionlessNumbersFound: precheck.dimensionlessNumbersFound,
            siUnitsFound: precheck.siUnitsFound,
          },
          null,
          2
        )}`
      : '';

    return {
      schema: stage3Schema,
      prompt: `Act as a Technical Copyeditor and Quantitative Auditor for ${journalTarget}. Perform a zero-tolerance numerical reconciliation and structural audit across the entire manuscript.

Perform the following tasks:
1. Cross-Section Numerical & Percentage Reconciliation: Extract EVERY important number, sample size, included study count, percentage, temperature/pressure/Reynolds range, enhancement percentage, and statistical figure mentioned across the Abstract, Introduction, Results, Discussion, Conclusion, Tables, and Figure captions. Cross-match them side-by-side to identify ANY discrepancy (e.g., a percentage or study count in the Abstract that differs from the Results or a Table).
2. Tables, Figures & Nomenclature Audit: Verify sequential callouts of all Tables and Figures in the text, unified SI units, and consistent definition of symbols and dimensionless numbers.
3. Citations Cross-Check: Match in-text citations against the final Reference List to identify missing or uncited references.${precheckSummary}

Return strictly valid JSON matching the required schema.`,
    };
  }

  if (stage === 'stage4') {
    const liveRefSummary =
      verifiedRefs.length > 0
        ? `\n\nLIVE CROSSREF + OPENALEX VERIFICATION DATA (${verifiedRefs.length} references verified live against external databases — trust this ground-truth data for DOI/Year/Retraction status):\n${JSON.stringify(
            verifiedRefs.map((r) => ({
              idx: r.index,
              status: r.status,
              extractedYear: r.extractedYear,
              matchedYear: r.matchedYear,
              matchedJournal: r.matchedJournal,
              matchedDoi: r.matchedDoi,
              isRetracted: r.isRetracted,
              notes: r.notes,
            })),
            null,
            2
          )}`
        : '';

    return {
      schema: stage4Schema,
      prompt: `Act as a native English academic editor specializing in mechanical and thermal engineering, and a bibliometric data auditor for ${journalTarget}.

Perform the following tasks:
1. Q1 Academic Language Polish: Identify grammatical errors, awkward phrasing, tense inconsistencies, and convoluted sentences across the manuscript (provide at least 12–20 concrete, high-impact edits if issues exist). Provide high-impact Q1 academic rewrites while preserving exact thermal engineering terminology, with clear explanations.
2. Bibliometric & Reference Integrity Audit: Scan the Reference List for missing metadata (DOI, volume, pages, year), duplicates, retracted papers, or inaccurate citations. Build a clean bibliometric table classifying the reviewed/cited references by year, journal, methodology type (Experimental / Numerical (CFD/FEM) / Analytical / Hybrid / Review / Other), and metadataStatus so automated Excel COUNTIF formulas can verify all bibliometric charts in the paper.${liveRefSummary}

Return strictly valid JSON matching the required schema.`,
    };
  }

  // Stage 5: Cumulative Q1 Peer Reviewer receiving digest of Stages 1-4
  const cumulativeDigest = {
    stage1Summary: priorResults.stage1
      ? {
          reproducibilityScore: priorResults.stage1.searchStrategyAudit.reproducibilityScore,
          arithmeticDiscrepancies: priorResults.stage1.prismaFlow.arithmeticDiscrepancies,
          missingPrismaItems: priorResults.stage1.prismaChecklist
            .filter((i) => i.status === 'Missing' || i.status === 'Partial')
            .map((i) => `Item ${i.itemNumber} (${i.status}): ${i.requirement}`),
        }
      : 'Not run yet',
    stage2Summary: priorResults.stage2
      ? {
          subDomain: priorResults.stage2.discoveredSubDomain,
          incompleteRQs: priorResults.stage2.rqAlignmentMatrix.filter(
            (r) =>
              r.addressedInResults !== 'Fully' ||
              r.addressedInConclusion !== 'Fully'
          ),
          descriptiveFlagsCount: priorResults.stage2.descriptiveSynthesisFlags.length,
          metricDiscrepancies: priorResults.stage2.thermalMetricsAudit.filter(
            (m) => m.verificationStatus === 'Discrepancy'
          ),
        }
      : 'Not run yet',
    stage3Summary: priorResults.stage3
      ? {
          numericalMismatches: priorResults.stage3.numericalReconciliation.filter(
            (n) => n.status !== 'MATCH'
          ),
          formattingIssuesCount: priorResults.stage3.technicalFormattingIssues.length,
        }
      : 'Not run yet',
    stage4Summary: priorResults.stage4
      ? {
          languageQualityScore: priorResults.stage4.languageQualityScore,
          referenceIntegritySummary: priorResults.stage4.referenceIntegritySummary,
        }
      : 'Not run yet',
  };

  return {
    schema: stage5Schema,
    prompt: `Act as a strict, constructive Peer Reviewer for ${journalTarget}. Evaluate the attached manuscript with Q1 editorial rigor.

CUMULATIVE FINDINGS FROM PREVIOUS AUDIT STAGES (incorporate these verified methodological, analytical, numerical, and reference flaws into your peer review so the entire report is 100% consistent):
${JSON.stringify(cumulativeDigest, null, 2)}

Perform the following tasks:
1. Granular Section-by-Section & Subsection-by-Subsection Review: Evaluate EVERY major section and subsection sequentially (Title, Abstract, Introduction, every Methodology subsection, every Results/Discussion subsection, Limitations, Conclusions) for scientificRigor (1-10), physicalInsight (1-10), clarity (1-10), strengths, weaknesses, and requiredRevisions.
2. Major & Minor Comments: Categorize all required revisions into Major Comments (critical flaws that block Q1 acceptance, e.g., M1, M2...) and Minor Comments (localized improvements, e.g., m1, m2...), with status set to "Open".
3. Q1 Readiness Scorecard: Score the manuscript across EXACTLY 8 core Q1 criteria (1 to 10 scale) with weights summing to 100 (e.g., Novelty & Q1 Scope Fit, PRISMA 2020 & Reproducibility, Physical Insight & Critical Synthesis, Mathematical/Numerical Integrity, Figures/Tables/Nomenclature Quality, Reference & Bibliometric Integrity, Q1 Academic English & Structure, Actionable Research Roadmap).
4. Provide a formal Editorial Recommendation (Accept / Minor Revision / Major Revision / Reject), clear rationale, and 3-5 suitable Q1 Thermal Engineering target journals.

Return strictly valid JSON matching the required schema.`,
  };
}

export async function runAuditStage<T>(
  stage: StageKey,
  manuscript: ParsedManuscript,
  settings: AppSettings,
  precheck: DeterministicPreCheck | null,
  verifiedRefs: VerifiedReference[],
  priorResults: AuditResults
): Promise<T> {
  const apiKey = resolveApiKey(settings);
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }

  const modelId = resolveModelId(settings);
  const ai = new GoogleGenAI({ apiKey });
  const { prompt, schema } = buildPromptForStage(
    stage,
    settings,
    precheck,
    verifiedRefs,
    priorResults
  );

  // Build multimodal contents: native PDF inlineData for PDFs + extracted text; full XML-enhanced text for DOCX
  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (manuscript.fileType === 'pdf' && manuscript.pdfBase64) {
    parts.push({
      inlineData: {
        mimeType: 'application/pdf',
        data: manuscript.pdfBase64,
      },
    });
    parts.push({
      text: `Attached is the full PDF manuscript (${manuscript.fileName}, ${manuscript.pageCount || '?'} pages). Visually inspect all tables, equations, charts, and PRISMA diagrams in the PDF.\n\n${prompt}`,
    });
  } else {
    parts.push({
      text: `${buildManuscriptContextText(manuscript)}\n\n${prompt}`,
    });
  }

  const response = await ai.models.generateContent({
    model: modelId,
    contents: [{ role: 'user', parts }],
    config: {
      responseMimeType: 'application/json',
      responseSchema: schema,
      temperature: 0.15,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Empty response received from Gemini.');
  }

  return JSON.parse(text) as T;
}

export type StageResultMap = {
  stage1: Stage1Result;
  stage2: Stage2Result;
  stage3: Stage3Result;
  stage4: Stage4Result;
  stage5: Stage5Result;
};
