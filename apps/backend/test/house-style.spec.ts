import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { withoutEmDashes } from '../src/modules/ai/utils/house-style';

describe('AI house style', () => {
  it('turns a spaced em dash into a spaced hyphen', () => {
    assert.equal(withoutEmDashes('Slab poured — curing starts tomorrow.'), 'Slab poured - curing starts tomorrow.');
  });

  it('turns an unspaced em dash between words into a comma', () => {
    assert.equal(withoutEmDashes('Steel delayed—vendor short of trucks.'), 'Steel delayed, vendor short of trucks.');
  });

  it('leaves text without em dashes, including hyphens and ranges, unchanged', () => {
    const text = 'Tower B - level 7, 10–12 Dec, re-bar check.';
    assert.equal(withoutEmDashes(text), text);
  });
});
