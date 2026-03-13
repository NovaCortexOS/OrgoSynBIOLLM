/**
 * SEC EDGAR AUTONOMOUS GATHERER
 *
 * Fetches recent SEC filings (8-K, 10-K, 10-Q) via the free EDGAR EFTS API
 * and feeds them through the gastric ingestion pipeline. Runs on the organism
 * heartbeat every 30 minutes. No API key required.
 *
 * Filing path: EDGAR EFTS -> parse -> dedup -> fetch text -> gastric digest
 *              -> basin creation -> Hebbian update -> bridge emit
 */

import { knowledgeDigester } from '../learning/ingest/gastric-broth';
import type { DigestRequest } from '../learning/ingest/gastric-broth';

const EDGAR_EFTS_URL = 'https://efts.sec.gov/LATEST/search-index';
const USER_AGENT = 'BioLLM/1.0 (organism@biollm.dev)';
const TRACKED_FORMS = ['8-K', '10-K', '10-Q'];
const MAX_FILING_TEXT_CHARS = 10_000;
const MAX_FILINGS_PER_BATCH = 5;
const FETCH_DELAY_MS = 1_000;
const MAX_SEEN_ACCESSIONS = 5_000;

interface EdgarFiling {
  accessionNo: string;
  companyName: string;
  cik: string;
  formType: string;
  filedAt: string;
  documentUrl: string;
}

interface GathererStats {
  totalFetched: number;
  totalIngested: number;
  totalErrors: number;
  lastRunAt: number | null;
  lastRunFilings: number;
  seenAccessions: number;
}

const seenAccessions = new Set<string>();
let stats: GathererStats = {
  totalFetched: 0,
  totalIngested: 0,
  totalErrors: 0,
  lastRunAt: null,
  lastRunFilings: 0,
  seenAccessions: 0,
};

function todayDateString(): string {
  const d = new Date();
  return d.toISOString().split('T')[0];
}

function pruneSeenSet(): void {
  if (seenAccessions.size > MAX_SEEN_ACCESSIONS) {
    const arr = Array.from(seenAccessions);
    const toRemove = arr.slice(0, arr.length - MAX_SEEN_ACCESSIONS);
    for (const acc of toRemove) seenAccessions.delete(acc);
  }
}

/**
 * Fetch recent filings from EDGAR EFTS search API.
 * Returns parsed filing metadata for tracked form types.
 */
async function fetchRecentFilings(): Promise<EdgarFiling[]> {
  const today = todayDateString();
  const params = new URLSearchParams({
    q: '*',
    dateRange: 'custom',
    startdt: today,
    enddt: today,
    forms: TRACKED_FORMS.join(','),
  });

  const url = `${EDGAR_EFTS_URL}?${params.toString()}`;

  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`EDGAR EFTS returned ${response.status}: ${response.statusText}`);
  }

  const data = await response.json() as any;
  const hits = data?.hits?.hits ?? [];

  const filings: EdgarFiling[] = [];
  for (const hit of hits) {
    const src = hit._source ?? {};
    const accessionNo = src.file_num ?? src.accession_no ?? hit._id ?? '';
    if (!accessionNo) continue;

    const formType = src.form_type ?? src.file_type ?? '';
    if (!TRACKED_FORMS.includes(formType)) continue;

    filings.push({
      accessionNo: accessionNo.replace(/-/g, ''),
      companyName: src.entity_name ?? src.display_names?.[0] ?? 'Unknown',
      cik: String(src.entity_id ?? src.ciks?.[0] ?? ''),
      formType,
      filedAt: src.file_date ?? src.period_of_report ?? today,
      documentUrl: src.file_url ?? '',
    });
  }

  return filings;
}

/**
 * Fetch the first MAX_FILING_TEXT_CHARS of a filing's full text.
 * Truncation is intentional -- the gastric system chunks internally.
 */
async function fetchFilingText(filing: EdgarFiling): Promise<string | null> {
  if (!filing.documentUrl) return null;

  try {
    const response = await fetch(filing.documentUrl, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) return null;

    const fullText = await response.text();
    const stripped = fullText
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[a-z]+;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return stripped.substring(0, MAX_FILING_TEXT_CHARS);
  } catch {
    return null;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Main entry point. Called from the organism heartbeat every 30 minutes.
 * Fetches recent filings, deduplicates, fetches text, feeds through gastric system.
 */
export async function processNewFilings(): Promise<void> {
  const runStart = Date.now();
  let ingestedThisRun = 0;

  try {
    const filings = await fetchRecentFilings();
    stats.totalFetched += filings.length;

    const newFilings = filings.filter(f => !seenAccessions.has(f.accessionNo));

    if (newFilings.length === 0) {
      console.log(`[SEC-GATHERER] No new filings (${filings.length} total, all seen)`);
      stats.lastRunAt = runStart;
      stats.lastRunFilings = 0;
      return;
    }

    console.log(`[SEC-GATHERER] Found ${newFilings.length} new filings (${filings.length} total)`);

    const batch = newFilings.slice(0, MAX_FILINGS_PER_BATCH);

    for (const filing of batch) {
      seenAccessions.add(filing.accessionNo);

      const text = await fetchFilingText(filing);
      if (!text || text.length < 100) {
        console.log(`[SEC-GATHERER] Skipping ${filing.accessionNo} (no text or too short)`);
        continue;
      }

      const documentId = `sec_${filing.formType}_${filing.accessionNo}_${Date.now()}`;
      const title = `${filing.formType}: ${filing.companyName} (${filing.filedAt})`;

      const digestRequest: DigestRequest = {
        documentId,
        title,
        text,
        sourceType: 'TEXT',
        metadata: {
          author: filing.companyName,
        },
      };

      try {
        knowledgeDigester.digestDocument(digestRequest).catch(err => {
          console.error(`[SEC-GATHERER] Digestion failed for ${documentId}:`, err);
        });

        ingestedThisRun++;
        stats.totalIngested++;

        console.log(
          `[SEC-GATHERER] Ingesting: ${title} (${text.length} chars)`
        );

        // Emit bridge event for cross-hemisphere awareness
        try {
          const { getHemisphereBridge } = require('../bridge/hemisphere-bridge');
          const bridge = getHemisphereBridge();
          bridge.emitEvent({
            type: 'FILING_INGESTED' as any,
            thought: `SEC ${filing.formType} filed by ${filing.companyName} on ${filing.filedAt}`,
            basinAnchor: `SEC_${filing.formType}`,
          }, Date.now()).catch(() => {});
        } catch {
          // Bridge not available -- non-fatal
        }
      } catch (err) {
        stats.totalErrors++;
        console.error(`[SEC-GATHERER] Error processing ${filing.accessionNo}:`, err);
      }

      await delay(FETCH_DELAY_MS);
    }
  } catch (err) {
    stats.totalErrors++;
    console.error('[SEC-GATHERER] Fetch cycle failed:', err);
  }

  pruneSeenSet();
  stats.lastRunAt = runStart;
  stats.lastRunFilings = ingestedThisRun;
  stats.seenAccessions = seenAccessions.size;

  console.log(
    `[SEC-GATHERER] Run complete: ${ingestedThisRun} ingested, ` +
    `${stats.totalIngested} total, ${stats.totalErrors} errors, ` +
    `${seenAccessions.size} seen`
  );
}

export function getGathererStats(): GathererStats {
  return { ...stats, seenAccessions: seenAccessions.size };
}
