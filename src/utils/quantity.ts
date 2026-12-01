import { GIRA_PER_GOZ } from '@/types';

export interface GozGira {
  goz: number;
  gira: number;
}

/** Clamp to a non-negative whole number of Gira and split into Goz + Gira. */
export function splitGira(totalGira: number): GozGira {
  const total = Math.max(0, Math.round(totalGira));
  return { goz: Math.floor(total / GIRA_PER_GOZ), gira: total % GIRA_PER_GOZ };
}

/** Canonical Gira amount expressed as decimal Goz (used for price math). */
export function toGoz(totalGira: number): number {
  return totalGira / GIRA_PER_GOZ;
}

/** Human-readable quantity: "1 Goz 10 Gira", "10 Gira", "1 Goz", or "0 Gira". */
export function formatQuantity(totalGira: number): string {
  const { goz, gira } = splitGira(totalGira);
  if (goz === 0) return `${gira.toLocaleString('en-US')} Gira`;
  if (gira === 0) return `${goz.toLocaleString('en-US')} Goz`;
  return `${goz.toLocaleString('en-US')} Goz ${gira.toLocaleString('en-US')} Gira`;
}

/**
 * Parse two whole-number inputs into canonical Gira.
 * Empty fields count as zero; both-empty returns null so callers can represent
 * "not tracked" for optional stock. Gira >= 16 is carried into Goz by callers
 * via splitGira, which is why there is no upper bound here.
 */
export function parseQuantityParts(
  gozText: string,
  giraText: string,
): { totalGira: number | null; error: string | null } {
  const gozRaw = gozText.trim();
  const giraRaw = giraText.trim();
  if (gozRaw === '' && giraRaw === '') return { totalGira: null, error: null };

  const goz = gozRaw === '' ? 0 : Number(gozRaw);
  if (!Number.isInteger(goz) || goz < 0) {
    return { totalGira: null, error: 'Goz must be a whole number, 0 or more.' };
  }

  const gira = giraRaw === '' ? 0 : Number(giraRaw);
  if (!Number.isInteger(gira) || gira < 0) {
    return { totalGira: null, error: 'Gira must be a whole number, 0 or more.' };
  }

  return { totalGira: goz * GIRA_PER_GOZ + gira, error: null };
}
