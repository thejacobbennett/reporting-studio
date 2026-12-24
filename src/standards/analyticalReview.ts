export const REVIEW_CONTROLS = [
  { id: 'purpose', title: 'Business question and decision', prompt: 'What decision does this report support, and who owns the definition?' },
  { id: 'source', title: 'Source and freshness', prompt: 'Identify the source model, data cutoff/refresh, owner and source-to-report lineage.' },
  { id: 'scope', title: 'Scope and filter context', prompt: 'Record the period, entity, filter defaults, inclusion/exclusion rules and known coverage gaps.' },
  { id: 'definition', title: 'Metric definitions and assumptions', prompt: 'Record formulas, units, currency, basis, denominator/blank handling and material assumptions.' },
  { id: 'validation', title: 'Reproduction and numerical validation', prompt: 'Reference reconciliation totals, independent calculations, edge cases, or a reproducible query and its expected result.' },
  { id: 'sensitivity', title: 'Sensitivity and limitations', prompt: 'Document the effect of an assumption change, limitations, and conditions under which the conclusion changes.' },
] as const;
export type ReviewStatus = 'not-reviewed' | 'verified' | 'gap' | 'not-applicable';
export type ReviewEntry = { status: ReviewStatus; evidence: string };
export type Review = Record<string, ReviewEntry>;
export const REVIEW_LABELS: Record<ReviewStatus, string> = { 'not-reviewed': 'Not reviewed', verified: 'Reviewer verified', gap: 'Gap identified', 'not-applicable': 'Not applicable' };
export function makeReview(): Review {
  return Object.fromEntries(REVIEW_CONTROLS.map(c => [c.id, { status: 'not-reviewed', evidence: '' }]));
}
export function effectiveStatus(entry: ReviewEntry): ReviewStatus {
  return (entry.status === 'verified' || entry.status === 'not-applicable') && !entry.evidence.trim() ? 'not-reviewed' : entry.status;
}
export function reviewMarkdown(review: Review): string {
  const lines = ['## Manual analytical review', '', 'Reviewer-supplied evidence only; not independently verified by Reporting Studio. No effect on the automated presentation score.', ''];
  for (const control of REVIEW_CONTROLS) {
    const entry = review[control.id] ?? { status: 'not-reviewed', evidence: '' };
    lines.push(`- **${control.title} — ${REVIEW_LABELS[effectiveStatus(entry)]}**`, `  - Evidence: ${entry.evidence.trim() ? entry.evidence.trim().replace(/\r?\n/g, ' ') : 'Not supplied'}`);
  }
  return lines.join('\n') + '\n';
}
