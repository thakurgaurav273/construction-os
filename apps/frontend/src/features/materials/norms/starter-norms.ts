/**
 * Typical consumption per unit of work for common Indian building items (nominal mixes per IS 456 and CPWD
 * practice). They are a starting point: design mixes and the contract's own norms take precedence.
 */
export type StarterMaterialRole = 'cement' | 'sand' | 'aggregate' | 'steel' | 'bricks';

export interface StarterNorm {
  name: string;
  workUnit: string;
  notes: string;
  components: { role: StarterMaterialRole; quantity: number; unit: string; wastagePercent: number }[];
}

export const STARTER_ROLES: { role: StarterMaterialRole; label: string; match: RegExp }[] = [
  { role: 'cement', label: 'Cement', match: /cement/i },
  { role: 'sand', label: 'Sand (fine aggregate)', match: /sand/i },
  { role: 'aggregate', label: 'Coarse aggregate', match: /aggregate|metal|jelly|grit/i },
  { role: 'steel', label: 'Reinforcement steel', match: /steel|tmt|rebar|reinforcement/i },
  { role: 'bricks', label: 'Bricks', match: /brick/i },
];

const concrete = (cementBags: number, sand: number, aggregate: number) => [
  { role: 'cement' as const, quantity: cementBags, unit: 'bag', wastagePercent: 2 },
  { role: 'sand' as const, quantity: sand, unit: 'cum', wastagePercent: 5 },
  { role: 'aggregate' as const, quantity: aggregate, unit: 'cum', wastagePercent: 5 },
];

export const STARTER_NORMS: StarterNorm[] = [
  { name: 'PCC 1:4:8', workUnit: 'cum', notes: 'Nominal mix', components: concrete(3.4, 0.47, 0.94) },
  { name: 'PCC 1:2:4 (M15)', workUnit: 'cum', notes: 'Nominal mix', components: concrete(6.4, 0.44, 0.88) },
  { name: 'RCC M20 (1:1.5:3)', workUnit: 'cum', notes: 'Nominal mix', components: concrete(8.0, 0.42, 0.84) },
  { name: 'RCC M25 design mix', workUnit: 'cum', notes: 'Typical; use the approved mix design', components: concrete(8.4, 0.4, 0.78) },
  { name: 'RCC M30 design mix', workUnit: 'cum', notes: 'Typical; use the approved mix design', components: concrete(8.8, 0.38, 0.78) },
  {
    name: 'Reinforcement steel', workUnit: 'kg', notes: 'Measured weight; wastage covers cut lengths and laps',
    components: [{ role: 'steel', quantity: 1, unit: 'kg', wastagePercent: 3 }],
  },
  {
    name: 'Brick masonry in CM 1:6', workUnit: 'cum', notes: 'Modular bricks, 0.25 m³ mortar per m³',
    components: [
      { role: 'bricks', quantity: 500, unit: 'nos', wastagePercent: 3 },
      { role: 'cement', quantity: 1.3, unit: 'bag', wastagePercent: 2 },
      { role: 'sand', quantity: 0.27, unit: 'cum', wastagePercent: 5 },
    ],
  },
  {
    name: '12 mm plaster in CM 1:4', workUnit: 'sqm', notes: 'Internal walls',
    components: [{ role: 'cement', quantity: 0.09, unit: 'bag', wastagePercent: 2 }, { role: 'sand', quantity: 0.015, unit: 'cum', wastagePercent: 5 }],
  },
  {
    name: '15 mm plaster in CM 1:6', workUnit: 'sqm', notes: 'External or rough faces',
    components: [{ role: 'cement', quantity: 0.075, unit: 'bag', wastagePercent: 2 }, { role: 'sand', quantity: 0.018, unit: 'cum', wastagePercent: 5 }],
  },
];
