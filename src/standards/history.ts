import type { Scorecard } from './checks';
import type { LoadedReport } from './load';

// Recent standards checks, kept in the browser only (localStorage). Nothing leaves the machine.

const KEY = 'bda-reporting-studio:standards-history:v1';
export const HISTORY_LIMIT = 20;

export interface CheckHistoryEntry {
  id: string;
  report: string;
  checkedAt: string;
  score: number;
  pages: number;
  fails: number;
  warns: number;
}

export interface HistoryStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function makeHistoryEntry(report: LoadedReport, card: Scorecard, checkedAt = new Date().toISOString()): CheckHistoryEntry {
  return {
    id: `${checkedAt}-${report.name}`,
    report: report.name,
    checkedAt,
    score: card.score,
    pages: report.pages.length,
    fails: card.results.filter((r) => r.status === 'fail').length,
    warns: card.results.filter((r) => r.status === 'warn').length,
  };
}

export function createCheckHistory(storage: HistoryStorage | null) {
  const read = (): CheckHistoryEntry[] => {
    try {
      return JSON.parse(storage?.getItem(KEY) ?? '[]');
    } catch {
      return [];
    }
  };
  return {
    list: read,
    add(entry: CheckHistoryEntry) {
      const next = [entry, ...read().filter((e) => e.id !== entry.id)].slice(0, HISTORY_LIMIT);
      storage?.setItem(KEY, JSON.stringify(next));
      return next;
    },
    clear() {
      storage?.setItem(KEY, '[]');
    },
  };
}

export const checkHistory = createCheckHistory(typeof localStorage === 'undefined' ? null : localStorage);
