import { VerifiedReference } from '../types/audit';

function extractDoi(refText: string): string {
  const m = refText.match(/\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)\b/);
  return m ? m[1].replace(/[.,;)\]]+$/, '') : '';
}

function extractYear(refText: string): string {
  const m = refText.match(/\b(19[5-9]\d|20[0-2]\d)\b/);
  return m ? m[1] : '';
}

function extractCandidateTitle(refText: string): string {
  // Remove leading number [1] or 1.
  let cleaned = refText.replace(/^\s*(?:\[\d+\]|\d+\.)\s*/, '');
  // Remove DOI or URL tails
  cleaned = cleaned.replace(/https?:\/\/\S+/gi, '').replace(/doi:\s*\S+/gi, '');
  // Often title is between quotes or after year/authors
  const quoted = cleaned.match(/[“"]([^”"]{15,240})[”"]/);
  if (quoted) return quoted[1].trim();

  const segments = cleaned
    .split(/\.\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);
  // Usually the longest non-author segment is the article title
  if (segments.length >= 2) {
    return segments[1].slice(0, 180);
  }
  return cleaned.slice(0, 160);
}

function titleSimilarity(a: string, b: string): number {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3);
  const setA = new Set(norm(a));
  const setB = new Set(norm(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let overlap = 0;
  for (const w of setA) {
    if (setB.has(w)) overlap++;
  }
  return overlap / Math.max(Math.min(setA.size, setB.size), 1);
}

async function verifySingleReference(
  rawText: string,
  index: number
): Promise<VerifiedReference> {
  const extractedDoi = extractDoi(rawText);
  const extractedYear = extractYear(rawText);
  const extractedTitle = extractCandidateTitle(rawText);

  try {
    // 1. If DOI is present, verify directly against CrossRef + OpenAlex (for retraction status!)
    if (extractedDoi) {
      const [crRes, oaRes] = await Promise.allSettled([
        fetch(
          `https://api.crossref.org/works/${encodeURIComponent(extractedDoi)}`
        ),
        fetch(
          `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(extractedDoi)}`
        ),
      ]);

      let matchedTitle = '';
      let matchedJournal = '';
      let matchedYear = '';
      let citationCount: number | undefined;
      let isRetracted = false;
      let source: VerifiedReference['source'] = 'None';

      if (crRes.status === 'fulfilled' && crRes.value.ok) {
        const data = await crRes.value.json();
        const msg = data.message;
        matchedTitle = Array.isArray(msg?.title) ? msg.title[0] : '';
        matchedJournal = Array.isArray(msg?.['container-title'])
          ? msg['container-title'][0]
          : '';
        const dateParts =
          msg?.published?.['date-parts']?.[0] ||
          msg?.issued?.['date-parts']?.[0];
        matchedYear = dateParts?.[0] ? String(dateParts[0]) : '';
        citationCount = msg?.['is-referenced-by-count'];
        source = 'CrossRef';
      }

      if (oaRes.status === 'fulfilled' && oaRes.value.ok) {
        const oa = await oaRes.value.json();
        isRetracted = Boolean(oa?.is_retracted);
        if (!matchedTitle && oa?.title) matchedTitle = oa.title;
        if (!matchedYear && oa?.publication_year)
          matchedYear = String(oa.publication_year);
        if (!matchedJournal && oa?.primary_location?.source?.display_name)
          matchedJournal = oa.primary_location.source.display_name;
        if (citationCount === undefined && typeof oa?.cited_by_count === 'number')
          citationCount = oa.cited_by_count;
        if (source === 'None') source = 'OpenAlex';
      }

      if (source !== 'None') {
        if (isRetracted) {
          return {
            index,
            rawText,
            extractedTitle,
            extractedYear,
            extractedDoi,
            status: 'retracted',
            matchedTitle,
            matchedDoi: extractedDoi,
            matchedJournal,
            matchedYear,
            citationCount,
            isRetracted: true,
            source,
            notes: 'CRITICAL: Paper is flagged as RETRACTED in OpenAlex!',
          };
        }

        const yearMismatch =
          extractedYear && matchedYear && extractedYear !== matchedYear;
        const sim = matchedTitle
          ? titleSimilarity(rawText, matchedTitle)
          : 1;

        if (yearMismatch || sim < 0.35) {
          return {
            index,
            rawText,
            extractedTitle,
            extractedYear,
            extractedDoi,
            status: 'mismatch',
            matchedTitle,
            matchedDoi: extractedDoi,
            matchedJournal,
            matchedYear,
            citationCount,
            isRetracted: false,
            source,
            notes: yearMismatch
              ? `Year mismatch: manuscript lists ${extractedYear}, CrossRef/OpenAlex lists ${matchedYear}.`
              : 'DOI resolves to a different title than cited in manuscript.',
          };
        }

        return {
          index,
          rawText,
          extractedTitle,
          extractedYear,
          extractedDoi,
          status: 'verified',
          matchedTitle,
          matchedDoi: extractedDoi,
          matchedJournal,
          matchedYear,
          citationCount,
          isRetracted: false,
          source,
          notes: 'DOI & metadata verified.',
        };
      }
    }

    // 2. Fallback: Search OpenAlex by title/bibliographic string (faster & includes retraction check)
    const query = encodeURIComponent(extractedTitle.slice(0, 140));
    const oaSearch = await fetch(
      `https://api.openalex.org/works?search=${query}&per-page=1`
    );
    if (oaSearch.ok) {
      const json = await oaSearch.json();
      const top = json?.results?.[0];
      if (top) {
        const matchedTitle: string = top.title || '';
        const sim = titleSimilarity(rawText, matchedTitle);
        const matchedYear = top.publication_year
          ? String(top.publication_year)
          : '';
        const matchedDoi = top.doi
          ? String(top.doi).replace(/^https?:\/\/doi\.org\//i, '')
          : '';
        const matchedJournal =
          top.primary_location?.source?.display_name || '';
        const isRetracted = Boolean(top.is_retracted);

        if (sim >= 0.45) {
          if (isRetracted) {
            return {
              index,
              rawText,
              extractedTitle,
              extractedYear,
              extractedDoi,
              status: 'retracted',
              matchedTitle,
              matchedDoi,
              matchedJournal,
              matchedYear,
              citationCount: top.cited_by_count,
              isRetracted: true,
              source: 'OpenAlex',
              notes: 'CRITICAL: Matched work is RETRACTED in OpenAlex!',
            };
          }
          const yearMismatch =
            extractedYear && matchedYear && extractedYear !== matchedYear;
          return {
            index,
            rawText,
            extractedTitle,
            extractedYear,
            extractedDoi,
            status: yearMismatch ? 'mismatch' : 'verified',
            matchedTitle,
            matchedDoi,
            matchedJournal,
            matchedYear,
            citationCount: top.cited_by_count,
            isRetracted: false,
            source: 'OpenAlex',
            notes: yearMismatch
              ? `Matched by title; year mismatch (manuscript ${extractedYear} vs OpenAlex ${matchedYear}). Missing DOI in manuscript.`
              : extractedDoi
                ? 'Verified via OpenAlex.'
                : 'Verified via OpenAlex (consider adding DOI to manuscript).',
          };
        }
      }
    }

    return {
      index,
      rawText,
      extractedTitle,
      extractedYear,
      extractedDoi,
      status: 'unverified',
      source: 'None',
      notes: 'Could not verify automatically via CrossRef or OpenAlex — check manually.',
    };
  } catch {
    return {
      index,
      rawText,
      extractedTitle,
      extractedYear,
      extractedDoi,
      status: 'unverified',
      source: 'None',
      notes: 'Network or API lookup timeout.',
    };
  }
}

export async function verifyReferencesBatch(
  references: string[],
  maxCount: number,
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<VerifiedReference[]> {
  const slice = references.slice(0, maxCount);
  const results: VerifiedReference[] = [];
  const batchSize = 3; // Polite concurrency for CrossRef & OpenAlex

  for (let i = 0; i < slice.length; i += batchSize) {
    if (signal?.aborted) break;
    const chunk = slice.slice(i, i + batchSize);
    const chunkResults = await Promise.all(
      chunk.map((ref, idx) => verifySingleReference(ref, i + idx + 1))
    );
    results.push(...chunkResults);
    onProgress(Math.min(i + batchSize, slice.length), slice.length);
    // Small polite delay
    await new Promise((r) => setTimeout(r, 150));
  }

  return results;
}
