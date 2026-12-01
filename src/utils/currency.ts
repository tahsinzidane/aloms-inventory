/** Currency: Bangladeshi Taka. Single source of formatting. */
export function formatTaka(value: number): string {
  const normalized = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(normalized * 100) / 100;
  return `৳${rounded.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export function formatNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 2 });
}
