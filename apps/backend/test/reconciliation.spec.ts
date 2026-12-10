import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { allowedQuantity, consumptionBalance, penalRecovery, theoreticalQuantity } from '../src/modules/billing/reconciliation/reconciliation-math';
import { sameUnit } from '../src/modules/inventory/units';

describe('material reconciliation math', () => {
  const rcc = { certifiedQuantity: 400, quantityPerUnit: 8, wastagePercent: 2 };
  const pcc = { certifiedQuantity: 100, quantityPerUnit: 3.4, wastagePercent: 2 };

  it('works out theoretical and allowed consumption per item', () => {
    assert.equal(theoreticalQuantity(rcc), 3200);
    assert.equal(allowedQuantity(rcc), 3264);
  });

  it('adds up every item that uses the material', () => {
    const balance = consumptionBalance([rcc, pcc], 3500);
    assert.equal(balance.theoretical, 3540);
    assert.equal(balance.allowance, 3610.8);
    assert.equal(balance.variance, -40);
    assert.equal(balance.variancePercent, -1.13);
    assert.equal(balance.status, 'WITHIN');
    assert.equal(balance.excess, 0);
  });

  it('flags consumption beyond the allowance and prices it at the penal rate', () => {
    const balance = consumptionBalance([rcc], 3300);
    assert.equal(balance.status, 'EXCESS');
    assert.equal(balance.excess, 36);
    assert.equal(penalRecovery(balance.excess, 760), 27_360);
  });

  it('flags consumption below the theoretical quantity by more than the same margin', () => {
    assert.equal(consumptionBalance([rcc], 3135).status, 'SHORT', '3200 - 64 = 3136 is the floor');
    assert.equal(consumptionBalance([rcc], 3136).status, 'WITHIN');
  });

  it('reads material issued ahead of certified work as excess, and nothing at all as no status', () => {
    assert.equal(consumptionBalance([{ ...rcc, certifiedQuantity: 0 }], 50).status, 'EXCESS');
    assert.equal(consumptionBalance([], 0).status, 'NONE');
    assert.equal(consumptionBalance([], 0).variancePercent, null);
  });

  it('matches BOQ units written with superscripts', () => {
    assert.ok(sameUnit('m³', 'cum'));
    assert.ok(sameUnit('m²', 'Sq.m'));
    assert.ok(!sameUnit('kg', 'MT'));
  });
});
