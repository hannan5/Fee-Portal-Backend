const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Formats a (year, month) pair as e.g. "Jun 2026". `month` is 1-12. */
export function monthLabel(year: number, month: number): string {
  return `${MONTH_LABELS[month - 1] ?? '???'} ${year}`;
}

/** True if (year, month) is strictly before the given reference month. */
export function isBeforeMonth(
  year: number,
  month: number,
  refYear: number,
  refMonth: number,
): boolean {
  return year < refYear || (year === refYear && month < refMonth);
}

// Day of the month a fee is considered due. Derived (not stored) because the
// schema has no due-date column; adjust here if the school's policy differs.
export const FEE_DUE_DAY = 10;

/** Derived due date for a fee month, as an ISO date string (YYYY-MM-DD). */
export function feeDueDate(year: number, month: number): string {
  const mm = String(month).padStart(2, '0');
  const dd = String(FEE_DUE_DAY).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}
