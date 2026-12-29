import JSZip from 'jszip';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import { ParsedManuscript, ParsedTable } from '../types/audit';

// Configure PDF.js worker via reliable CDN matching installed version
pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.worker.min.mjs';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Extracts tables and OMML equations directly from Word's word/document.xml
 * so numeric columns and mathematical symbols are preserved cleanly.
 */
async function extractDocxXmlStructures(
  arrayBuffer: ArrayBuffer
): Promise<{ tables: ParsedTable[]; equations: string[] }> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) return { tables: [], equations: [] };

  const xmlStr = await docXmlFile.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');

  // Extract tables
  const tables: ParsedTable[] = [];
  const tblNodes = xmlDoc.getElementsByTagName('w:tbl');
  for (let tIdx = 0; tIdx < tblNodes.length; tIdx++) {
    const tbl = tblNodes[tIdx];
    const rows: string[][] = [];
    const trNodes = tbl.getElementsByTagName('w:tr');
    for (let rIdx = 0; rIdx < trNodes.length; rIdx++) {
      const cells: string[] = [];
      const tcNodes = trNodes[rIdx].getElementsByTagName('w:tc');
      for (let cIdx = 0; cIdx < tcNodes.length; cIdx++) {
        const textNodes = tcNodes[cIdx].getElementsByTagName('w:t');
        let cellText = '';
        for (let k = 0; k < textNodes.length; k++) {
          cellText += textNodes[k].textContent || '';
        }
        cells.push(cellText.replace(/\s+/g, ' ').trim());
      }
      if (cells.some((c) => c.length > 0)) {
        rows.push(cells);
      }
    }
    if (rows.length > 0) {
      tables.push({ index: tIdx + 1, rows });
    }
  }

  // Extract OMML equations (m:oMath)
  const equations: string[] = [];
  const mathNodes = xmlDoc.getElementsByTagName('m:oMath');
  for (let mIdx = 0; mIdx < mathNodes.length; mIdx++) {
    const mTexts = mathNodes[mIdx].getElementsByTagName('m:t');
    let eq = '';
    for (let k = 0; k < mTexts.length; k++) {
      eq += mTexts[k].textContent || '';
    }
    const cleaned = eq.replace(/\s+/g, ' ').trim();
    if (cleaned.length >= 2) {
      equations.push(cleaned);
    }
  }

  return { tables, equations };
}

/**
 * Splits out the Reference / Bibliography section into individual reference entries.
 */
export function extractReferenceEntries(fullText: string): string[] {
  const refHeaderRegex =
    /\n\s*(?:\d+\.?\s*)?(?:REFERENCES|References|BIBLIOGRAPHY|Bibliography)\s*\n/g;
  let lastMatchIndex = -1;
  let match: RegExpExecArray | null;
  while ((match = refHeaderRegex.exec(fullText)) !== null) {
    lastMatchIndex = match.index + match[0].length;
  }

  if (lastMatchIndex === -1) return [];

  let refSection = fullText.slice(lastMatchIndex);
  // Stop if an Appendix or Supplementary section follows references
  const stopMatch = refSection.match(
    /\n\s*(?:Appendix|APPENDIX|Supplementary Material|SUPPLEMENTARY|CRediT|Declaration of Competing)\b/
  );
  if (stopMatch && stopMatch.index && stopMatch.index > 300) {
    refSection = refSection.slice(0, stopMatch.index);
  }

  // Try numbered references [1] or 1.
  const numberedSplit = refSection
    .split(/\n(?=\s*(?:\[\d+\]|\d+\.\s+[A-Z]))/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length > 25);

  if (numberedSplit.length >= 5) {
    return numberedSplit;
  }

  // Fallback: line-by-line references (Harvard / APA)
  return refSection
    .split(/\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length > 35 && /\b(19|20)\d{2}\b/.test(s));
}

export async function parseManuscriptFile(file: File): Promise<ParsedManuscript> {
  const ext = file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'docx';
  const arrayBuffer = await file.arrayBuffer();

  if (ext === 'docx') {
    const [mammothRes, xmlStructures] = await Promise.all([
      mammoth.extractRawText({ arrayBuffer }),
      extractDocxXmlStructures(arrayBuffer),
    ]);

    const rawText = mammothRes.value || '';
    const referencesRaw = extractReferenceEntries(rawText);
    const wordCount = rawText.trim() ? rawText.trim().split(/\s+/).length : 0;

    return {
      fileName: file.name,
      fileType: 'docx',
      fileSizeBytes: file.size,
      rawText,
      tables: xmlStructures.tables,
      equations: xmlStructures.equations,
      referencesRaw,
      wordCount,
    };
  } else {
    // PDF dual-mode: extract text via PDF.js AND keep Base64 for Gemini native multimodal PDF reading
    const pdfBase64 = arrayBufferToBase64(arrayBuffer);
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdfDoc = await loadingTask.promise;
    const pageTexts: string[] = [];

    for (let p = 1; p <= pdfDoc.numPages; p++) {
      const page = await pdfDoc.getPage(p);
      const textContent = await page.getTextContent();
      const pageStr = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ');
      pageTexts.push(`--- PAGE ${p} ---\n${pageStr}`);
    }

    const rawText = pageTexts.join('\n\n');
    const referencesRaw = extractReferenceEntries(rawText);
    const wordCount = rawText.trim() ? rawText.trim().split(/\s+/).length : 0;

    return {
      fileName: file.name,
      fileType: 'pdf',
      fileSizeBytes: file.size,
      rawText,
      tables: [],
      equations: [],
      referencesRaw,
      pdfBase64,
      pageCount: pdfDoc.numPages,
      wordCount,
    };
  }
}
