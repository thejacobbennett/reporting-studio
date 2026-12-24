import { describe, it, expect } from 'vitest';
import { REVIEW_CONTROLS, makeReview, effectiveStatus, reviewMarkdown } from './analyticalReview';

describe('manual analytical review', () => {
  it('is separate from automated checks and defaults to not reviewed', () => {
    const review = makeReview();
    expect(Object.keys(review)).toHaveLength(REVIEW_CONTROLS.length);
    expect(Object.values(review).every(e => effectiveStatus(e) === 'not-reviewed')).toBe(true);
    expect(reviewMarkdown(review)).toContain('No effect on the automated presentation score');
  });
  it('requires evidence for verified and not applicable claims', () => {
    const review = makeReview();
    review.source = { status: 'verified', evidence: ' ' };
    review.scope = { status: 'not-applicable', evidence: '' };
    expect(effectiveStatus(review.source)).toBe('not-reviewed');
    expect(effectiveStatus(review.scope)).toBe('not-reviewed');
    review.source.evidence = 'Ledger reconciliation, 2025-06-30';
    review.scope.evidence = 'Single-entity fixed scope';
    expect(reviewMarkdown(review)).toContain('Reviewer verified');
    expect(reviewMarkdown(review)).toContain('Ledger reconciliation, 2025-06-30');
    expect(reviewMarkdown(review)).toContain('Not applicable');
  });
});
