import type { LocalWormReceipt } from '../types/receipt';
import type { BioMemoryEvent } from '../types/events';
import { hashReceipt } from '../store/chain';

export function getReceiptById(
  receipts: LocalWormReceipt[],
  episodeId: string
): LocalWormReceipt | null {
  const found = receipts.find(r => r.episodeId === episodeId);
  return found ?? null;
}

export function getReceiptByHash(
  receipts: LocalWormReceipt[],
  hash: string
): LocalWormReceipt | null {
  const found = receipts.find(r => hashReceipt(r) === hash);
  return found ?? null;
}

export function getReceiptByReceiptId(
  receipts: LocalWormReceipt[],
  receiptId: string
): LocalWormReceipt | null {
  const found = receipts.find(r => r.receiptId === receiptId);
  return found ?? null;
}

export function getEventsByEpisode(
  events: BioMemoryEvent[],
  episodeId: string
): BioMemoryEvent[] {
  return events.filter(e => e.episodeId === episodeId);
}

export function getLatestReceipt(
  receipts: LocalWormReceipt[]
): LocalWormReceipt | null {
  if (receipts.length === 0) {
    return null;
  }
  return receipts[receipts.length - 1];
}
