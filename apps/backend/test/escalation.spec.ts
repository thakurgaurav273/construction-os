import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { averageIndex, escalationAmount, monthKey, monthsBetween } from '../src/modules/billing/escalation/escalation-math';
import { readSheetMonth } from '../src/modules/billing/escalation/month';

describe('price escalation', () => {
  it('follows the clause 10CC formula', () => {
    // ₹50 lakh of work, cement 15%, index up from 140 to 154 (+10%) → ₹75,000
    assert.equal(escalationAmount(5_000_000, 15, 140, 154), 75_000);
  });

  it('gives a recovery when the index falls', () => {
    assert.equal(escalationAmount(1_000_000, 20, 200, 190), -10_000);
  });

  it('averages the period to four decimals', () => {
    assert.equal(averageIndex([150.1, 151.2, 152.3]), 151.2);
    assert.equal(averageIndex([100, 100, 101]), 100.3333);
  });

  it('lists every month of a period, across a year end', () => {
    const months = monthsBetween(new Date('2026-11-01T00:00:00Z'), new Date('2027-01-01T00:00:00Z')).map(monthKey);
    assert.deepEqual(months, ['2026-11', '2026-12', '2027-01']);
  });

  it('reads the month column however the sheet writes it', () => {
    const read = (cell: unknown): string | null => { const month = readSheetMonth(cell); return month ? monthKey(month) : null; };
    assert.equal(read(new Date(Date.UTC(2026, 3, 15))), '2026-04');
    assert.equal(read(46113), '2026-04', 'Excel serial for 1 Apr 2026');
    assert.equal(read('2026-04'), '2026-04');
    assert.equal(read('04/2026'), '2026-04');
    assert.equal(read('Apr 2026'), '2026-04');
    assert.equal(read('April-26'), '2026-04');
    assert.equal(read("Apr'26"), '2026-04');
    assert.equal(read('Total'), null);
    assert.equal(read('13/2026'), null);
  });
});
