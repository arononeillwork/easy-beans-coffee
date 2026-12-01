import test from 'node:test';
import assert from 'node:assert/strict';
import type { Square } from 'square';
import { clubPaymentProblem } from '@/server/square/clubPayment';

/**
 * A declined club payment (src/server/square/clubPayment.ts): the Business
 * Agent may call a member paid as soon as Square makes the subscription; the
 * newest subscription invoice says whether the money came.
 *
 * Run with `npm run test:unit`.
 */

const inv = (over: Partial<Square.Invoice>): Square.Invoice => ({
  subscriptionId: 'sub-1',
  status: 'PAID',
  createdAt: '2026-12-01T16:43:12Z',
  paymentRequests: [{ dueDate: '2026-12-01' }],
  publicUrl: 'https://app.squareup.com/pay-invoice/x',
  ...over,
});

test('the first month declined: a problem, with the page to pay it', () => {
  assert.deepEqual(clubPaymentProblem([inv({ status: 'UNPAID' })], '2026-12-01'), {
    payUrl: 'https://app.squareup.com/pay-invoice/x',
  });
});

test('paid, no problem', () => {
  assert.equal(clubPaymentProblem([inv({})], '2026-12-01'), null);
});

test('an unpaid invoice not yet due is no problem yet', () => {
  assert.equal(
    clubPaymentProblem([inv({ status: 'UNPAID', paymentRequests: [{ dueDate: '2027-01-01' }] })], '2026-12-15'),
    null,
  );
});

test('the newest subscription invoice decides: paid after a decline is fine', () => {
  const older = inv({ status: 'UNPAID', createdAt: '2026-12-01T10:00:00Z' });
  const newer = inv({ status: 'PAID', createdAt: '2026-12-01T18:00:00Z' });
  assert.equal(clubPaymentProblem([older, newer], '2026-12-02'), null);
  assert.ok(clubPaymentProblem([inv({ status: 'PAID', createdAt: '2026-11-01T00:00:00Z' }), inv({ status: 'FAILED' })], '2026-12-02'));
});

test('invoices that aren’t for the club subscription are ignored', () => {
  assert.equal(clubPaymentProblem([inv({ subscriptionId: undefined, status: 'UNPAID' })], '2026-12-01'), null);
  assert.equal(clubPaymentProblem([], '2026-12-01'), null);
});
