/** Units the starter norms convert between; any other pair is left for the user to enter. */
const ALIASES: Record<string, string> = {
  bag: 'bag', bags: 'bag',
  kg: 'kg', kgs: 'kg', kilogram: 'kg', kilograms: 'kg',
  mt: 'mt', t: 'mt', tonne: 'mt', tonnes: 'mt', ton: 'mt', tons: 'mt',
  cum: 'cum', 'cu.m': 'cum', 'cu m': 'cum', m3: 'cum', 'm³': 'cum', cbm: 'cum',
  cft: 'cft', 'cu.ft': 'cft', 'cu ft': 'cft', ft3: 'cft',
  sqm: 'sqm', 'sq.m': 'sqm', 'sq m': 'sqm', m2: 'sqm', 'm²': 'sqm',
  nos: 'nos', no: 'nos', number: 'nos', numbers: 'nos', pcs: 'nos', each: 'nos',
};

/** Size of each unit in its family's base unit: kg for mass (a cement bag is 50 kg), m³ for volume. */
const SIZES: Record<string, { family: 'mass' | 'volume' | 'count' | 'area'; size: number }> = {
  bag: { family: 'mass', size: 50 },
  kg: { family: 'mass', size: 1 },
  mt: { family: 'mass', size: 1000 },
  cum: { family: 'volume', size: 1 },
  cft: { family: 'volume', size: 0.0283168 },
  nos: { family: 'count', size: 1 },
  sqm: { family: 'area', size: 1 },
};

export function canonicalUnit(unit: string): string {
  const normalized = unit.trim().toLowerCase().replace(/\s+/g, ' ');
  return ALIASES[normalized] ?? normalized;
}

export function sameUnit(a: string, b: string): boolean {
  return canonicalUnit(a) === canonicalUnit(b);
}

/** A quantity in one unit expressed in another, or null when they measure different things. */
export function convertQuantity(quantity: number, from: string, to: string): number | null {
  const source = SIZES[canonicalUnit(from)];
  const target = SIZES[canonicalUnit(to)];
  if (!source || !target || source.family !== target.family) return null;
  return Math.round(((quantity * source.size) / target.size) * 10_000) / 10_000;
}
