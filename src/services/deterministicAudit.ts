import {
  DeclarationCheck,
  DeterministicPreCheck,
  ParsedManuscript,
} from '../types/audit';

function expandNumberedCitationToken(token: string): number[] {
  const nums: number[] = [];
  const parts = token.split(/[,;]/);
  for (const part of parts) {
    const cleaned = part.trim();
    const rangeMatch = cleaned.match(/^(\d+)\s*[-–—]\s*(\d+)$/);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      if (end >= start && end - start <= 50) {
        for (let n = start; n <= end; n++) nums.push(n);
      }
    } else if (/^\d+$/.test(cleaned)) {
      nums.push(parseInt(cleaned, 10));
    }
  }
  return nums;
}

function findSequenceGaps(nums: number[]): number[] {
  if (nums.length === 0) return [];
  const unique = Array.from(new Set(nums)).sort((a, b) => a - b);
  const max = unique[unique.length - 1];
  const gaps: number[] = [];
  for (let i = 1; i <= max; i++) {
    if (!unique.includes(i)) gaps.push(i);
  }
  return gaps;
}

/**
 * Deterministic, zero-hallucination local pre-check inspired by Penelope.ai.
 * Runs instantly in the browser before calling Gemini.
 */
export function runDeterministicPreCheck(
  manuscript: ParsedManuscript
): DeterministicPreCheck {
  const text = manuscript.rawText;

  // Separate body text from reference section so we don't count ref list numbers as in-text citations
  const refHeaderMatch = text.match(
    /\n\s*(?:\d+\.?\s*)?(?:REFERENCES|References|BIBLIOGRAPHY|Bibliography)\s*\n/
  );
  const bodyText =
    refHeaderMatch && refHeaderMatch.index
      ? text.slice(0, refHeaderMatch.index)
      : text;

  // 1. Detect numbered citations [1], [2, 3], [4-7]
  const numberedSet = new Set<number>();
  const bracketRegex = /\[(\d+(?:\s*[-–—,;\s]\s*\d+)*)\]/g;
  let m: RegExpExecArray | null;
  while ((m = bracketRegex.exec(bodyText)) !== null) {
    for (const num of expandNumberedCitationToken(m[1])) {
      if (num > 0 && num < 1000) numberedSet.add(num);
    }
  }

  // Detect author-year citations (Smith et al., 2023)
  const authorYearMatches =
    bodyText.match(/\([A-Z][A-Za-z\-]+(?:\s+(?:et\s+al\.|&\s+[A-Z][A-Za-z\-]+))?,\s*(?:19|20)\d{2}[a-z]?\)/g) ||
    [];

  let citationStyle: DeterministicPreCheck['citationStyle'] = 'unknown';
  if (numberedSet.size >= 5 && authorYearMatches.length < 5) {
    citationStyle = 'numbered';
  } else if (authorYearMatches.length >= 5 && numberedSet.size < 5) {
    citationStyle = 'author-year';
  } else if (numberedSet.size >= 5 && authorYearMatches.length >= 5) {
    citationStyle = 'mixed';
  }

  const refCount = manuscript.referencesRaw.length;
  const missingFromRefList: string[] = [];
  const uncitedReferences: string[] = [];

  if (citationStyle === 'numbered' || citationStyle === 'mixed') {
    const citedArr = Array.from(numberedSet).sort((a, b) => a - b);
    for (const n of citedArr) {
      if (refCount > 0 && n > refCount) {
        missingFromRefList.push(`[${n}]`);
      }
    }
    for (let i = 1; i <= refCount; i++) {
      if (!numberedSet.has(i)) {
        uncitedReferences.push(`[${i}]`);
      }
    }
  }

  // 2. Tables & Figures sequential callouts
  const tableNums: number[] = [];
  const tableRegex = /\bTables?\s+(\d+)\b/gi;
  while ((m = tableRegex.exec(bodyText)) !== null) {
    const n = parseInt(m[1], 10);
    if (n > 0 && n < 100) tableNums.push(n);
  }
  const tableCallouts = Array.from(new Set(tableNums)).sort((a, b) => a - b);
  const missingTableNumbers = findSequenceGaps(tableCallouts);

  const figNums: number[] = [];
  const figRegex = /\b(?:Fig\.|Figs\.|Figure|Figures)\s*(\d+)\b/gi;
  while ((m = figRegex.exec(bodyText)) !== null) {
    const n = parseInt(m[1], 10);
    if (n > 0 && n < 200) figNums.push(n);
  }
  const figureCallouts = Array.from(new Set(figNums)).sort((a, b) => a - b);
  const missingFigureNumbers = findSequenceGaps(figureCallouts);

  // 3. Thermal Engineering Dimensionless Numbers & SI Units
  const dimensionlessCandidates = [
    { label: 'Nu (Nusselt)', regex: /\b(?:Nu|Nusselt)\b/ },
    { label: 'Re (Reynolds)', regex: /\b(?:Re|Reynolds)\b/ },
    { label: 'Pr (Prandtl)', regex: /\b(?:Pr|Prandtl)\b/ },
    { label: 'Ra (Rayleigh)', regex: /\b(?:Ra|Rayleigh)\b/ },
    { label: 'Gr (Grashof)', regex: /\b(?:Gr|Grashof)\b/ },
    { label: 'PEC (Performance Evaluation Criterion)', regex: /\bPEC\b/ },
    { label: 'COP (Coefficient of Performance)', regex: /\bCOP\b/ },
    { label: 'Be (Bejan)', regex: /\b(?:Be|Bejan)\b/ },
    { label: 'Bi (Biot)', regex: /\b(?:Bi|Biot)\b/ },
    { label: 'St (Stanton)', regex: /\b(?:St|Stanton)\b/ },
    { label: 'f (Friction Factor)', regex: /\bfriction factor\b/i },
  ];
  const dimensionlessNumbersFound = dimensionlessCandidates
    .filter((c) => c.regex.test(bodyText))
    .map((c) => c.label);

  const siUnitCandidates = [
    { label: 'W/m·K', regex: /W\/m[·\.\s]?K|W\s*m-1\s*K-1/i },
    { label: 'W/m²·K', regex: /W\/m2[·\.\s]?K|W\/m²[·\.\s]?K/i },
    { label: 'K / °C', regex: /\b\d+(?:\.\d+)?\s*(?:°C|K)\b/ },
    { label: 'Pa / kPa / MPa', regex: /\b\d+(?:\.\d+)?\s*(?:Pa|kPa|MPa|bar)\b/ },
    { label: 'kJ/kg', regex: /kJ\/kg|J\/kg/i },
    { label: 'kg/s', regex: /kg\/s|m3\/s/i },
  ];
  const siUnitsFound = siUnitCandidates
    .filter((u) => u.regex.test(bodyText))
    .map((u) => u.label);

  // 4. Q1 Journal Administrative Declarations (Penelope.ai style)
  const declarationPatterns: Array<{
    labelEn: string;
    labelAr: string;
    regex: RegExp;
  }> = [
    {
      labelEn: 'PRISMA 2020 Compliance / Registration',
      labelAr: 'التصريح بمعيار PRISMA 2020 أو التسجيل',
      regex: /\b(?:PRISMA|PROSPERO|OSF|INPLASY)\b/i,
    },
    {
      labelEn: 'Declaration of Competing / Conflict of Interest',
      labelAr: 'إقرار تضارب المصالح (Competing Interests)',
      regex: /\b(?:competing\s+interest|conflict\s+of\s+interest|financial\s+interest)\b/i,
    },
    {
      labelEn: 'Funding Statement',
      labelAr: 'بيان التمويل (Funding Statement)',
      regex: /\b(?:funding|funded\s+by|grant\s+number|financial\s+support|no\s+funding)\b/i,
    },
    {
      labelEn: 'Data Availability Statement',
      labelAr: 'بيان إتاحة البيانات (Data Availability)',
      regex: /\b(?:data\s+availability|data\s+will\s+be\s+made\s+available|supplementary\s+data)\b/i,
    },
    {
      labelEn: 'CRediT Author Contributions',
      labelAr: 'مساهمات المؤلفين (CRediT)',
      regex: /\b(?:CRediT|author\s+contribution|conceptualization.*methodology)\b/i,
    },
  ];

  const declarations: DeclarationCheck[] = declarationPatterns.map((d) => {
    const match = text.match(d.regex);
    return {
      labelEn: d.labelEn,
      labelAr: d.labelAr,
      found: Boolean(match),
      snippet: match ? match[0] : undefined,
    };
  });

  return {
    citationStyle,
    inTextCitationsCount:
      citationStyle === 'author-year'
        ? authorYearMatches.length
        : numberedSet.size,
    referenceListCount: refCount,
    missingFromRefList,
    uncitedReferences,
    tableCallouts,
    missingTableNumbers,
    figureCallouts,
    missingFigureNumbers,
    dimensionlessNumbersFound,
    siUnitsFound,
    declarations,
  };
}
